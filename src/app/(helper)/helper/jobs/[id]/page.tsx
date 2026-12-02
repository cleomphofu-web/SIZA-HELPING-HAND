import Link from "next/link";
import { redirect, notFound } from "next/navigation";
import { requireActor } from "@/server/policies/auth";
import { getBookingView } from "@/server/views/booking-read";
import { HelperActiveJobPanel } from "@/components/HelperActiveJobPanel";

export default async function HelperJobDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  let actor;
  try {
    actor = await requireActor();
  } catch {
    redirect("/login");
  }
  if (actor.role !== "helper") redirect("/");

  const { id } = await params;
  const result = await getBookingView(id);
  if (!result.ok || result.data.audience !== "helper") {
    notFound();
  }
  const booking = result.data;

  return (
    <main className="min-h-screen bg-[#f5f5f5] text-black pb-36 font-sans">
      {/* Top Header */}
      <header className="sticky top-0 z-30 bg-black/95 text-white backdrop-blur-md border-b border-white/10 px-4 sm:px-8 py-3.5 transition-all">
        <div className="max-w-4xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link
              href="/helper"
              className="text-lg font-bold tracking-tighter hover:opacity-80 transition-opacity"
            >
              siZa.
            </Link>
            <span className="text-white/30" aria-hidden="true">/</span>
            <span className="text-xs font-semibold uppercase tracking-wider text-neutral-300">
              Job Specifications
            </span>
          </div>
          <Link
            href="/helper/jobs"
            className="text-xs font-medium text-neutral-300 hover:text-white transition-colors px-3 py-1.5 rounded-lg hover:bg-white/10"
          >
            ← Back to jobs
          </Link>
        </div>
      </header>

      <div className="max-w-4xl mx-auto px-4 sm:px-6 pt-6 pb-12 space-y-6">
        <HelperActiveJobPanel
          job={{
            bookingId: booking.id,
            status: booking.status ?? "assigned",
            suburb: booking.suburb ?? "Johannesburg",
            addressLine: booking.address,
            hostFirstName: booking.hostFirstName,
            hostPhone: booking.hostPhone,
            startAt: booking.startAt ?? new Date().toISOString(),
            payPerHelperCents: booking.payPerHelperCents,
            transportPerHelperCents: booking.transportPerHelperCents,
            checkedInAt: booking.checkedInAt,
          }}
        />
      </div>
    </main>
  );
}
