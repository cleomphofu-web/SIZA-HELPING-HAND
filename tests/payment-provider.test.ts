import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("server-only", () => ({}));

import { createMockPaymentProvider, signMockWebhook } from "@/server/payments/mock";
import { createPaystackProvider } from "@/server/payments/paystack";
import { getPaymentProvider, resetPaymentProvider } from "@/server/payments/index";

describe("PaymentProvider", () => {
  beforeEach(() => {
    resetPaymentProvider();
  });

  describe("MockPaymentProvider", () => {
    const provider = createMockPaymentProvider();

    it("creates checkout with deterministic URL and provider ref", async () => {
      const result = await provider.createCheckout({
        bookingId: "booking-123",
        amountCents: 36000,
        returnUrl: "https://siza.co.za/app/bookings/123",
        idempotencyKey: "idem-456",
      });

      expect(result.url).toContain("mock-checkout");
      expect(result.url).toContain("idem-456");
      expect(result.url).toContain("36000");
      expect(result.providerRef).toBe("mock_ref_idem-456");
    });

    it("verifies webhook with valid signature", async () => {
      const payload = JSON.stringify({
        event: "charge.success",
        data: {
          reference: "mock_ref_idem-456",
          amount: 36000,
          currency: "ZAR",
          metadata: { booking_id: "booking-123" },
        },
      });

      const signature = signMockWebhook(payload);
      const headers = new Headers({ "x-paystack-signature": signature });

      const event = await provider.verifyWebhook(payload, headers);
      expect(event).not.toBeNull();
      expect(event?.eventType).toBe("charge.success");
      expect(event?.providerRef).toBe("mock_ref_idem-456");
      expect(event?.amountCents).toBe(36000);
      expect(event?.currency).toBe("ZAR");
      expect(event?.metadata.booking_id).toBe("booking-123");
    });

    it("rejects webhook with missing signature header", async () => {
      const payload = JSON.stringify({ event: "charge.success" });
      const headers = new Headers();

      const event = await provider.verifyWebhook(payload, headers);
      expect(event).toBeNull();
    });

    it("rejects webhook with invalid signature", async () => {
      const payload = JSON.stringify({ event: "charge.success" });
      const headers = new Headers({ "x-paystack-signature": "bogus-signature" });

      const event = await provider.verifyWebhook(payload, headers);
      expect(event).toBeNull();
    });

    it("rejects a forged mock-signature request of same length and different content", async () => {
      const payload = JSON.stringify({ event: "charge.success", data: { amount: 36000 } });
      // 128 hex characters (SHA-512 digest length)
      const forgedSig = "f".repeat(128);
      const headers = new Headers({ "x-paystack-signature": forgedSig });

      const event = await provider.verifyWebhook(payload, headers);
      expect(event).toBeNull();
    });

    it("signature check is timing-safe and handles mismatched buffer lengths without throwing", async () => {
      const payload = JSON.stringify({ event: "charge.success", data: { amount: 36000 } });

      // Mismatched lengths should return null, not throw
      expect(await provider.verifyWebhook(payload, new Headers({ "x-paystack-signature": "short" }))).toBeNull();
      expect(await provider.verifyWebhook(payload, new Headers({ "x-paystack-signature": "a".repeat(256) }))).toBeNull();
      expect(await provider.verifyWebhook(payload, new Headers({ "x-paystack-signature": "" }))).toBeNull();
    });

    it("rejects webhook when payload was tampered after signing", async () => {
      const originalPayload = JSON.stringify({ event: "charge.success", data: { amount: 36000 } });
      const signature = signMockWebhook(originalPayload);

      const tamperedPayload = JSON.stringify({ event: "charge.success", data: { amount: 1000 } });
      const headers = new Headers({ "x-paystack-signature": signature });

      const event = await provider.verifyWebhook(tamperedPayload, headers);
      expect(event).toBeNull();
    });

    it("handles charge.failed event", async () => {
      const payload = JSON.stringify({
        event: "charge.failed",
        data: {
          reference: "mock_ref_failed",
          amount: 36000,
          currency: "ZAR",
        },
      });

      const signature = signMockWebhook(payload);
      const headers = new Headers({ "x-paystack-signature": signature });

      const event = await provider.verifyWebhook(payload, headers);
      expect(event?.eventType).toBe("charge.failed");
      expect(event?.providerRef).toBe("mock_ref_failed");
    });

    it("processes refunds correctly", async () => {
      const refundResult = await provider.refund("mock_ref_123", 26000, "refund-idem-789");
      expect(refundResult.success).toBe(true);
      expect(refundResult.providerRef).toBe("mock_refund_mock_ref_123");
      expect(refundResult.refundedAmountCents).toBe(26000);
    });
  });

  describe("PaystackProvider timing-safe verification", () => {
    const paystackProvider = createPaystackProvider("sk_test_key", "whsec_test_secret");

    it("verifies valid signature with timingSafeEqual", async () => {
      const { createHmac } = await import("node:crypto");
      const payload = JSON.stringify({
        event: "charge.success",
        data: { reference: "ref_123", amount: 10000, currency: "ZAR", metadata: {} },
      });
      const validSig = createHmac("sha512", "whsec_test_secret").update(payload).digest("hex");
      const headers = new Headers({ "x-paystack-signature": validSig });

      const event = await paystackProvider.verifyWebhook(payload, headers);
      expect(event).not.toBeNull();
      expect(event?.providerRef).toBe("ref_123");
    });

    it("timing-safe check rejects forged signature without throwing", async () => {
      const payload = JSON.stringify({ event: "charge.success" });

      // Different length: must return null without throwing RangeError
      expect(await paystackProvider.verifyWebhook(payload, new Headers({ "x-paystack-signature": "too-short" }))).toBeNull();
      // Same length (128 hex chars) but invalid
      expect(await paystackProvider.verifyWebhook(payload, new Headers({ "x-paystack-signature": "e".repeat(128) }))).toBeNull();
    });
  });

  describe("getPaymentProvider factory", () => {
    it("returns mock provider when PAYSTACK_SECRET_KEY is absent and NODE_ENV=test", () => {
      delete process.env.PAYSTACK_SECRET_KEY;
      delete process.env.PAYSTACK_WEBHOOK_SECRET;

      const provider = getPaymentProvider();
      expect(provider).toBeDefined();
    });

    it("throws clear error when keys are missing and NODE_ENV is not test", () => {
      vi.stubEnv("NODE_ENV", "production");
      delete process.env.PAYSTACK_SECRET_KEY;
      delete process.env.PAYSTACK_WEBHOOK_SECRET;

      try {
        expect(() => getPaymentProvider()).toThrow(
          "Payment provider credentials missing (PAYSTACK_SECRET_KEY, PAYSTACK_WEBHOOK_SECRET). Mock payment provider is only allowed when NODE_ENV=test.",
        );
      } finally {
        vi.unstubAllEnvs();
      }
    });

    it("returns singleton instance on subsequent calls", () => {
      const provider1 = getPaymentProvider();
      const provider2 = getPaymentProvider();
      expect(provider1).toBe(provider2);
    });
  });
});
