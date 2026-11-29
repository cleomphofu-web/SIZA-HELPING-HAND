import "server-only";

import { createHmac, timingSafeEqual } from "node:crypto";
import { fail, ok, type Result } from "@/server/services/result";

export const CANCELLATION_DEPOSIT_CENTS = 10000; // R100.00
export const HELPER_NO_SHOW_BONUS_CENTS = 2500; // R25.00
export const PLATFORM_FEE_PERCENT = 15;

export type SplitFeeBreakdown = {
  cashBalanceDueCents: number;
  platformFeeCents: number;
  cancellationDepositCents: number;
  upfrontPaidCents: number;
};

export type SplitCancellationOutcome = {
  outcome: "full_refund" | "late_cancel_forfeit" | "helper_no_show_refund";
  refundToHostCents: number;
  retainedPlatformFeeCents: number;
  helperCompensationCents: number;
  hostBonusCreditCents: number;
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Db = any;

/**
 * Pure integer-cents split-fee calculation:
 * - cashBalanceDueCents = 100% of helper wage + transport (paid in cash on-site)
 * - platformFeeCents = 15% of cashBalanceDueCents (rounded to nearest cent)
 * - cancellationDepositCents = R100 (10000 cents)
 * - upfrontPaidCents = platformFeeCents + cancellationDepositCents
 */
export function calculateSplitFeeBreakdown(input: {
  payPerHelperCents: number | bigint;
  transportPerHelperCents: number | bigint;
  helpersNeeded: number;
}): SplitFeeBreakdown {
  const helpers = BigInt(Math.max(1, input.helpersNeeded));
  const perHelper = BigInt(input.payPerHelperCents) + BigInt(input.transportPerHelperCents);
  const cashBalanceDue = perHelper * helpers;
  const platformFee = (cashBalanceDue * BigInt(PLATFORM_FEE_PERCENT) + BigInt(50)) / BigInt(100);
  const cancellationDeposit = BigInt(CANCELLATION_DEPOSIT_CENTS);
  const upfrontPaid = platformFee + cancellationDeposit;

  return {
    cashBalanceDueCents: Number(cashBalanceDue),
    platformFeeCents: Number(platformFee),
    cancellationDepositCents: Number(cancellationDeposit),
    upfrontPaidCents: Number(upfrontPaid),
  };
}

/**
 * Pure cancellation outcome calculator:
 * - Helper no-show: 100% upfront refund + R25 bonus credit to host
 * - Host cancels <= 1 hour before start OR while helper is assigned/en route:
 *   Retain 15% platform fee, forfeit R100 deposit to assigned helper
 * - Host cancels > 1 hour before start (unassigned): Refund full upfront_paid_cents
 */
export function determineSplitCancellationOutcome(input: {
  startAt: Date;
  cancelledAt: Date;
  hasAssignedHelper: boolean;
  platformFeeCents: number;
  cancellationDepositCents: number;
  upfrontPaidCents: number;
  isHelperNoShow?: boolean;
}): SplitCancellationOutcome {
  if (input.isHelperNoShow) {
    return {
      outcome: "helper_no_show_refund",
      refundToHostCents: input.upfrontPaidCents,
      retainedPlatformFeeCents: 0,
      helperCompensationCents: 0,
      hostBonusCreditCents: HELPER_NO_SHOW_BONUS_CENTS,
    };
  }

  const msUntilStart = input.startAt.getTime() - input.cancelledAt.getTime();
  const hoursUntilStart = msUntilStart / (1000 * 60 * 60);

  if (hoursUntilStart <= 1 || input.hasAssignedHelper) {
    return {
      outcome: "late_cancel_forfeit",
      refundToHostCents: 0,
      retainedPlatformFeeCents: input.platformFeeCents,
      helperCompensationCents: input.cancellationDepositCents,
      hostBonusCreditCents: 0,
    };
  }

  return {
    outcome: "full_refund",
    refundToHostCents: input.upfrontPaidCents,
    retainedPlatformFeeCents: 0,
    helperCompensationCents: 0,
    hostBonusCreditCents: 0,
  };
}

/**
 * Verify Yoco / Svix webhook HMAC-SHA256 signature headers.
 * Rejects missing, expired (>5 min), or mismatched signatures.
 */
export function verifyYocoWebhookSignature(input: {
  rawBody: string;
  webhookId: string | null;
  webhookTimestamp: string | null;
  webhookSignature: string | null;
  secret: string;
  nowMs?: number;
}): boolean {
  const { rawBody, webhookId, webhookTimestamp, webhookSignature, secret } = input;
  if (!secret || !webhookId || !webhookTimestamp || !webhookSignature) {
    return false;
  }

  const tsSeconds = Number(webhookTimestamp);
  if (!Number.isFinite(tsSeconds)) return false;
  const nowSeconds = Math.floor((input.nowMs ?? Date.now()) / 1000);
  if (Math.abs(nowSeconds - tsSeconds) > 300) {
    return false;
  }

  const keyBytes = secret.startsWith("whsec_")
    ? Buffer.from(secret.slice("whsec_".length), "base64")
    : Buffer.from(secret, "utf8");

  const signedContent = `${webhookId}.${webhookTimestamp}.${rawBody}`;
  const expectedBase64 = createHmac("sha256", keyBytes).update(signedContent).digest("base64");
  const expectedBuf = Buffer.from(expectedBase64, "utf8");

  const signatures = webhookSignature.split(" ");
  for (const entry of signatures) {
    const [version, sigValue] = entry.split(",");
    if (version !== "v1" || !sigValue) continue;
    const actualBuf = Buffer.from(sigValue, "utf8");
    if (actualBuf.length === expectedBuf.length && timingSafeEqual(actualBuf, expectedBuf)) {
      return true;
    }
  }

  return false;
}

export async function createYocoCheckoutSession(
  db: Db,
  input: {
    bookingId: string;
    hostId: string;
    successUrl: string;
    cancelUrl: string;
    failureUrl: string;
  },
): Promise<Result<{ checkoutId: string; redirectUrl: string; breakdown: SplitFeeBreakdown }>> {
  const secretKey = process.env.YOCO_SECRET_KEY;
  if (!secretKey) {
    return fail("internal_error", "Yoco checkout is not configured.");
  }

  const { data: booking, error: bookingError } = await db
    .from("phase_a_bookings")
    .select("id, host_id, pay_per_helper_cents, transport_per_helper_cents, helpers_needed, payment_status")
    .eq("id", input.bookingId)
    .eq("host_id", input.hostId)
    .maybeSingle();

  if (bookingError || !booking) {
    return fail("not_found", "Booking not found.");
  }

  if (booking.payment_status === "paid") {
    return fail("conflict", "This booking has already been paid.");
  }

  const breakdown = calculateSplitFeeBreakdown({
    payPerHelperCents: Number(booking.pay_per_helper_cents),
    transportPerHelperCents: Number(booking.transport_per_helper_cents),
    helpersNeeded: Number(booking.helpers_needed ?? 1),
  });

  const response = await fetch("https://payments.yoco.com/api/checkouts", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${secretKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      amount: breakdown.upfrontPaidCents,
      currency: "ZAR",
      successUrl: input.successUrl,
      cancelUrl: input.cancelUrl,
      failureUrl: input.failureUrl,
      metadata: {
        booking_id: input.bookingId,
        host_id: input.hostId,
      },
    }),
  });

  if (!response.ok) {
    return fail("internal_error", "Failed to create Yoco checkout session.");
  }

  const data = (await response.json()) as { id?: string; redirectUrl?: string };
  if (!data.id || !data.redirectUrl) {
    return fail("internal_error", "Invalid response from Yoco checkout.");
  }

  const { error: updateError } = await db
    .from("phase_a_bookings")
    .update({
      platform_fee_cents: breakdown.platformFeeCents,
      cancellation_deposit_cents: breakdown.cancellationDepositCents,
      cash_balance_due_cents: breakdown.cashBalanceDueCents,
      upfront_paid_cents: breakdown.upfrontPaidCents,
      payment_status: "pending",
      status: "pending_payment",
      yoco_checkout_id: data.id,
      updated_at: new Date().toISOString(),
    })
    .eq("id", input.bookingId)
    .eq("host_id", input.hostId);

  if (updateError) {
    return fail("internal_error", "Could not store checkout session.");
  }

  return ok({
    checkoutId: data.id,
    redirectUrl: data.redirectUrl,
    breakdown,
  });
}

