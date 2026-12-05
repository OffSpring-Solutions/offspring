import type { CSSProperties } from "react";
import { SECTIONS, type DocCompany, type DocContext } from "./sections";
import { getTemplate } from "./templates";
import { company } from "@/config/company";
import { brand, siteUrl } from "@/config/site";
import { quotationTotals, type QuotationSettings } from "@/lib/quotation-shared";

/** Company details printed on quotations (from src/config/company.ts and site.ts). */
export const QUOTATION_COMPANY: DocCompany = {
  name: brand,
  tagline: "IT and Engineering · Software · IT products · Machinery supply · Installation",
  // One line on the quotation header; drop the country to keep it from wrapping
  address: company.address.replace(/,\s*Bangladesh$/i, ""),
  phone: company.phoneDisplay,
  // Both addresses, side by side on the quotation header
  email: `${company.email} · ${company.emailAlt}`,
  website: siteUrl.replace(/^https?:\/\//, ""),
  logo: "/images/logo/logo-mark.png",
};

/**
 * One A4 quotation page, assembled from the chosen template:
 * theme → CSS variables, then each section in the template's order.
 * Used for the live preview in the editor and for the printable/PDF page.
 */
export function QuotationDocument({
  quotation,
  settings,
}: {
  quotation: DocContext["q"];
  settings: QuotationSettings;
}) {
  const template = getTemplate(settings.template);
  const theme = template.theme;
  const ctx: DocContext = { q: quotation, settings, company: QUOTATION_COMPANY, totals: quotationTotals(quotation), theme };

  const vars = {
    "--q-primary": theme.primary,
    "--q-secondary": theme.secondary,
    "--q-accent": theme.accent,
    "--q-ink": theme.ink,
    "--q-muted": theme.muted,
    "--q-line": theme.line,
    "--q-soft": theme.soft,
    "--q-radius": `${theme.radius}px`,
  } as CSSProperties;

  return (
    <article
      className="quotation-page"
      style={{
        ...vars,
        width: "210mm",
        minHeight: "297mm",
        padding: "14mm",
        background: "#fff",
        color: theme.ink,
        fontFamily: theme.font,
        display: "flex",
        flexDirection: "column",
        boxSizing: "border-box",
        WebkitPrintColorAdjust: "exact",
        printColorAdjust: "exact",
      }}
    >
      {template.sections.map((id) => {
        const Section = SECTIONS[id];
        return <Section key={id} ctx={ctx} />;
      })}
    </article>
  );
}
