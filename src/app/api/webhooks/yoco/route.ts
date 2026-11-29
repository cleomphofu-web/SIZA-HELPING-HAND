import { NextRequest, NextResponse } from "next/server";
import { createSupabaseAdminClient } from "@/server/db/admin";
import { runRequestPipeline } from "@/server/policies/request-pipeline";
import { limitRequest } from "@/server/security/request-rate-limit";
import { rateLimitResponse } from "@/server/http/pipeline-responses";
import { processYocoWebhookEvent } from "@/server/services/yoco-checkout";

export async function POST(request: NextRequest) {
  const rawBody = await request.text();

  const pipeline = await runRequestPipeline({
    rateLimit: () => limitRequest("payment_webhook", request),
    botCheck: async () => true,
    validate: async () => ({ ok: true as const, data: rawBody }),
    authorize: async () => ({ ok: true as const, data: null }),
    service: async () => {
      const adminDb = createSupabaseAdminClient();
      return processYocoWebhookEvent(adminDb, {
        rawBody,
        headers: request.headers,
      });
    },
  });

  if (!pipeline.ok) {
    if (pipeline.stage === "rate_limit") return rateLimitResponse(pipeline);
    return NextResponse.json({ error: "Webhook rejected" }, { status: 400 });
  }

  const result = pipeline.data;
  if (!result.ok) {
    if (result.error.code === "unauthenticated") {
      return NextResponse.json({ error: result.error.message }, { status: 401 });
    }
    if (result.error.code === "validation_failed") {
      return NextResponse.json({ error: result.error.message }, { status: 400 });
    }
    return NextResponse.json({ error: "Webhook processing error" }, { status: 500 });
  }

  return NextResponse.json({ received: true, handled: result.data.handled }, { status: 200 });
}
