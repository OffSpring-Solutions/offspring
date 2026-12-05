import type { Metadata } from "next";
import Link from "next/link";
import { AdminShell, DESK } from "../../../admin-shell";
import { FinanceTabs, financeGuard } from "../../guard";
import { QuotationEditor } from "../quotation-editor";
import { newDraft } from "@/lib/quotation-shared";
import { getQuotationSettings } from "@/lib/quotations";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "New quotation", robots: { index: false, follow: false } };

export default async function NewQuotationPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const locked = await financeGuard(locale);
  if (locked) return locked;
  const settings = await getQuotationSettings();
  const base = `/${locale}/${DESK}/finance/quotations`;
  return (
    <AdminShell locale={locale} active="finance" title="Finance" wide>
      <FinanceTabs locale={locale} active="quotations" />
      <div className="mt-6 flex items-center gap-3">
        <Link href={base} className="text-[14px] font-medium text-fg-muted hover:text-fg">← Quotations</Link>
        <h2 className="text-xl font-semibold tracking-tight">New quotation</h2>
        <span className="text-[13px] text-fg-subtle">· number is created when you save</span>
      </div>
      <QuotationEditor initial={newDraft(settings)} settings={settings} base={base} />
    </AdminShell>
  );
}
