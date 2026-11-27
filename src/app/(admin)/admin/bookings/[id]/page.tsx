import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/server/policies/auth";
import { getBookingView } from "@/server/views/booking-read";
import { getShortlist } from "@/app/(admin)/admin/bookings/actions";
import { AdminShell } from "@/components/AdminShell";
import { AssignmentControls } from "./HelperAssignmentControls";

export const dynamic = "force-dynamic";

export default async function BookingDetailPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const result = await getBookingView(id);
  if (!result.ok || result.data.audience !== "admin") notFound();
  const booking = result.data;
  const shortlist = await getShortlist(id);
  if (!shortlist.ok) notFound();

  return (
    <AdminShell>
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-8">
        <div>
          <Link
            className="text-xs font-semibold text-neutral-500 hover:text-black transition-colors"
            href="/admin/bookings"
          >
            ← Back to bookings
          </Link>
          <div className="flex items-center gap-3 mt-4">
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-neutral-900">
              {booking.suburb}
            </h1>
            <span
              className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold capitalize ${
                booking.status === "assigned"
                  ? "bg-emerald-100 text-emerald-800"
                  : booking.status === "in_progress"
                  ? "bg-sky-100 text-sky-800"
                  : booking.status === "completed"
                  ? "bg-emerald-100 text-emerald-800"
                  : booking.status === "cancelled"
                  ? "bg-neutral-100 text-neutral-600"
                  : "bg-amber-100 text-amber-800"
              }`}
            >
              {booking.status.replace("_", " ")}
            </span>
          </div>
          <p className="text-xs font-mono text-neutral-400 mt-1">Booking ID: {id}</p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Main Info */}
          <div className="lg:col-span-2 space-y-6">
            <div className="bg-white border border-neutral-200 rounded-2xl p-6 shadow-sm space-y-4">
              <h2 className="text-base font-semibold text-neutral-900 border-b border-neutral-100 pb-3">
                Booking Information
              </h2>
              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                <div>
                  <dt className="text-xs font-semibold text-neutral-500 uppercase">Services</dt>
                  <dd className="mt-1 font-medium text-neutral-900 capitalize">
                    {booking.services.join(", ")}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-semibold text-neutral-500 uppercase">Helpers Needed</dt>
                  <dd className="mt-1 font-medium text-neutral-900">
                    {booking.helpersNeeded} {booking.helpersNeeded === 1 ? "helper" : "helpers"}
                  </dd>
                </div>
                <div className="sm:col-span-2">
                  <dt className="text-xs font-semibold text-neutral-500 uppercase">Scheduled Time</dt>
                  <dd className="mt-1 font-medium text-neutral-900 font-mono text-xs">
                    {new Date(booking.startAt).toLocaleString("en-ZA", {
                      timeZone: "Africa/Johannesburg",
                      dateStyle: "medium",
                      timeStyle: "short",
                    })}{" "}
                    to{" "}
                    {new Date(booking.endAt).toLocaleTimeString("en-ZA", {
                      timeZone: "Africa/Johannesburg",
                      timeStyle: "short",
                    })}
                  </dd>
                </div>
                <div className="sm:col-span-2">
                  <dt className="text-xs font-semibold text-neutral-500 uppercase">Address</dt>
                  <dd className="mt-1 font-medium text-neutral-900">{booking.address}</dd>
                </div>
                <div className="sm:col-span-2">
                  <dt className="text-xs font-semibold text-neutral-500 uppercase">Access Notes</dt>
                  <dd className="mt-1 text-neutral-700 bg-neutral-50 p-3 rounded-lg border border-neutral-100">
                    {booking.accessNotes || "None provided"}
                  </dd>
                </div>
              </dl>
            </div>
          </div>

          {/* Helper Assignment Panel */}
          <aside className="space-y-6">
            <div className="bg-white border border-neutral-200 rounded-2xl p-6 shadow-sm">
              <h2 className="text-base font-semibold text-neutral-900 border-b border-neutral-100 pb-3 mb-4">
                Approved Helpers Shortlist
              </h2>
              <AssignmentControls
                bookingId={id}
                helpers={shortlist.data.candidates}
                version={shortlist.data.version}
              />
            </div>
          </aside>
        </div>
      </div>
    </AdminShell>
  );
}
