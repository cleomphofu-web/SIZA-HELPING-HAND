import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createSupabaseAdminClient } from "@/server/db/admin";
import { requireActor } from "@/server/policies/auth";
import { assertRole } from "@/server/policies/authorization";
import { runRequestPipeline } from "@/server/policies/request-pipeline";
import { limitRequest } from "@/server/security/request-rate-limit";
import { rateLimitResponse } from "@/server/http/pipeline-responses";
import { sameOrigin } from "@/server/security/origin";

const ALLOWED_MIME_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const MAX_FILE_BYTES = 524_288; // 512KB

const bookingIdSchema = z.string().uuid();

export async function POST(request: NextRequest) {
  const pipeline = await runRequestPipeline({
    rateLimit: () => limitRequest("upload", request),
    botCheck: async () => true,
    validate: async () => {
      const formData = await request.formData().catch(() => null);
      if (!formData) return { ok: false as const, error: "Invalid multipart form data." };

      const bookingId = String(formData.get("bookingId") ?? "");
      if (!bookingIdSchema.safeParse(bookingId).success) {
        return { ok: false as const, error: "Invalid booking reference." };
      }

      const file = formData.get("photo");
      if (!(file instanceof Blob) || file.size === 0) {
        return { ok: false as const, error: "Please attach a gate photo." };
      }
      if (file.size > MAX_FILE_BYTES) {
        return { ok: false as const, error: "Compressed photo exceeds 512KB limit." };
      }
      if (file.type && !ALLOWED_MIME_TYPES.has(file.type)) {
        return { ok: false as const, error: "Unsupported photo format. Use JPEG, PNG, or WebP." };
      }

      return {
        ok: true as const,
        data: { bookingId, file },
      };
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
        .eq("status", "accepted")
        .maybeSingle();

      if (!assignment) {
        return {
          ok: false as const,
          error: { code: "forbidden" as const, message: "Only an assigned helper can upload a gate photo." },
        };
      }

      const arrayBuffer = await input.file.arrayBuffer();
      const buffer = Buffer.from(arrayBuffer);
      const path = `${input.bookingId}/${actor.userId}/${Date.now()}.jpg`;

      const { error: uploadError } = await adminDb.storage
        .from("no-show-proofs")
        .upload(path, buffer, {
          contentType: input.file.type || "image/jpeg",
          upsert: true,
        });

      if (uploadError) {
        console.error("[no-show-photo] Storage upload failed:", uploadError.message);
        return {
          ok: false as const,
          error: { code: "internal_error" as const, message: "Storage upload failed. Please retry." },
        };
      }

      return { ok: true as const, data: { path } };
    },
  });

  if (!pipeline.ok) {
    if (pipeline.stage === "rate_limit") return rateLimitResponse(pipeline);
    const forbidden = pipeline.stage === "authorization";
    return NextResponse.json(
      {
        ok: false,
        error: {
          code: forbidden ? "forbidden" : "validation_failed",
          message: forbidden ? "Helper access required." : String(pipeline.error || "Invalid photo upload."),
        },
      },
      { status: forbidden ? 403 : 400 },
    );
  }

  const result = pipeline.data;
  const status = result.ok ? 200 : result.error.code === "forbidden" ? 403 : 500;
  return NextResponse.json(result, { status });
}
