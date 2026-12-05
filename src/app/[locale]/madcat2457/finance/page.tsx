import type { Metadata } from "next";
import { AdminShell } from "../admin-shell";
import { LoginForm } from "../login-form";
import { FinanceDesk } from "./finance-desk";
import { FinanceLock } from "./lock-form";
import { FinanceTabs } from "./guard";
import { isDeskAuthed, isFinanceAuthed } from "@/lib/admin-session";
import { getFinance } from "@/lib/finance";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Finance",
  robots: { index: false, follow: false },
};

export default async function FinancePage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ e?: string }>;
}) {
  const { locale } = await params;
  const { e } = await searchParams;

  if (!(await isDeskAuthed())) {
    return (
      <main id="main" className="flex min-h-dvh items-center justify-center px-5 py-16">
        <LoginForm locale={locale} failed={false} />
      </main>
    );
  }

  if (!(await isFinanceAuthed())) {
    return (
      <AdminShell locale={locale} active="finance" title="Finance">
        <FinanceLock locale={locale} failed={e === "1"} />
      </AdminShell>
    );
  }

  const { projects, entries, error } = await getFinance();

  return (
    <AdminShell locale={locale} active="finance" title="Finance" wide>
      <FinanceTabs locale={locale} active="ledger" />
      <p className="mt-3 max-w-2xl text-[15px] leading-relaxed text-fg-muted">
        The first card is the company total, every month added together. Under it is only the month you select. Profit is what the projects earn. Savings is what remains after the monthly costs.
      </p>

      {error === "missing-key" && (
        <p className="card-surface mt-8 rounded-2xl p-5 text-[15px] leading-relaxed text-fg-muted">
          Finance needs the Supabase secret key in <span className="font-mono text-[13px] text-fg">SUPABASE_SERVICE_ROLE_KEY</span>, then a restart.
        </p>
      )}
      {error === "missing-table" && (
        <p className="card-surface mt-8 rounded-2xl p-5 text-[15px] leading-relaxed text-fg-muted">
          The ledger is not set up yet. In Supabase → SQL Editor, run{" "}
          <span className="font-mono text-[13px] text-fg">supabase/finance.sql</span> again, then reload this page.
        </p>
      )}
      {!error && <FinanceDesk projects={projects} entries={entries} />}
    </AdminShell>
  );
}
