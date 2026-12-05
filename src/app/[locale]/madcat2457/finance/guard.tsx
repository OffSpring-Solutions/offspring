import Link from "next/link";
import type { ReactNode } from "react";
import clsx from "clsx";
import { AdminShell, DESK } from "../admin-shell";
import { LoginForm } from "../login-form";
import { FinanceLock } from "./lock-form";
import { isDeskAuthed, isFinanceAuthed } from "@/lib/admin-session";

/**
 * Both locks for anything under Finance (ledger and quotations):
 * admin sign-in first, then the separate finance password.
 * Returns the screen to show instead of the page, or null when unlocked.
 */
export async function financeGuard(locale: string, failed = false): Promise<ReactNode | null> {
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
        <FinanceLock locale={locale} failed={failed} />
      </AdminShell>
    );
  }
  return null;
}

/** Ledger · Quotations switch shown at the top of the Finance pages. */
export function FinanceTabs({ locale, active }: { locale: string; active: "ledger" | "quotations" }) {
  const tabs = [
    { id: "ledger", label: "Ledger", to: `/${locale}/${DESK}/finance` },
    { id: "quotations", label: "Quotations", to: `/${locale}/${DESK}/finance/quotations` },
  ] as const;
  return (
    <nav aria-label="Finance sections" className="mt-6 flex gap-1 border-b border-line">
      {tabs.map((t) => (
        <Link
          key={t.id}
          href={t.to}
          aria-current={active === t.id ? "page" : undefined}
          className={clsx(
            "-mb-px border-b-2 px-4 py-2.5 text-[14px] font-semibold transition-colors",
            active === t.id ? "border-signal text-fg" : "border-transparent text-fg-muted hover:text-fg",
          )}
        >
          {t.label}
        </Link>
      ))}
    </nav>
  );
}
