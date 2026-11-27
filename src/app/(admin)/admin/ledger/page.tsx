import { requireAdmin } from "@/server/policies/auth";
import { AdminShell } from "@/components/AdminShell";
import { getAdminLedgerEntries } from "@/server/views/admin-ledger";
import { t } from "@/content/t";

export const metadata = { title: "Ledger & Payouts — siZa Admin" };
export const dynamic = "force-dynamic";

function formatZar(cents: bigint) {
  return `R${(Number(cents) / 100).toFixed(2)}`;
}

function kindLabel(kind: string) {
  const map: Record<string, string> = {
    host_payment: "Host payment",
    platform_fee: "Platform fee",
    helper_payable: "Helper payable",
    payout: "Payout (EFT)",
    refund: "Refund",
    held: "Held",
    adjustment: "Adjustment",
  };
  return map[kind] ?? kind;
}

function kindBadgeClass(kind: string) {
  if (kind === "host_payment") return "bg-emerald-100 text-emerald-800 border-emerald-200";
  if (kind === "platform_fee") return "bg-sky-100 text-sky-800 border-sky-200";
  if (kind === "helper_payable") return "bg-amber-100 text-amber-800 border-amber-200";
  if (kind === "payout") return "bg-purple-100 text-purple-800 border-purple-200";
  if (kind === "refund") return "bg-rose-100 text-rose-800 border-rose-200";
  return "bg-neutral-100 text-neutral-700 border-neutral-200";
}

export default async function AdminLedgerPage() {
  await requireAdmin();
  const entriesResult = await getAdminLedgerEntries(100);
  const entries = entriesResult.ok ? entriesResult.data : [];

  return (
    <AdminShell>
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
        <div className="mb-8">
          <p className="text-xs font-semibold uppercase tracking-wider text-neutral-500 mb-1">
            Admin / Ledger
          </p>
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-neutral-900">
                {t("admin.ledger.title")}
              </h1>
              <p className="text-sm text-neutral-600 mt-2">
                {t("admin.ledger.body")}
              </p>
            </div>
            <div className="text-xs font-medium text-neutral-500 bg-neutral-100 border border-neutral-200 px-3 py-1.5 rounded-lg w-fit">
              Entries: <span className="font-semibold text-neutral-900">{entries.length}</span>
            </div>
          </div>
        </div>

        <div className="bg-white border border-neutral-200 rounded-2xl shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm text-neutral-800">
              <thead className="bg-neutral-50 border-b border-neutral-200 text-xs font-semibold text-neutral-600 uppercase tracking-wider">
                <tr>
                  <th className="px-6 py-4">Date</th>
                  <th className="px-6 py-4">Booking</th>
                  <th className="px-6 py-4">Type</th>
                  <th className="px-6 py-4">Amount</th>
                  <th className="px-6 py-4">Description</th>
                  <th className="px-6 py-4">Reference</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-200">
                {entries.map((entry) => (
                  <tr key={entry.id} className="hover:bg-neutral-50/50 transition-colors">
                    <td className="px-6 py-4 font-mono text-xs text-neutral-600 whitespace-nowrap">
                      {new Date(entry.createdAt).toLocaleString("en-ZA", {
                        timeZone: "Africa/Johannesburg",
                        year: "numeric",
                        month: "2-digit",
                        day: "2-digit",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </td>
                    <td className="px-6 py-4 font-mono text-xs">
                      <code className="text-neutral-700 bg-neutral-100 px-1.5 py-0.5 rounded">
                        {entry.bookingId.slice(0, 8)}…
                      </code>
                    </td>
                    <td className="px-6 py-4">
                      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${kindBadgeClass(entry.kind)}`}>
                        {kindLabel(entry.kind)}
                      </span>
                    </td>
                    <td className="px-6 py-4 font-mono font-semibold text-neutral-900 whitespace-nowrap">
                      {formatZar(entry.amountCents)}
                    </td>
                    <td className="px-6 py-4 text-neutral-800">{entry.description}</td>
                    <td className="px-6 py-4 font-mono text-xs">
                      {entry.ref ? (
                        <code className="text-neutral-700 bg-neutral-100 px-1.5 py-0.5 rounded">
                          {entry.ref}
                        </code>
                      ) : (
                        <span className="text-neutral-400">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!entries.length && (
              <div className="p-12 text-center text-sm text-neutral-500">
                {t("admin.ledger.no_entries")}
              </div>
            )}
          </div>
        </div>

        {!entriesResult.ok && (
          <p className="mt-4 text-sm text-rose-600 font-medium">
            Could not load ledger entries. Try refreshing.
          </p>
        )}
      </div>
    </AdminShell>
  );
}
