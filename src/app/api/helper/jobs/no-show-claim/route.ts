import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createSupabaseAdminClient } from "@/server/db/admin";
import { requireActor } from "@/server/policies/auth";
import { assertRole } from "@/server/policies/authorization";
import { runRequestPipeline } from "@/server/policies/request-pipeline";
import { limitRequest } from "@/server/security/request-rate-limit";
import { rateLimitResponse } from "@/server/http/pipeline-responses";
import { sameOrigin } from "@/server/security/origin";
import { claimHostNoShowDeposit } from "@/server/services/no-show-shield";

const noShowClaimSchema = z.object({
  bookingId: z.string().uuid(),
  noShowPhotoUrl: z.string().min(5).max(500),
  callAttemptLogged: z.boolean().optional(),
});

export async function POST(request: NextRequest) {
  const pipeline = await runRequestPipeline({
    rateLimit: () => limitRequest("report", request),
    botCheck: async () => true,
    validate: async () => {
      const payload = await request.json().catch(() => null);
      const parsed = noShowClaimSchema.safeParse(payload);
      return parsed.success
        ? { ok: true as const, data: parsed.data }
        : { ok: false as const, error: "invalid" };
    },
    authorize: async () => {
      if (!sameOrigin(request)) return { ok: false as const, error: "origin" };
      try {
        const actor = await requireActor();
        assertRole(actor, "helper");
        return { ok: true as const, data: actor };
      } catch {
        return { ok: false as const, error: "forbidden" };
      }
    },
    service: async (input, actor) => {
      const adminDb = createSupabaseAdminClient();
      return claimHostNoShowDeposit(adminDb, {
        bookingId: input.bookingId,
        helperId: actor.userId,
        noShowPhotoUrl: input.noShowPhotoUrl,
        callAttemptLogged: input.callAttemptLogged,
      });
    },
  });

  if (!pipeline.ok) {
    if (pipeline.stage === "rate_limit") return rateLimitResponse(pipeline);
    const forbidden = pipeline.stage === "authorization";
    return NextResponse.json(
      { ok: false, error: { code: forbidden ? "forbidden" : "validation_failed", message: forbidden ? "Helper access required." : "Invalid no-show claim payload." } },
      { status: forbidden ? 403 : 400 },
    );
  }

  const result = pipeline.data;
  const status = result.ok ? 200 : result.error.code === "forbidden" ? 403 : result.error.code === "conflict" ? 409 : 400;
  return NextResponse.json(result, { status });
}
