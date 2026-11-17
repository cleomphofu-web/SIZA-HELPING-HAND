import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const mocks = vi.hoisted(() => ({
  rate: vi.fn(),
  processWebhook: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("@/server/db/admin", () => ({
  createSupabaseAdminClient: vi.fn(() => ({})),
}));
vi.mock("@/server/security/request-rate-limit", () => ({
  limitRequest: mocks.rate,
  retryAfterHeaders: (result: { retryAfterSeconds?: number }) => ({
    "Retry-After": String(result.retryAfterSeconds ?? 60),
  }),
}));
vi.mock("@/server/services/payment-webhook", () => ({
  processPaymentWebhook: mocks.processWebhook,
}));

import { POST } from "@/app/api/webhooks/paystack/route";

function makeRequest(body: string = "{}", signature?: string) {
  return new NextRequest("http://localhost:3000/api/webhooks/paystack", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      ...(signature ? { "x-paystack-signature": signature } : {}),
    },
    body,
  });
}

describe("POST /api/webhooks/paystack route", () => {
  beforeEach(() => {
    vi.stubEnv("ALLOW_PROTOTYPE_ROUTES", "true");
    vi.stubEnv("PHASE_B_ENABLED", "false");
    mocks.rate.mockReset().mockResolvedValue({ allowed: true });
    mocks.processWebhook.mockReset().mockResolvedValue({ ok: true, data: { processed: true, duplicate: false } });
  });

  it("returns 404 when PHASE_B_ENABLED is off or unset without calling rate limit or service", async () => {
    vi.stubEnv("PHASE_B_ENABLED", "false");
    const req = makeRequest();
    const res = await POST(req);

    expect(res.status).toBe(404);
    const data = await res.json();
    expect(data.error).toBe("Not found");
    expect(mocks.rate).not.toHaveBeenCalled();
    expect(mocks.processWebhook).not.toHaveBeenCalled();
  });

  it("returns 404 when PHASE_B_ENABLED is not defined in env", async () => {
    delete process.env.PHASE_B_ENABLED;
    const req = makeRequest();
    const res = await POST(req);

    expect(res.status).toBe(404);
    expect(mocks.rate).not.toHaveBeenCalled();
    expect(mocks.processWebhook).not.toHaveBeenCalled();
  });

  it("proceeds with payment_webhook rate-limit bucket when PHASE_B_ENABLED=true", async () => {
    vi.stubEnv("PHASE_B_ENABLED", "true");
    const req = makeRequest(JSON.stringify({ event: "charge.success" }), "valid-sig");
    const res = await POST(req);

    expect(res.status).toBe(200);
    expect(mocks.rate).toHaveBeenCalledWith("payment_webhook", expect.anything());
    expect(mocks.processWebhook).toHaveBeenCalled();
  });
});
