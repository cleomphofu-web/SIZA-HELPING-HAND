import "server-only";

/**
 * Phase B (host card payments & escrow ledger) feature flag.
 * Default is false (dormant). Enabled only when PHASE_B_ENABLED is explicitly "true"
 * and written owner sign-off has been confirmed.
 */
export function isPhaseBEnabled(env: Record<string, string | undefined> = process.env): boolean {
  return env.PHASE_B_ENABLED === "true";
}
