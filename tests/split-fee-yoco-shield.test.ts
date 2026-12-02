import { createHmac } from "node:crypto";
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
import {
  calculateSplitFeeBreakdown,
  determineSplitCancellationOutcome,
  verifyYocoWebhookSignature,
  CANCELLATION_DEPOSIT_CENTS,
  HELPER_NO_SHOW_BONUS_CENTS,
} from "@/server/services/yoco-checkout";
import {
  calculateDistanceMeters,
  isWithinGateGeofence,
  hasGateWaitElapsed,
} from "@/server/services/no-show-shield";
import { canAcceptJob } from "@/server/services/subscription";
import { checkInSchema } from "@/lib/schemas";

describe("Split-Fee Yoco Checkout Math", () => {
  it("calculates 15% platform fee + R100 deposit upfront and 100% cash balance on-site", () => {
    // R400 wage + R50 transport = R450 (45000 cents)
    const result = calculateSplitFeeBreakdown({
      payPerHelperCents: 40000,
      transportPerHelperCents: 5000,
      helpersNeeded: 1,
    });

    expect(result.cashBalanceDueCents).toBe(45000);
    expect(result.platformFeeCents).toBe(6750); // 15% of 45000
    expect(result.cancellationDepositCents).toBe(10000);
    expect(result.upfrontPaidCents).toBe(16750);
  });

  it("scales cash balance and 15% platform fee across multiple helpers while keeping R100 deposit fixed", () => {
    const result = calculateSplitFeeBreakdown({
      payPerHelperCents: 30000,
      transportPerHelperCents: 0,
      helpersNeeded: 2,
    });

    expect(result.cashBalanceDueCents).toBe(60000);
    expect(result.platformFeeCents).toBe(9000);
    expect(result.cancellationDepositCents).toBe(10000);
    expect(result.upfrontPaidCents).toBe(19000);
  });
});

describe("Yoco Webhook Svix HMAC Signature Verification", () => {
  const secretRaw = Buffer.from("super-secret-yoco-webhook-key-32b").toString("base64");
  const secret = `whsec_${secretRaw}`;
  const rawBody = JSON.stringify({
    type: "payment.succeeded",
    payload: { id: "pay_123", metadata: { booking_id: "b_1" } },
  });

  function sign(body: string, id: string, ts: string) {
    const keyBytes = Buffer.from(secretRaw, "base64");
    const sig = createHmac("sha256", keyBytes).update(`${id}.${ts}.${body}`).digest("base64");
    return `v1,${sig}`;
  }

  it("accepts a valid Svix HMAC signature within the 5-minute window", () => {
    const nowMs = 1795800000000;
    const ts = String(Math.floor(nowMs / 1000));
    const sig = sign(rawBody, "msg_1", ts);

    expect(
      verifyYocoWebhookSignature({
        rawBody,
        webhookId: "msg_1",
        webhookTimestamp: ts,
        webhookSignature: sig,
        secret,
        nowMs,
      }),
    ).toBe(true);
  });

  it("rejects tampered bodies and expired timestamps", () => {
    const nowMs = 1795800000000;
    const ts = String(Math.floor(nowMs / 1000));
    const sig = sign(rawBody, "msg_1", ts);

    expect(
      verifyYocoWebhookSignature({
        rawBody: `${rawBody} `,
        webhookId: "msg_1",
        webhookTimestamp: ts,
        webhookSignature: sig,
        secret,
        nowMs,
      }),
    ).toBe(false);

    const oldTs = String(Math.floor(nowMs / 1000) - 600);
    const oldSig = sign(rawBody, "msg_1", oldTs);
    expect(
      verifyYocoWebhookSignature({
        rawBody,
        webhookId: "msg_1",
        webhookTimestamp: oldTs,
        webhookSignature: oldSig,
        secret,
        nowMs,
      }),
    ).toBe(false);
  });
});

