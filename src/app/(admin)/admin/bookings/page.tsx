import Link from "next/link";
import { requireAdmin } from "@/server/policies/auth";
import { getAdminBookingSummaries } from "@/server/views/booking-read";
import { AdminShell } from "@/components/AdminShell";

export const dynamic = "force-dynamic";

export default async function AdminBookingsPage() {
  await requireAdmin();
  const result = await getAdminBookingSummaries();
  const bookings = result.ok ? result.data : [];

  return (
    <AdminShell>
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
        <div className="mb-8">
          <p className="text-xs font-semibold uppercase tracking-wider text-neutral-500 mb-1">
            Admin / Bookings
          </p>
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-neutral-900">
                Match the work
              </h1>
              <p className="text-sm text-neutral-600 mt-2">
                Unassigned requests close to their start time are flagged here first.
              </p>
            </div>
            <div className="text-xs font-medium text-neutral-500 bg-neutral-100 border border-neutral-200 px-3 py-1.5 rounded-lg w-fit">
              Total requests: <span className="font-semibold text-neutral-900">{bookings.length}</span>
            </div>
          </div>
        </div>

        <div className="bg-white border border-neutral-200 rounded-2xl shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm text-neutral-800">
              <thead className="bg-neutral-50 border-b border-neutral-200 text-xs font-semibold text-neutral-600 uppercase tracking-wider">
                <tr>
                  <th className="px-6 py-4">Suburb</th>
                  <th className="px-6 py-4">Services</th>
                  <th className="px-6 py-4">Helpers</th>
                  <th className="px-6 py-4">Start Time</th>
                  <th className="px-6 py-4">Status</th>
                  <th className="px-6 py-4">Alert</th>
                  <th className="px-6 py-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-200">
                {bookings.map((booking) => {
                  const isUrgent = booking.status === "open";
                  return (
                    <tr key={booking.id} className="hover:bg-neutral-50/50 transition-colors">
                      <td className="px-6 py-4 font-medium text-neutral-900">
                        <Link
                          href={`/admin/bookings/${booking.id}`}
                          className="font-semibold text-neutral-900 hover:underline block"
                        >
                          {booking.suburb}
                        </Link>
                        <span className="text-xs font-mono text-neutral-400 block mt-0.5">
                          {booking.id.slice(0, 8)}…
                        </span>
                      </td>
                      <td className="px-6 py-4 text-neutral-700 capitalize">
                        {booking.services.join(", ")}
                      </td>
                      <td className="px-6 py-4 text-neutral-700">
                        {booking.helpersNeeded} {booking.helpersNeeded === 1 ? "helper" : "helpers"}
                      </td>
                      <td className="px-6 py-4 font-mono text-xs text-neutral-600 whitespace-nowrap">
                        {new Date(booking.startAt).toLocaleString("en-ZA", {
                          timeZone: "Africa/Johannesburg",
                          year: "numeric",
                          month: "2-digit",
                          day: "2-digit",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </td>
                      <td className="px-6 py-4">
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
                      </td>
                      <td className="px-6 py-4">
                        {isUrgent ? (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-rose-100 text-rose-800 border border-rose-200">
                            <span className="size-1.5 rounded-full bg-rose-600 animate-pulse" />
                            Needs offers
                          </span>
                        ) : (
                          <span className="text-neutral-400 text-xs">—</span>
                        )}
                      </td>
                      <td className="px-6 py-4 text-right">
                        <Link
                          href={`/admin/bookings/${booking.id}`}
                          className="inline-flex items-center px-3 py-1.5 rounded-lg bg-black text-white text-xs font-semibold hover:bg-neutral-800 transition-colors"
                        >
                          Manage →
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {!bookings.length ? (
              <div className="p-12 text-center text-sm text-neutral-500">
                No booking requests yet.
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </AdminShell>
  );
}
