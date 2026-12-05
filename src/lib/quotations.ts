import "server-only";
import { getSupabaseAdmin } from "@/lib/supabase";
import { DEFAULT_SETTINGS, type Quotation, type QuotationItem, type QuotationSettings } from "@/lib/quotation-shared";

export type QuotationError = "missing-key" | "missing-table" | null;

type Row = {
  id: string;
  number: string;
  status: Quotation["status"];
  issue_date: string;
  valid_until: string | null;
  currency: Quotation["currency"];
  client_company: string;
  client_contact: string;
  client_phone: string;
  client_email: string;
  client_address: string;
  subject: string;
  items: unknown;
  discount: number | string;
  vat_percent: number | string;
  ait_percent: number | string;
  terms: string;
  notes: string;
  created_at: string;
};

const COLUMNS =
  "id, number, status, issue_date, valid_until, currency, client_company, client_contact, client_phone, client_email, client_address, subject, items, discount, vat_percent, ait_percent, terms, notes, created_at";

function items(value: unknown): QuotationItem[] {
  if (!Array.isArray(value)) return [];
  return value.map((i) => ({
    description: String(i?.description ?? ""),
    details: String(i?.details ?? ""),
    qty: Number(i?.qty) || 0,
    unit: String(i?.unit ?? ""),
    rate: Number(i?.rate) || 0,
  }));
}

function fromRow(r: Row): Quotation {
  return {
    id: r.id,
    number: r.number,
    status: r.status,
    issueDate: r.issue_date.slice(0, 10),
    validUntil: r.valid_until ? r.valid_until.slice(0, 10) : "",
    currency: r.currency,
    clientCompany: r.client_company,
    clientContact: r.client_contact,
    clientPhone: r.client_phone,
    clientEmail: r.client_email,
    clientAddress: r.client_address,
    subject: r.subject,
    items: items(r.items),
    discount: Number(r.discount) || 0,
    vatPercent: Number(r.vat_percent) || 0,
    aitPercent: Number(r.ait_percent) || 0,
    terms: r.terms,
    notes: r.notes,
    createdAt: r.created_at,
  };
}

/** All quotations, newest first. Only the server (secret key) can read this table. */
export async function getQuotations(): Promise<{ quotations: Quotation[]; error: QuotationError }> {
  const supabase = getSupabaseAdmin();
  if (!supabase) return { quotations: [], error: "missing-key" };
  const { data, error } = await supabase.from("quotations").select(COLUMNS).order("created_at", { ascending: false }).limit(1000);
  if (error || !data) return { quotations: [], error: "missing-table" };
  return { quotations: (data as Row[]).map(fromRow), error: null };
}

export async function getQuotation(id: string): Promise<Quotation | null> {
  const supabase = getSupabaseAdmin();
  if (!supabase || !/^[0-9a-f-]{36}$/i.test(id)) return null;
  const { data } = await supabase.from("quotations").select(COLUMNS).eq("id", id).maybeSingle();
  return data ? fromRow(data as Row) : null;
}

export async function getQuotationSettings(): Promise<QuotationSettings> {
  const supabase = getSupabaseAdmin();
  if (!supabase) return DEFAULT_SETTINGS;
  const { data } = await supabase
    .from("quotation_settings")
    .select("*")
    .eq("id", 1)
    .maybeSingle();
  if (!data) return DEFAULT_SETTINGS;
  return {
    template: data.template ?? DEFAULT_SETTINGS.template,
    tradeLicenseNo: data.trade_license_no ?? "",
    binNo: data.bin_no ?? "",
    signatoryName: data.signatory_name ?? "",
    signatoryTitle: data.signatory_title ?? "",
    validityDays: Number(data.validity_days) || DEFAULT_SETTINGS.validityDays,
    terms: data.terms ?? DEFAULT_SETTINGS.terms,
    footerNote: data.footer_note ?? DEFAULT_SETTINGS.footerNote,
  };
}