describe("Split-Fee Cancellation Rules (>1h vs <=1h vs Helper No-Show)", () => {
  const startAt = new Date("2026-12-01T10:00:00Z");

  it("refunds full upfront payment when host cancels > 1 hour before start and unassigned", () => {
    const res = determineSplitCancellationOutcome({
      startAt,
      cancelledAt: new Date("2026-12-01T08:00:00Z"), // 2 hours before
      hasAssignedHelper: false,
      platformFeeCents: 6750,
      cancellationDepositCents: CANCELLATION_DEPOSIT_CENTS,
      upfrontPaidCents: 16750,
    });

    expect(res.outcome).toBe("full_refund");
    expect(res.refundToHostCents).toBe(16750);
    expect(res.helperCompensationCents).toBe(0);
    expect(res.retainedPlatformFeeCents).toBe(0);
  });

  it("retains 15% fee and forfeits R100 deposit to helper when host cancels <= 1 hour before start", () => {
    const res = determineSplitCancellationOutcome({
      startAt,
      cancelledAt: new Date("2026-12-01T09:15:00Z"), // 45 mins before
      hasAssignedHelper: true,
      platformFeeCents: 6750,
      cancellationDepositCents: CANCELLATION_DEPOSIT_CENTS,
      upfrontPaidCents: 16750,
    });

    expect(res.outcome).toBe("late_cancel_forfeit");
    expect(res.refundToHostCents).toBe(0);
    expect(res.retainedPlatformFeeCents).toBe(6750);
    expect(res.helperCompensationCents).toBe(10000);
  });

  it("refunds 100% upfront + R25 bonus credit to host on helper no-show", () => {
    const res = determineSplitCancellationOutcome({
      startAt,
      cancelledAt: new Date("2026-12-01T10:20:00Z"),
      hasAssignedHelper: true,
      platformFeeCents: 6750,
      cancellationDepositCents: CANCELLATION_DEPOSIT_CENTS,
      upfrontPaidCents: 16750,
      isHelperNoShow: true,
    });

    expect(res.outcome).toBe("helper_no_show_refund");
    expect(res.refundToHostCents).toBe(16750);
    expect(res.hostBonusCreditCents).toBe(HELPER_NO_SHOW_BONUS_CENTS);
  });
});

describe("4-Point No-Show Shield: 100m Geofence & 15-Min Gate Timer", () => {
  it("allows arrival within 100m and blocks arrival beyond 100m", () => {
    const propLat = -26.1076;
    const propLng = 28.0567; // Sandton

    // ~20 meters away
    const near = isWithinGateGeofence({
      helperLat: -26.10775,
      helperLng: 28.0568,
      propertyLat: propLat,
      propertyLng: propLng,
    });
    expect(near.allowed).toBe(true);
    expect(near.distanceMeters).toBeLessThanOrEqual(100);

    // ~500 meters away
    const far = isWithinGateGeofence({
      helperLat: -26.112,
      helperLng: 28.0567,
      propertyLat: propLat,
      propertyLng: propLng,
    });
    expect(far.allowed).toBe(false);
    expect(far.distanceMeters).toBeGreaterThan(100);
    expect(calculateDistanceMeters(propLat, propLng, propLat, propLng)).toBe(0);
  });

  it("enforces full 15-minute gate wait before claiming", () => {
    const arrivedAt = new Date("2026-12-01T08:00:00Z");

    const at10Min = hasGateWaitElapsed(arrivedAt, new Date("2026-12-01T08:10:00Z"));
    expect(at10Min.elapsed).toBe(false);
    expect(at10Min.remainingSeconds).toBe(300);

    const at15Min = hasGateWaitElapsed(arrivedAt, new Date("2026-12-01T08:15:00Z"));
    expect(at15Min.elapsed).toBe(true);
    expect(at15Min.remainingSeconds).toBe(0);
  });
});

describe("Helper Subscription: First 2 Jobs Free, Then R60/Month", () => {
  const now = new Date("2026-12-01T00:00:00Z");

  it("allows job acceptance for 0 and 1 completed jobs without subscription", () => {
    expect(
      canAcceptJob({
        firstJobCompletedAt: null,
        completedJobsCount: 0,
        subscriptionStatus: "none",
        paidUntil: null,
        now,
      }),
    ).toBe(true);

    expect(
      canAcceptJob({
        firstJobCompletedAt: "2026-11-28T00:00:00Z",
        completedJobsCount: 1,
        subscriptionStatus: "none",
        paidUntil: null,
        now,
      }),
    ).toBe(true);
  });

  it("requires active subscription once completedJobsCount >= 2", () => {
    expect(
      canAcceptJob({
        firstJobCompletedAt: "2026-11-28T00:00:00Z",
        completedJobsCount: 2,
        subscriptionStatus: "none",
        paidUntil: null,
        now,
      }),
    ).toBe(false);

    expect(
      canAcceptJob({
        firstJobCompletedAt: "2026-11-28T00:00:00Z",
        completedJobsCount: 2,
        subscriptionStatus: "active",
        paidUntil: new Date("2026-12-31T00:00:00Z"),
        now,
      }),
    ).toBe(true);
  });
});

describe("Check-In Code Whitespace Normalization", () => {
  it("normalizes spaces around and inside a 6-digit check-in code", () => {
    const parsed = checkInSchema.safeParse({
      bookingId: "00000000-0000-4000-8000-000000000001",
      code: " 123 456 ",
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.code).toBe("123456");
    }
  });
});
