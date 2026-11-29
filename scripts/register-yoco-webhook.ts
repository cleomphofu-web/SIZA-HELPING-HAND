/**
 * One-time CLI script to register the production Yoco webhook.
 * Usage: npx tsx scripts/register-yoco-webhook.ts
 */
import "dotenv/config";

async function main() {
  const secretKey = process.env.YOCO_SECRET_KEY;
  if (!secretKey) {
    console.error("YOCO_SECRET_KEY is not set in environment.");
    process.exit(1);
  }

  const response = await fetch("https://payments.yoco.com/api/webhooks", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${secretKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      name: "siza-production-webhook",
      url: "https://siza-henna.vercel.app/api/webhooks/yoco",
    }),
  });

  const data = await response.json().catch(() => null);
  if (!response.ok) {
    console.error("Failed to register Yoco webhook:", response.status, data);
    process.exit(1);
  }

  console.log("Webhook registered successfully!");
  console.log("Secret (save as YOCO_WEBHOOK_SECRET):", data?.secret);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
