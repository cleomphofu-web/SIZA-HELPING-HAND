import { requireAdmin } from "@/server/policies/auth";
import { AdminShell } from "@/components/AdminShell";
import { getAdminSubscriptionPayments, type AdminSubscriptionRecord } from "@/server/views/admin-subscription";
import { RecordPaymentForm } from "./RecordPaymentForm";

export const dynamic = "force-dynamic";

export default async function AdminPaymentsPage() {
  await requireAdmin();
  const paymentsResult = await getAdminSubscriptionPayments();
  const payments: AdminSubscriptionRecord[] = paymentsResult.ok ? paymentsResult.data : [];

  return (
    <AdminShell>
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
        <div className="mb-8">
          <p className="text-xs font-semibold uppercase tracking-wider text-neutral-500 mb-1">
            Admin / Payments
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-neutral-900">
            Helper Subscriptions & Payments
          </h1>
          <p className="text-sm text-neutral-600 mt-2">
            Record cleared prepaid subscription payments received via EFT or direct transfer.
          </p>
        </div>

        <div className="bg-white border border-neutral-200 rounded-2xl p-6 shadow-sm mb-10 max-w-xl">
          <h2 className="text-base font-semibold text-neutral-900 mb-4">Record New Cleared Payment</h2>
          <RecordPaymentForm />
        </div>

        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-bold text-neutral-900">Recent Cleared Payments</h2>
          <span className="text-xs text-neutral-500">
            {payments.length} {payments.length === 1 ? "record" : "records"}
          </span>
        </div>

        <div className="bg-white border border-neutral-200 rounded-2xl shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm text-neutral-800">
              <thead className="bg-neutral-50 border-b border-neutral-200 text-xs font-semibold text-neutral-600 uppercase tracking-wider">
                <tr>
                  <th className="px-6 py-4">Helper</th>
                  <th className="px-6 py-4">Amount</th>
                  <th className="px-6 py-4">Period</th>
                  <th className="px-6 py-4">Reference</th>
                  <th className="px-6 py-4">Valid Until</th>
                  <th className="px-6 py-4">Recorded At</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-200">
                {payments.map((p: AdminSubscriptionRecord) => (
                  <tr key={p.id} className="hover:bg-neutral-50/50 transition-colors">
                    <td className="px-6 py-4 font-semibold text-neutral-900">{p.helperName}</td>
                    <td className="px-6 py-4 font-mono font-semibold text-neutral-900">
                      R{(p.amountCents / 100).toFixed(2)}
                    </td>
                    <td className="px-6 py-4 text-neutral-700">
                      {p.periodMonths} {p.periodMonths === 1 ? "month" : "months"}
                    </td>
                    <td className="px-6 py-4">
                      <code className="text-xs font-mono bg-neutral-100 text-neutral-800 px-2 py-0.5 rounded border border-neutral-200">
                        {p.reference}
                      </code>
                    </td>
                    <td className="px-6 py-4 font-mono text-xs text-neutral-600">
                      {new Date(p.paidUntilAfter).toLocaleDateString("en-ZA")}
                    </td>
                    <td className="px-6 py-4 font-mono text-xs text-neutral-500">
                      {new Date(p.createdAt).toLocaleString("en-ZA", {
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
            {!payments.length ? (
              <div className="p-12 text-center text-sm text-neutral-500">
                No subscription payments recorded yet.
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </AdminShell>
  );
}
