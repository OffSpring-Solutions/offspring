import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AdminShell, DESK } from "../../../admin-shell";
import { FinanceTabs, financeGuard } from "../../guard";
import { QuotationEditor } from "../quotation-editor";
import { getQuotation, getQuotationSettings } from "@/lib/quotations";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Quotation", robots: { index: false, follow: false } };

export default async function EditQuotationPage({ params }: { params: Promise<{ locale: string; id: string }> }) {
  const { locale, id } = await params;
  const locked = await financeGuard(locale);
  if (locked) return locked;
  const [quotation, settings] = await Promise.all([getQuotation(id), getQuotationSettings()]);
  if (!quotation) notFound();
  const base = `/${locale}/${DESK}/finance/quotations`;
  return (
    <AdminShell locale={locale} active="finance" title="Finance" wide>
      <FinanceTabs locale={locale} active="quotations" />
      <div className="mt-6 flex flex-wrap items-center gap-3">
        <Link href={base} className="text-[14px] font-medium text-fg-muted hover:text-fg">← Quotations</Link>
        <h2 className="font-mono text-xl font-semibold tracking-tight">{quotation.number}</h2>
        <a href={`${base}/${quotation.id}/print`} target="_blank" rel="noopener" className="ml-auto rounded-full border border-line-strong px-4 py-2 text-[13px] font-semibold hover:bg-fg/5">
          Open PDF
        </a>
      </div>
      <QuotationEditor key={quotation.id} initial={quotation} settings={settings} base={base} />
    </AdminShell>
  );
}
