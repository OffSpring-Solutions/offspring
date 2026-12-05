/** Quotation types and maths shared by the editor (browser) and the server. */

export type QuotationStatus = "draft" | "sent" | "accepted" | "rejected";
export type QuotationCurrency = "BDT" | "USD";

export const QUOTATION_STATUSES: QuotationStatus[] = ["draft", "sent", "accepted", "rejected"];
export const QUOTATION_UNITS = ["pcs", "unit", "set", "job", "lot", "month", "year", "hour", "day", "metre", "sq ft", "kg"] as const;

export type QuotationItem = {
  description: string;
  details: string;
  qty: number;
  unit: string;
  rate: number;
};

export type Quotation = {
  id: string;
  number: string;
  status: QuotationStatus;
  issueDate: string;
  validUntil: string;
  currency: QuotationCurrency;
  clientCompany: string;
  clientContact: string;
  clientPhone: string;
  clientEmail: string;
  clientAddress: string;
  subject: string;
  items: QuotationItem[];
  discount: number;
  vatPercent: number;
  aitPercent: number;
  terms: string;
  notes: string;
  createdAt: string;
};

export type QuotationSettings = {
  /** Design of the printed quotation — a key of QUOTATION_TEMPLATES */
  template: string;
  tradeLicenseNo: string;
  binNo: string;
  signatoryName: string;
  signatoryTitle: string;
  validityDays: number;
  terms: string;
  footerNote: string;
};

export const DEFAULT_SETTINGS: QuotationSettings = {
  template: "classic",
  tradeLicenseNo: "",
  binNo: "",
  signatoryName: "",
  signatoryTitle: "",
  validityDays: 30,
  terms: [
    "Prices are quoted in Bangladeshi Taka (BDT) unless stated otherwise.",
    "VAT and AIT are applied as shown above, as per government regulations.",
    "Payment: 50% advance with the work order; the balance on delivery or completion.",
    "Delivery or completion time will be confirmed with the work order.",
    "Warranty as per the manufacturer's terms, where applicable.",
    "Any work or items outside this quotation will be quoted separately.",
  ].join("\n"),
  footerNote: "Thank you for considering Offspring Solutions.",
};

const round2 = (n: number) => Math.round(n * 100) / 100;

export function lineTotal(item: Pick<QuotationItem, "qty" | "rate">) {
  return round2((Number(item.qty) || 0) * (Number(item.rate) || 0));
}

/** Subtotal → minus discount → plus VAT and AIT (each a % of the discounted amount). */
export function quotationTotals(q: Pick<Quotation, "items" | "discount" | "vatPercent" | "aitPercent">) {
  const subtotal = round2(q.items.reduce((n, i) => n + lineTotal(i), 0));
  const discount = Math.min(round2(Number(q.discount) || 0), subtotal);
  const taxable = round2(subtotal - discount);
  const vat = round2((taxable * (Number(q.vatPercent) || 0)) / 100);
  const ait = round2((taxable * (Number(q.aitPercent) || 0)) / 100);
  const total = round2(taxable + vat + ait);
  return { subtotal, discount, taxable, vat, ait, total };
}

export function formatMoney(n: number, currency: QuotationCurrency) {
  const body = new Intl.NumberFormat(currency === "BDT" ? "en-IN" : "en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(n);
  return currency === "BDT" ? `৳ ${body}` : `$ ${body}`;
}

/* ── Amount in words ("Taka One Lakh Twenty Thousand Only") ─────────── */

const ONES = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen"];
const TENS = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];

function belowHundred(n: number) {
  return n < 20 ? ONES[n] : `${TENS[Math.floor(n / 10)]}${n % 10 ? ` ${ONES[n % 10]}` : ""}`;
}

function belowThousand(n: number) {
  const h = Math.floor(n / 100);
  const r = n % 100;
  return [h ? `${ONES[h]} Hundred` : "", r ? belowHundred(r) : ""].filter(Boolean).join(" ");
}

/** South-Asian grouping: crore, lakh, thousand (used for Taka). */
function wordsLakh(n: number): string {
  if (n === 0) return "Zero";
  const parts: string[] = [];
  const crore = Math.floor(n / 10_000_000);
  n %= 10_000_000;
  const lakh = Math.floor(n / 100_000);
  n %= 100_000;
  const thousand = Math.floor(n / 1000);
  n %= 1000;
  if (crore) parts.push(`${wordsLakh(crore)} Crore`);
  if (lakh) parts.push(`${belowHundred(lakh)} Lakh`);
  if (thousand) parts.push(`${belowHundred(thousand)} Thousand`);
  if (n) parts.push(belowThousand(n));
  return parts.join(" ");
}

/** International grouping: billion, million, thousand (used for dollars). */
function wordsIntl(n: number): string {
  if (n === 0) return "Zero";
  const scales = [
    [1_000_000_000, "Billion"],
    [1_000_000, "Million"],
    [1000, "Thousand"],
  ] as const;
  const parts: string[] = [];
  for (const [size, name] of scales) {
    const chunk = Math.floor(n / size);
    if (chunk) parts.push(`${belowThousand(chunk)} ${name}`);
    n %= size;
  }
  if (n) parts.push(belowThousand(n));
  return parts.join(" ");
}

export function amountInWords(total: number, currency: QuotationCurrency) {
  const whole = Math.floor(total + 1e-9);
  const cents = Math.round((total - whole) * 100);
  if (currency === "BDT") {
    return `Taka ${wordsLakh(whole)}${cents ? ` and ${belowHundred(cents)} Paisa` : ""} Only`;
  }
  return `US Dollars ${wordsIntl(whole)}${cents ? ` and ${belowHundred(cents)} Cents` : ""} Only`;
}

export function dhakaToday() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Dhaka", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}

export function addDays(isoDate: string, days: number) {
  const d = new Date(`${isoDate}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function formatDate(isoDate: string) {
  if (!isoDate) return "";
  return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${isoDate}T00:00:00Z`));
}

/** A quotation before it is saved (no id or number yet). */
export type QuotationDraft = Omit<Quotation, "id" | "createdAt"> & { id?: string };

/** A blank quotation pre-filled with today's date, default validity and the standard terms. */
export function newDraft(settings: QuotationSettings): QuotationDraft {
  const today = dhakaToday();
  return {
    number: "",
    status: "draft",
    issueDate: today,
    validUntil: addDays(today, settings.validityDays),
    currency: "BDT",
    clientCompany: "",
    clientContact: "",
    clientPhone: "",
    clientEmail: "",
    clientAddress: "",
    subject: "",
    items: [{ description: "", details: "", qty: 1, unit: "pcs", rate: 0 }],
    discount: 0,
    vatPercent: 0,
    aitPercent: 0,
    terms: settings.terms,
    notes: "",
  };
}
