import { z } from "zod";

const envSchema = z.object({
  SUPABASE_URL: z.string().url(),
  SUPABASE_ANON_KEY: z.string().min(1),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1),
  RESEND_API_KEY: z.string().min(1),
  RESEND_FROM_EMAIL: z.string().min(1).default("siZa <onboarding@resend.dev>"),
  ID_ENCRYPTION_KEY: z.string().refine((value) => {
    try {
      return Buffer.from(value, "base64").length === 32;
    } catch {
      return false;
    }
  }, "ID_ENCRYPTION_KEY must be a base64-encoded 32-byte key"),
  WHATSAPP_GROUP_LINK: z.string().url(),
  ADMIN_NOTIFY_EMAIL: z.string().email(),
  APP_BASE_URL: z.string().url().optional(),
  MAINTENANCE_JOB_SECRET: z.string().min(32).optional(),
  TURNSTILE_SECRET_KEY: z.string().min(1).optional(),
  NEXT_PUBLIC_TURNSTILE_SITE_KEY: z.string().min(1).optional(),
  PHASE_B_ENABLED: z.string().optional(),
  YOCO_SECRET_KEY: z.string().min(1).optional(),
  YOCO_WEBHOOK_SECRET: z.string().min(1).optional(),
  NEXT_PUBLIC_YOCO_PAYMENT_LINK_URL: z.string().url().optional(),
});

export type Env = z.infer<typeof envSchema>;

export function parseEnv(source: Record<string, string | undefined>): Env {
  return envSchema.parse(source);
}

export const env = parseEnv(process.env);
