import "server-only";

import { fail, ok, type Result } from "@/server/services/result";
import { CANCELLATION_DEPOSIT_CENTS } from "@/server/services/yoco-checkout";

export const GATE_GEOFENCE_METERS = 100;
export const GATE_WAIT_MINUTES = 15;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Db = any;

/**
 * Haversine distance in meters between two WGS84 coordinates.
 */
export function calculateDistanceMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number,
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371000;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

export function isWithinGateGeofence(input: {
  helperLat: number;
  helperLng: number;
  propertyLat: number | null;
  propertyLng: number | null;
}): { allowed: boolean; distanceMeters: number | null } {
  if (input.propertyLat === null || input.propertyLng === null) {
    // When property coordinates were not geocoded on the booking, allow GPS logging with null distance
    return { allowed: true, distanceMeters: null };
  }
  const distanceMeters = Math.round(
    calculateDistanceMeters(input.helperLat, input.helperLng, input.propertyLat, input.propertyLng),
  );
  return {
    allowed: distanceMeters <= GATE_GEOFENCE_METERS,
    distanceMeters,
  };
}

export function hasGateWaitElapsed(gateArrivedAt: string | Date, now: Date = new Date()): {
  elapsed: boolean;
  remainingSeconds: number;
} {
  const arrivedMs = typeof gateArrivedAt === "string" ? Date.parse(gateArrivedAt) : gateArrivedAt.getTime();
  const requiredMs = GATE_WAIT_MINUTES * 60 * 1000;
  const diffMs = now.getTime() - arrivedMs;
  const remainingSeconds = Math.max(0, Math.ceil((requiredMs - diffMs) / 1000));
  return {
    elapsed: diffMs >= requiredMs,
    remainingSeconds,
  };
}

/**
 * Point 1 & 2 of No-Show Shield:
 * Verify 100m geofence lock, record gate_arrived_at + GPS coordinates, and return arrival timestamp.
 */
export async function recordGateArrival(
  db: Db,
  input: {
    bookingId: string;
    helperId: string;
    lat: number;
    lng: number;
    now?: Date;
  },
): Promise<Result<{ gateArrivedAt: string; distanceMeters: number | null }>> {
  const now = input.now ?? new Date();

  const { data: assignment } = await db
    .from("booking_assignments")
    .select("id")
    .eq("booking_id", input.bookingId)
    .eq("helper_id", input.helperId)
    .eq("status", "accepted")
    .maybeSingle();

  if (!assignment) {
    return fail("forbidden", "You are not assigned to this booking.");
  }

  const { data: booking } = await db
    .from("phase_a_bookings")
    .select("id, host_id, start_at, property_lat, property_lng, gate_arrived_at")
    .eq("id", input.bookingId)
    .maybeSingle();

  if (!booking) {
    return fail("not_found", "Booking not found.");
  }

  if (booking.gate_arrived_at) {
    return ok({ gateArrivedAt: booking.gate_arrived_at as string, distanceMeters: null });
  }

  const geofence = isWithinGateGeofence({
    helperLat: input.lat,
    helperLng: input.lng,
    propertyLat: booking.property_lat ?? null,
    propertyLng: booking.property_lng ?? null,
  });

  if (!geofence.allowed) {
    return fail(
      "conflict",
      `You must be within ${GATE_GEOFENCE_METERS}m of the property gate to check in arrival (currently ~${geofence.distanceMeters}m away).`,
    );
  }

  const arrivedIso = now.toISOString();
  const { error: updateError } = await db
    .from("phase_a_bookings")
    .update({
      gate_arrived_at: arrivedIso,
      gate_arrival_lat: input.lat,
      gate_arrival_lng: input.lng,
      updated_at: arrivedIso,
    })
    .eq("id", input.bookingId);

  if (updateError) {
    return fail("internal_error", "Could not log gate arrival.");
  }

  return ok({ gateArrivedAt: arrivedIso, distanceMeters: geofence.distanceMeters });
}

/**
 * Point 3 & 4 of No-Show Shield:
 * Verify 15-min gate countdown elapsed, >= 1 in-app contact attempt, and live camera gate photo URL,
 * then idempotently credit R100 (10000 cents) to helper_ledger_entries.
 */
export async function claimHostNoShowDeposit(
  db: Db,
  input: {
    bookingId: string;
    helperId: string;
    noShowPhotoUrl: string;
    callAttemptLogged?: boolean;
    now?: Date;
  },
): Promise<Result<{ creditedCents: number }>> {
  const now = input.now ?? new Date();

  const { data: assignment } = await db
    .from("booking_assignments")
    .select("id")
    .eq("booking_id", input.bookingId)
    .eq("helper_id", input.helperId)
    .eq("status", "accepted")
    .maybeSingle();

  if (!assignment) {
    return fail("forbidden", "You are not assigned to this booking.");
  }

  const { data: booking } = await db
    .from("phase_a_bookings")
    .select("id, gate_arrived_at, cancellation_deposit_cents, status")
    .eq("id", input.bookingId)
    .maybeSingle();

  if (!booking) {
    return fail("not_found", "Booking not found.");
  }

  if (!booking.gate_arrived_at) {
    return fail("conflict", "Tap 'Arrived at Gate' at the property before claiming a no-show.");
  }

  const waitStatus = hasGateWaitElapsed(booking.gate_arrived_at, now);
  if (!waitStatus.elapsed) {
    return fail(
      "conflict",
      `Please wait the full 15 minutes at the gate (${Math.ceil(waitStatus.remainingSeconds / 60)} min remaining).`,
    );
  }

  // Verify Point 3: at least one in-app message sent after gate arrival (or logged call attempt)
  if (!input.callAttemptLogged) {
    const { data: messages } = await db
      .from("booking_messages")
      .select("id")
      .eq("booking_id", input.bookingId)
      .eq("sender_id", input.helperId)
      .gte("created_at", booking.gate_arrived_at)
      .limit(1);

    if (!messages || messages.length === 0) {
      return fail(
        "conflict",
        "Send at least one in-app message or log a call attempt to the host while waiting at the gate.",
      );
    }
  }

  if (!input.noShowPhotoUrl || input.noShowPhotoUrl.trim().length < 5) {
    return fail("validation_failed", "A live camera gate photo is required.");
  }

  const compensationCents = Number(booking.cancellation_deposit_cents ?? CANCELLATION_DEPOSIT_CENTS);
  const idempotencyKey = `no_show_shield:${input.bookingId}:${input.helperId}`;

  const { error: ledgerError } = await db
    .from("helper_ledger_entries")
    .upsert(
      {
        helper_id: input.helperId,
        booking_id: input.bookingId,
        amount_cents: compensationCents,
        kind: "no_show_compensation",
        status: "credited",
        description: "R100 host no-show compensation (4-point gate shield verified)",
        idempotency_key: idempotencyKey,
      },
      { onConflict: "idempotency_key", ignoreDuplicates: true },
    );

  if (ledgerError) {
    return fail("internal_error", "Could not credit compensation ledger.");
  }

  await db
    .from("phase_a_bookings")
    .update({
      no_show_photo_url: input.noShowPhotoUrl,
      status: "cancelled",
      updated_at: now.toISOString(),
    })
    .eq("id", input.bookingId);

  return ok({ creditedCents: compensationCents });
}
