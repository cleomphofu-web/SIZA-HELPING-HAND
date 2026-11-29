import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createSupabaseAdminClient } from "@/server/db/admin";
import { requireActor } from "@/server/policies/auth";
import { assertRole } from "@/server/policies/authorization";
import { runRequestPipeline } from "@/server/policies/request-pipeline";
import { limitRequest } from "@/server/security/request-rate-limit";
import { rateLimitResponse } from "@/server/http/pipeline-responses";
import { sameOrigin } from "@/server/security/origin";
import { recordGateArrival } from "@/server/services/no-show-shield";
import { createNotification } from "@/server/services/notifications";

const gateArriveSchema = z.object({
  bookingId: z.string().uuid(),
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
});

export async function POST(request: NextRequest) {
  const pipeline = await runRequestPipeline({
    rateLimit: () => limitRequest("booking", request),
    botCheck: async () => true,
    validate: async () => {
      const payload = await request.json().catch(() => null);
      const parsed = gateArriveSchema.safeParse(payload);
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
      const result = await recordGateArrival(adminDb, {
        bookingId: input.bookingId,
        helperId: actor.userId,
        lat: input.lat,
        lng: input.lng,
      });

      if (result.ok) {
        try {
          const { data: booking } = await adminDb
            .from("phase_a_bookings")
            .select("host_id")
            .eq("id", input.bookingId)
            .maybeSingle();
          if (booking?.host_id) {
            await createNotification({
              userId: booking.host_id,
              kind: "helper_arrived",
              title: "Helper arrived at your gate",
              body: "Your helper is at the gate and waiting. Share your check-in code or reply in the job room.",
              actionPath: `/app/requests/${input.bookingId}`,
              referenceId: input.bookingId,
            });
          }
        } catch {
          // Non-blocking notification
        }
      }

      return result;
    },
  });

  if (!pipeline.ok) {
    if (pipeline.stage === "rate_limit") return rateLimitResponse(pipeline);
    const forbidden = pipeline.stage === "authorization";
    return NextResponse.json(
      { ok: false, error: { code: forbidden ? "forbidden" : "validation_failed", message: forbidden ? "Helper access required." : "Invalid GPS coordinates." } },
      { status: forbidden ? 403 : 400 },
    );
  }

  const result = pipeline.data;
  const status = result.ok ? 200 : result.error.code === "forbidden" ? 403 : result.error.code === "conflict" ? 409 : 400;
  return NextResponse.json(result, { status });
}