export async function refundYocoPayment(input: {
  paymentId: string;
  amountCents: number;
}): Promise<Result<{ refunded: boolean }>> {
  const secretKey = process.env.YOCO_SECRET_KEY;
  if (!secretKey || !input.paymentId || input.amountCents <= 0) {
    return ok({ refunded: false });
  }

  try {
    const res = await fetch(
      `https://payments.yoco.com/api/payments/${encodeURIComponent(input.paymentId)}/refunds`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${secretKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ amount: input.amountCents }),
      },
    );
    return ok({ refunded: res.ok });
  } catch {
    return ok({ refunded: false });
  }
}

export async function processYocoWebhookEvent(
  db: Db,
  input: { rawBody: string; headers: Headers },
): Promise<Result<{ handled: boolean; bookingId?: string }>> {
  const webhookSecret = process.env.YOCO_WEBHOOK_SECRET;
  if (!webhookSecret) {
    return fail("unauthenticated", "Webhook secret not configured.");
  }

  const valid = verifyYocoWebhookSignature({
    rawBody: input.rawBody,
    webhookId: input.headers.get("webhook-id"),
    webhookTimestamp: input.headers.get("webhook-timestamp"),
    webhookSignature: input.headers.get("webhook-signature"),
    secret: webhookSecret,
  });

  if (!valid) {
    return fail("unauthenticated", "Invalid Yoco webhook signature.");
  }

  let event: {
    type?: string;
    payload?: { id?: string; metadata?: { booking_id?: string; host_id?: string } };
    id?: string;
    metadata?: { booking_id?: string; host_id?: string };
  };
  try {
    event = JSON.parse(input.rawBody);
  } catch {
    return fail("validation_failed", "Invalid JSON payload.");
  }

  if (event.type !== "payment.succeeded") {
    return ok({ handled: false });
  }

  const bookingId = event.payload?.metadata?.booking_id ?? event.metadata?.booking_id;
  const paymentId = event.payload?.id ?? event.id;
  if (!bookingId || !paymentId) {
    return fail("validation_failed", "Missing booking_id or payment id in webhook metadata.");
  }

  const { data: updated, error } = await db
    .from("phase_a_bookings")
    .update({
      payment_status: "paid",
      status: "open",
      yoco_payment_id: paymentId,
      updated_at: new Date().toISOString(),
    })
    .eq("id", bookingId)
    .neq("payment_status", "paid")
    .select("id")
    .maybeSingle();

  if (error) {
    return fail("internal_error", "Failed to confirm booking payment.");
  }

  return ok({ handled: Boolean(updated), bookingId });
}
