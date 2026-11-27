import Link from "next/link";
import { t } from "@/content/t";
import { AdminShell } from "@/components/AdminShell";
import { getAdminSettings, type AdminSettingsView } from "@/server/views/admin-settings";
import { EDITABLE_CONFIG_KEYS, type RateCardRow, type TransportZoneRow } from "@/server/domain/admin-settings";
import { RateCardForm } from "./RateCardForm";
import { TransportZoneForm } from "./TransportZoneForm";
import { AppConfigForm } from "./AppConfigForm";

export const dynamic = "force-dynamic";

export default async function AdminSettingsPage() {
  const result = await getAdminSettings();

  if (!result.ok) {
    return (
      <AdminShell>
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-12" role="alert">
          <h1 className="text-2xl font-bold text-neutral-900">{t("admin.settings.error.title")}</h1>
          <p className="text-sm text-neutral-600 mt-2">{t("admin.settings.error.body")}</p>
          <Link
            href="/admin/settings"
            className="inline-flex items-center mt-4 px-4 py-2 bg-black text-white text-xs font-semibold rounded-lg hover:bg-neutral-800"
          >
            Retry
          </Link>
        </div>
      </AdminShell>
    );
  }

  const { rateCard, transportZones, appConfig } = result.data as AdminSettingsView;

  return (
    <AdminShell>
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-10">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-neutral-500 mb-1">
            {t("admin.settings.eyebrow")}
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-neutral-900">
            {t("admin.settings.title")}
          </h1>
          <p className="text-sm text-neutral-600 mt-2">{t("admin.settings.intro")}</p>
        </div>

        {/* ── Rate Card ──────────────────────────────────────────────── */}
        <section className="bg-white border border-neutral-200 rounded-2xl shadow-sm overflow-hidden p-6">
          <div className="mb-4">
            <h2 className="text-lg font-bold text-neutral-900">{t("admin.settings.rate_card.title")}</h2>
            <p className="text-xs text-neutral-500 mt-1">Configure baseline hourly and room estimate rates.</p>
          </div>
          {rateCard.length === 0 ? (
            <p className="text-sm text-neutral-500 py-4">No rate card entries found. Add them via migration.</p>
          ) : (
            <div className="border border-neutral-200 rounded-xl overflow-hidden overflow-x-auto">
              <table className="w-full text-left text-sm text-neutral-800">
                <thead className="bg-neutral-50 border-b border-neutral-200 text-xs font-semibold text-neutral-600 uppercase tracking-wider">
                  <tr>
                    <th className="px-4 py-3">{t("admin.settings.rate_card.service")}</th>
                    <th className="px-4 py-3">{t("admin.settings.rate_card.hourly")}</th>
                    <th className="px-4 py-3">{t("admin.settings.rate_card.bedroom")}</th>
                    <th className="px-4 py-3">{t("admin.settings.rate_card.bathroom")}</th>
                    <th className="px-4 py-3"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-200">
                  {rateCard.map((row: RateCardRow) => (
                    <tr key={row.id} className="hover:bg-neutral-50/50 transition-colors">
                      <RateCardForm row={row} />
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* ── Transport Zones ────────────────────────────────────────── */}
        <section className="bg-white border border-neutral-200 rounded-2xl shadow-sm overflow-hidden p-6">
          <div className="mb-4">
            <h2 className="text-lg font-bold text-neutral-900">{t("admin.settings.transport.title")}</h2>
            <p className="text-xs text-neutral-500 mt-1">Manage suburb availability and travel compensation.</p>
          </div>
          {transportZones.length === 0 ? (
            <p className="text-sm text-neutral-500 py-4">No transport zones configured. Add them via migration seed.</p>
          ) : (
            <div className="border border-neutral-200 rounded-xl overflow-hidden overflow-x-auto">
              <table className="w-full text-left text-sm text-neutral-800">
                <thead className="bg-neutral-50 border-b border-neutral-200 text-xs font-semibold text-neutral-600 uppercase tracking-wider">
                  <tr>
                    <th className="px-4 py-3">{t("admin.settings.transport.suburb")}</th>
                    <th className="px-4 py-3">{t("admin.settings.transport.region")}</th>
                    <th className="px-4 py-3">{t("admin.settings.transport.zone")}</th>
                    <th className="px-4 py-3">{t("admin.settings.transport.cents")}</th>
                    <th className="px-4 py-3">{t("admin.settings.transport.enabled")}</th>
                    <th className="px-4 py-3"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-200">
                  {transportZones.map((row: TransportZoneRow) => (
                    <tr key={row.suburb} className="hover:bg-neutral-50/50 transition-colors">
                      <TransportZoneForm row={row} />
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* ── App Config ────────────────────────────────────────────── */}
        <section className="bg-white border border-neutral-200 rounded-2xl shadow-sm overflow-hidden p-6">
          <div className="mb-4">
            <h2 className="text-lg font-bold text-neutral-900">{t("admin.settings.config.title")}</h2>
            <p className="text-xs text-neutral-500 mt-1">Platform operational windows and timeout periods.</p>
          </div>
          <div className="border border-neutral-200 rounded-xl overflow-hidden overflow-x-auto">
            <table className="w-full text-left text-sm text-neutral-800">
              <thead className="bg-neutral-50 border-b border-neutral-200 text-xs font-semibold text-neutral-600 uppercase tracking-wider">
                <tr>
                  <th className="px-4 py-3">Setting</th>
                  <th className="px-4 py-3">Value</th>
                  <th className="px-4 py-3"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-200">
                {EDITABLE_CONFIG_KEYS.map((key) => (
                  <tr key={key} className="hover:bg-neutral-50/50 transition-colors">
                    <AppConfigForm configKey={key} value={appConfig[key]} />
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </AdminShell>
  );
}
