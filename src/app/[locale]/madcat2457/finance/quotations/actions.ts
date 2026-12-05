"use server";

import { revalidatePath } from "next/cache";
import { isDeskAuthed, isFinanceAuthed } from "@/lib/admin-session";
import { getSupabaseAdmin } from "@/lib/supabase";
import {
  QUOTATION_STATUSES,
  addDays,
  dhakaToday,
  type QuotationCurrency,
  type QuotationItem,
  type QuotationStatus,
} from "@/lib/quotation-shared";
import { enabledLocales } from "@/i18n/config";
import { DESK } from "../../admin-shell";
import { QUOTATION_TEMPLATES } from "@/components/quotation/templates";

type Result<T = object> = ({ ok: true } & T) | { ok: false; error: string };

const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Admin sign-in + finance password + server key, or a reason why not. */
async function gate() {
  if (!(await isDeskAuthed())) return { error: "Your session has ended. Please sign in again.", supabase: null } as const;
  if (!(await isFinanceAuthed())) return { error: "Enter the finance password first.", supabase: null } as const;
  const supabase = getSupabaseAdmin();
  if (!supabase) return { error: "The Supabase secret key is missing on the server.", supabase: null } as const;
  return { error: null, supabase } as const;
}

function refresh(id?: string) {
  for (const l of enabledLocales) {
    revalidatePath(`/${l}/${DESK}/finance/quotations`);
    if (id) revalidatePath(`/${l}/${DESK}/finance/quotations/${id}`);
  }
}

const text = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const num = (v: unknown, max: number) => {
  const n = Number(typeof v === "string" ? v.replace(/,/g, "") : v);
  return Number.isFinite(n) && n >= 0 ? Math.min(Math.round(n * 100) / 100, max) : 0;
};

export type QuotationInput = {
  id?: string;
  status: string;
  issueDate: string;
  validUntil: string;
  currency: string;
  clientCompany: string;
  clientContact: string;
  clientPhone: string;
  clientEmail: string;
  clientAddress: string;
  subject: string;
  items: Partial<QuotationItem>[];
  discount: number | string;
  vatPercent: number | string;
  aitPercent: number | string;
  terms: string;
  notes: string;
};

/** Create (with an automatic number) or update a quotation. */
export async function saveQuotation(input: QuotationInput): Promise<Result<{ id: string; number: string }>> {
  const g = await gate();
  if (!g.supabase) return { ok: false, error: g.error };
  const supabase = g.supabase;

  const items = (Array.isArray(input.items) ? input.items : [])
    .slice(0, 100)
    .map((i) => ({
      description: text(i.description, 200),
      details: text(i.details, 600),
      qty: num(i.qty, 1_000_000),
      unit: text(i.unit, 20),
      rate: num(i.rate, 1_000_000_000),
    }))
    .filter((i) => i.description);
  if (items.length === 0) return { ok: false, error: "Add at least one item with a description." };

  const clientCompany = text(input.clientCompany, 160);
  const clientContact = text(input.clientContact, 120);
  if (!clientCompany && !clientContact) return { ok: false, error: "Add the client's company or contact name." };

  const issueDate = DATE.test(input.issueDate) ? input.issueDate : dhakaToday();
  const validUntil = DATE.test(input.validUntil) ? input.validUntil : addDays(issueDate, 30);
  if (validUntil < issueDate) return { ok: false, error: "“Valid until” must be on or after the issue date." };

  const status = (QUOTATION_STATUSES as string[]).includes(input.status) ? (input.status as QuotationStatus) : "draft";
  const currency: QuotationCurrency = input.currency === "USD" ? "USD" : "BDT";

  const row = {
    status,
    issue_date: issueDate,
    valid_until: validUntil,
    currency,
    client_company: clientCompany,
    client_contact: clientContact,
    client_phone: text(input.clientPhone, 40),
    client_email: text(input.clientEmail, 200),
    client_address: text(input.clientAddress, 400),
    subject: text(input.subject, 200),
    items,
    discount: num(input.discount, 1_000_000_000),
    vat_percent: Math.min(num(input.vatPercent, 100), 100),
    ait_percent: Math.min(num(input.aitPercent, 100), 100),
    terms: text(input.terms, 4000),
    notes: text(input.notes, 2000),
    updated_at: new Date().toISOString(),
  };

  if (input.id) {
    if (!ID.test(input.id)) return { ok: false, error: "That quotation could not be found." };
    const { data, error } = await supabase.from("quotations").update(row).eq("id", input.id).select("id, number").maybeSingle();
    if (error || !data) return { ok: false, error: "Could not save the quotation." };
    refresh(data.id);
    return { ok: true, id: data.id, number: data.number };
  }

  const { data: number, error: numberError } = await supabase.rpc("next_quotation_number");
  if (numberError || typeof number !== "string") {
    return { ok: false, error: "Could not create a quotation number. Run supabase/quotations.sql in the Supabase SQL editor, then try again." };
  }
  const { data, error } = await supabase.from("quotations").insert({ ...row, number }).select("id, number").single();
  if (error || !data) return { ok: false, error: "Could not create the quotation." };
  refresh(data.id);
  return { ok: true, id: data.id, number: data.number };
}

