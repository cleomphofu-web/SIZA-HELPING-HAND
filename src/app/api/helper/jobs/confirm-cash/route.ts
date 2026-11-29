import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createSupabaseAdminClient } from "@/server/db/admin";
import { requireActor } from "@/server/policies/auth";
import { assertRole } from "@/server/policies/authorization";
import { runRequestPipeline } from "@/server/policies/request-pipeline";
import { limitRequest } from "@/server/security/request-rate-limit";
import { rateLimitResponse } from "@/server/http/pipeline-responses";
import { sameOrigin } from "@/server/security/origin";

const confirmCashSchema = z.object({
  bookingId: z.string().uuid(),
});

export async function POST(request: NextRequest) {
  const pipeline = await runRequestPipeline({
    rateLimit: () => limitRequest("booking", request),
    botCheck: async () => true,
    validate: async () => {
      const payload = await request.json().catch(() => null);
      const parsed = confirmCashSchema.safeParse(payload);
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
      const { data: assignment } = await adminDb
        .from("booking_assignments")
        .select("id")
        .eq("booking_id", input.bookingId)
        .eq("helper_id", actor.userId)
        .in("status", ["accepted", "completed"])
        .maybeSingle();

      if (!assignment) {
        return { ok: false as const, error: { code: "forbidden" as const, message: "Only an assigned helper can confirm cash received." } };
      }

      const confirmedAt = new Date().toISOString();
      const { error } = await adminDb
        .from("phase_a_bookings")
        .update({
          cash_confirmed_by_helper_at: confirmedAt,
          updated_at: confirmedAt,
        })
        .eq("id", input.bookingId);

      if (error) {
        return { ok: false as const, error: { code: "internal_error" as const, message: "Failed to confirm cash receipt." } };
      }

      return { ok: true as const, data: { confirmedAt } };
    },
  });

  if (!pipeline.ok) {
    if (pipeline.stage === "rate_limit") return rateLimitResponse(pipeline);
    const forbidden = pipeline.stage === "authorization";
    return NextResponse.json(
      { ok: false, error: { code: forbidden ? "forbidden" : "validation_failed", message: forbidden ? "Helper access required." : "Invalid booking ID." } },
      { status: forbidden ? 403 : 400 },
    );
  }

  const result = pipeline.data;
  const status = result.ok ? 200 : result.error.code === "forbidden" ? 403 : 500;
  return NextResponse.json(result, { status });
}
