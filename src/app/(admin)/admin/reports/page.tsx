import Link from "next/link";
import { requireAdmin } from "@/server/policies/auth";
import { createSupabaseAdminClient } from "@/server/db/admin";
import { AdminShell } from "@/components/AdminShell";

export const dynamic = "force-dynamic";

export default async function AdminReportsPage() {
  await requireAdmin();
  const { data: reports } = await createSupabaseAdminClient()
    .from("phase_a_reports")
    .select("id, booking_id, category, text, status, created_at")
    .order("created_at", { ascending: false });

  return (
    <AdminShell>
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
        <div className="mb-8">
          <p className="text-xs font-semibold uppercase tracking-wider text-neutral-500 mb-1">
            Admin / Reports
          </p>
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-neutral-900">
                Reports & Incidents
              </h1>
              <p className="text-sm text-neutral-600 mt-2">
                Review flagged issues, safety notices, and dispute reports from hosts and helpers.
              </p>
            </div>
            <div className="text-xs font-medium text-neutral-500 bg-neutral-100 border border-neutral-200 px-3 py-1.5 rounded-lg w-fit">
              Total reports: <span className="font-semibold text-neutral-900">{reports?.length ?? 0}</span>
            </div>
          </div>
        </div>

        <div className="bg-white border border-neutral-200 rounded-2xl shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm text-neutral-800">
              <thead className="bg-neutral-50 border-b border-neutral-200 text-xs font-semibold text-neutral-600 uppercase tracking-wider">
                <tr>
                  <th className="px-6 py-4">Category</th>
                  <th className="px-6 py-4">Booking</th>
                  <th className="px-6 py-4">Report Details</th>
                  <th className="px-6 py-4">Status</th>
                  <th className="px-6 py-4">Received</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-200">
                {(reports ?? []).map((report) => (
                  <tr key={report.id} className="hover:bg-neutral-50/50 transition-colors">
                    <td className="px-6 py-4">
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-neutral-100 text-neutral-800 border border-neutral-200 capitalize">
                        {report.category}
                      </span>
                    </td>
                    <td className="px-6 py-4 font-mono text-xs text-neutral-600">
                      {report.booking_id ? (
                        <Link
                          href={`/admin/bookings/${report.booking_id}`}
                          className="font-semibold text-neutral-900 hover:underline"
                        >
                          {report.booking_id.slice(0, 8)}…
                        </Link>
                      ) : (
                        <span className="text-neutral-400">—</span>
                      )}
                    </td>
                    <td className="px-6 py-4 text-neutral-800 max-w-md">
                      <p className="line-clamp-2">{report.text}</p>
                    </td>
                    <td className="px-6 py-4">
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold capitalize ${
                          report.status === "resolved"
                            ? "bg-emerald-100 text-emerald-800"
                            : report.status === "dismissed"
                            ? "bg-neutral-100 text-neutral-600"
                            : "bg-amber-100 text-amber-800"
                        }`}
                      >
                        {report.status}
                      </span>
                    </td>
                    <td className="px-6 py-4 font-mono text-xs text-neutral-500 whitespace-nowrap">
                      {new Date(report.created_at).toLocaleString("en-ZA", {
                        timeZone: "Africa/Johannesburg",
                        year: "numeric",
                        month: "2-digit",
                        day: "2-digit",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!reports?.length ? (
              <div className="p-12 text-center text-sm text-neutral-500">
                No reports filed yet.
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </AdminShell>
  );
}
