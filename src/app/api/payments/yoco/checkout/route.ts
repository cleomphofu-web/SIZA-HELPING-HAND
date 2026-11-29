import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createSupabaseAdminClient } from "@/server/db/admin";
import { requireActor } from "@/server/policies/auth";
import { assertRole } from "@/server/policies/authorization";
import { runRequestPipeline } from "@/server/policies/request-pipeline";
import { limitRequest } from "@/server/security/request-rate-limit";
import { rateLimitResponse } from "@/server/http/pipeline-responses";
import { sameOrigin, resolveCanonicalSiteOrigin } from "@/server/security/origin";
import { createYocoCheckoutSession } from "@/server/services/yoco-checkout";

const checkoutSchema = z.object({
  bookingId: z.string().uuid(),
});

export async function POST(request: NextRequest) {
  const origin = resolveCanonicalSiteOrigin(request);

  const pipeline = await runRequestPipeline({
    rateLimit: () => limitRequest("booking", request),
    botCheck: async () => true,
    validate: async () => {
      const payload = await request.json().catch(() => null);
      const parsed = checkoutSchema.safeParse(payload);
      return parsed.success
        ? { ok: true as const, data: parsed.data }
        : { ok: false as const, error: "invalid" };
    },
    authorize: async () => {
      if (!sameOrigin(request)) return { ok: false as const, error: "origin" };
      try {
        const actor = await requireActor();
        assertRole(actor, "host");
        return { ok: true as const, data: actor };
      } catch {
        return { ok: false as const, error: "forbidden" };
      }
    },
    service: async (input, actor) => {
      const adminDb = createSupabaseAdminClient();
      return createYocoCheckoutSession(adminDb, {
        bookingId: input.bookingId,
        hostId: actor.userId,
        successUrl: `${origin}/app/requests/${input.bookingId}?payment=success`,
        cancelUrl: `${origin}/app/requests/${input.bookingId}?payment=cancelled`,
        failureUrl: `${origin}/app/requests/${input.bookingId}?payment=failed`,
      });
    },
  });

  if (!pipeline.ok) {
    if (pipeline.stage === "rate_limit") return rateLimitResponse(pipeline);
    const forbidden = pipeline.stage === "authorization";
    return NextResponse.json(
      { ok: false, error: { code: forbidden ? "forbidden" : "validation_failed", message: forbidden ? "Only hosts can initiate checkout." : "Invalid booking ID." } },
      { status: forbidden ? 403 : 400 },
    );
  }

  const result = pipeline.data;
  if (!result.ok) {
    const status =
      result.error.code === "not_found" ? 404
      : result.error.code === "conflict" ? 409
      : 500;
    return NextResponse.json(result, { status });
  }

  return NextResponse.json(result, { status: 200 });
}
