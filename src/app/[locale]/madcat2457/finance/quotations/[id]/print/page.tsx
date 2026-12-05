import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { financeGuard } from "../../../guard";
import { PrintToolbar } from "./print-toolbar";
import { QuotationDocument } from "@/components/quotation/QuotationDocument";
import { getQuotation, getQuotationSettings } from "@/lib/quotations";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const q = await getQuotation(id);
  // The tab title becomes the suggested PDF file name when saving.
  return { title: { absolute: q ? `${q.number} ${q.clientCompany || q.clientContact}`.trim() : "Quotation" }, robots: { index: false, follow: false } };
}

/** Printable A4 quotation. "Download PDF" opens the print dialog → Save as PDF. */
export default async function PrintQuotationPage({ params }: { params: Promise<{ locale: string; id: string }> }) {
  const { locale, id } = await params;
  const locked = await financeGuard(locale);
  if (locked) return locked;
  const [quotation, settings] = await Promise.all([getQuotation(id), getQuotationSettings()]);
  if (!quotation) notFound();
  return (
    <main className="min-h-dvh bg-[#e9ecef] py-8 print:bg-white print:py-0">
      <style>{`
        @page { size: A4; margin: 0; }
        @media print {
          html, body { background: #fff !important; }
          .no-print { display: none !important; }
          .quotation-page { box-shadow: none !important; margin: 0 !important; }
        }
      `}</style>
      <PrintToolbar backHref={`/${locale}/madcat2457/finance/quotations/${quotation.id}`} />
      <div className="flex justify-center px-4 print:px-0">
        <div className="shadow-[0_20px_60px_-20px_rgb(2_40_58/0.45)] print:shadow-none">
          <QuotationDocument quotation={quotation} settings={settings} />
        </div>
      </div>
    </main>
  );
}
