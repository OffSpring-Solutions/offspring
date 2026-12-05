import type { Metadata } from "next";
import Link from "next/link";
import { AdminShell, DESK } from "../../admin-shell";
import { FinanceTabs, financeGuard } from "../guard";
import { QuotationList } from "./quotation-list";
import { SettingsForm } from "./settings-form";
import { getQuotationSettings, getQuotations } from "@/lib/quotations";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Quotations",
  robots: { index: false, follow: false },
};

export default async function QuotationsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const locked = await financeGuard(locale);
  if (locked) return locked;

  const [{ quotations, error }, settings] = await Promise.all([getQuotations(), getQuotationSettings()]);
  const base = `/${locale}/${DESK}/finance/quotations`;

  return (
    <AdminShell locale={locale} active="finance" title="Finance" wide>
      <FinanceTabs locale={locale} active="quotations" />

      <div className="mt-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight">Quotations</h2>
          <p className="mt-1 text-[15px] text-fg-muted">Create branded quotations, download them as PDF, and track their status.</p>
        </div>
        {!error && (
          <Link href={`${base}/new`} className="inline-flex h-11 items-center gap-2 rounded-full bg-accent px-5 text-[14px] font-semibold text-ink hover:bg-accent-strong">
            <span className="text-lg leading-none">+</span> New quotation
          </Link>
        )}
      </div>

      {error === "missing-key" && (
        <p className="card-surface mt-8 rounded-2xl p-5 text-[15px] leading-relaxed text-fg-muted">
          Quotations need the Supabase secret key in <span className="font-mono text-[13px] text-fg">SUPABASE_SERVICE_ROLE_KEY</span>, then a restart.
        </p>
      )}
      {error === "missing-table" && (
        <p className="card-surface mt-8 rounded-2xl p-5 text-[15px] leading-relaxed text-fg-muted">
          Quotations are not set up yet. In Supabase → SQL Editor, run{" "}
          <span className="font-mono text-[13px] text-fg">supabase/quotations.sql</span>, then reload this page.
        </p>
      )}

      {!error && (
        <>
          <QuotationList quotations={quotations} base={base} />
          <SettingsForm settings={settings} />
        </>
      )}
    </AdminShell>
  );
}