export async function setQuotationStatus(id: string, status: string): Promise<Result> {
  const g = await gate();
  if (!g.supabase) return { ok: false, error: g.error };
  if (!ID.test(id) || !(QUOTATION_STATUSES as string[]).includes(status)) return { ok: false, error: "Invalid request." };
  const { error } = await g.supabase.from("quotations").update({ status, updated_at: new Date().toISOString() }).eq("id", id);
  if (error) return { ok: false, error: "Could not update the status." };
  refresh(id);
  return { ok: true };
}

/** Copy a quotation into a new draft with a fresh number and today's date. */
export async function duplicateQuotation(id: string): Promise<Result<{ id: string }>> {
  const g = await gate();
  if (!g.supabase) return { ok: false, error: g.error };
  if (!ID.test(id)) return { ok: false, error: "That quotation could not be found." };
  const { data: src } = await g.supabase.from("quotations").select("*").eq("id", id).maybeSingle();
  if (!src) return { ok: false, error: "That quotation could not be found." };
  const { data: number, error: numberError } = await g.supabase.rpc("next_quotation_number");
  if (numberError || typeof number !== "string") return { ok: false, error: "Could not create a quotation number." };
  const today = dhakaToday();
  const span = src.valid_until ? Math.max(1, Math.round((Date.parse(src.valid_until) - Date.parse(src.issue_date)) / 86_400_000)) : 30;
  const { id: _oldId, created_at: _c, updated_at: _u, number: _n, ...rest } = src;
  void _oldId; void _c; void _u; void _n;
  const { data, error } = await g.supabase
    .from("quotations")
    .insert({ ...rest, number, status: "draft", issue_date: today, valid_until: addDays(today, span) })
    .select("id")
    .single();
  if (error || !data) return { ok: false, error: "Could not duplicate the quotation." };
  refresh();
  return { ok: true, id: data.id };
}

export async function deleteQuotation(id: string): Promise<Result> {
  const g = await gate();
  if (!g.supabase) return { ok: false, error: g.error };
  if (!ID.test(id)) return { ok: false, error: "That quotation could not be found." };
  const { error } = await g.supabase.from("quotations").delete().eq("id", id);
  if (error) return { ok: false, error: "Could not delete the quotation." };
  refresh();
  return { ok: true };
}

/** Company details and standard terms printed on every quotation. */
export async function saveQuotationSettings(form: FormData): Promise<Result> {
  const g = await gate();
  if (!g.supabase) return { ok: false, error: g.error };
  const days = Math.round(Number(form.get("validityDays")));
  const template = text(form.get("template"), 40);
  const row = {
    id: 1,
    template: template in QUOTATION_TEMPLATES ? template : "classic",
    trade_license_no: text(form.get("tradeLicenseNo"), 80),
    bin_no: text(form.get("binNo"), 80),
    signatory_name: text(form.get("signatoryName"), 120),
    signatory_title: text(form.get("signatoryTitle"), 120),
    validity_days: Number.isFinite(days) && days >= 1 && days <= 365 ? days : 30,
    terms: text(form.get("terms"), 4000),
    footer_note: text(form.get("footerNote"), 300),
    updated_at: new Date().toISOString(),
  };
  const { error } = await g.supabase.from("quotation_settings").upsert(row, { onConflict: "id" });
  if (error) return { ok: false, error: "Could not save the settings. Run supabase/quotations.sql in the Supabase SQL editor, then try again." };
  refresh();
  return { ok: true };
}
