/**
 * QUOTATION DESIGNS — the one place to change how quotations look.
 *
 * A template = a theme (colours, font, header/table style) + the order of sections.
 * - Change colours or style: edit a theme below.
 * - Reorder or hide parts: edit a template's `sections` list.
 * - New design: copy a template, give it a new key; it appears in
 *   Finance → Quotations → Quotation settings → "Quotation design" automatically.
 * Section blocks live in sections.tsx; this file holds no JSX so the server can read it too.
 */

export type SectionId =
  | "header" // logo, company, contacts
  | "title" // "QUOTATION" + number / dates
  | "parties" // quotation for (client) + quotation details side by side
  | "subject" // subject line
  | "items" // line items table
  | "totals" // subtotal, discount, VAT, AIT, total
  | "words" // amount in words
  | "notes" // free notes for this quotation
  | "terms" // terms & conditions
  | "signature" // authorised signature
  | "footer"; // license, BIN, website, thank-you note

export type QuotationTheme = {
  /** Main brand colour (headings, table header, total band) */
  primary: string;
  /** Second colour for gradients and highlights */
  secondary: string;
  /** Small accents (badges, rules) */
  accent: string;
  ink: string;
  muted: string;
  line: string;
  /** Light tint used for zebra rows and boxes */
  soft: string;
  font: string;
  /** band = coloured header strip · rule = white header with a coloured line · split = logo panel on the left */
  header: "band" | "rule" | "split";
  /** filled = coloured table header · lined = minimal lines only */
  table: "filled" | "lined";
  /** Corner rounding for boxes, in px */
  radius: number;
};

export type QuotationTemplate = {
  label: string;
  description: string;
  theme: QuotationTheme;
  sections: SectionId[];
};

const brand = {
  navy: "#02283a",
  green: "#00775f",
  bright: "#1fa85a",
  amber: "#ffb21e",
};

/** Uses the site's brand font (Barlow, set in app/[locale]/layout.tsx). */
const FONT = `var(--font-brand), "Barlow", "Segoe UI", Roboto, Helvetica, Arial, sans-serif`;

export const QUOTATION_TEMPLATES = {
  classic: {
    label: "Classic",
    description: "navy-to-green header band, filled table",
    theme: {
      primary: brand.navy,
      secondary: brand.green,
      accent: brand.amber,
      ink: "#0a0d14",
      muted: "#5b6472",
      line: "#dfe3e8",
      soft: "#f3f7f6",
      font: FONT,
      header: "band",
      table: "filled",
      radius: 10,
    },
    sections: ["header", "title", "parties", "subject", "items", "totals", "words", "notes", "terms", "signature", "footer"],
  },
  minimal: {
    label: "Minimal",
    description: "white header with a green rule, light lines",
    theme: {
      primary: brand.green,
      secondary: brand.bright,
      accent: brand.green,
      ink: "#0a0d14",
      muted: "#5b6472",
      line: "#e4e7eb",
      soft: "#f7f8fa",
      font: FONT,
      header: "rule",
      table: "lined",
      radius: 6,
    },
    sections: ["header", "title", "parties", "subject", "items", "totals", "words", "notes", "terms", "signature", "footer"],
  },
  executive: {
    label: "Executive",
    description: "dark side panel with logo, amber accents",
    theme: {
      primary: brand.navy,
      secondary: brand.navy,
      accent: brand.amber,
      ink: "#0a0d14",
      muted: "#5b6472",
      line: "#e1e4e8",
      soft: "#f5f6f8",
      font: FONT,
      header: "split",
      table: "filled",
      radius: 4,
    },
    sections: ["header", "parties", "subject", "items", "totals", "words", "terms", "notes", "signature", "footer"],
  },
} satisfies Record<string, QuotationTemplate>;

export type TemplateKey = keyof typeof QUOTATION_TEMPLATES;

export function getTemplate(key: string | undefined): QuotationTemplate {
  return (QUOTATION_TEMPLATES as Record<string, QuotationTemplate>)[key ?? ""] ?? QUOTATION_TEMPLATES.classic;
}
