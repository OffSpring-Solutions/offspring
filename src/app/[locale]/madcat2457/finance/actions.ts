"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { isDeskAuthed, isFinanceAuthed, setFinanceCookie, financePasswordMatch } from "@/lib/admin-session";
import { getSupabaseAdmin } from "@/lib/supabase";
import { EXPENSE_CATEGORIES, type FinanceKind } from "@/lib/finance-shared";
import { enabledLocales } from "@/i18n/config";
import { DESK } from "../admin-shell";

const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function refresh() {
  for (const locale of enabledLocales) revalidatePath(`/${locale}/${DESK}/finance`);
}

async function desk() {
  if (!(await isDeskAuthed())) return { error: "Your session has ended. Please sign in again." as const, supabase: null };
  if (!(await isFinanceAuthed())) return { error: "Enter the finance password first." as const, supabase: null };
  const supabase = getSupabaseAdmin();
  if (!supabase) return { error: "The Supabase secret key is missing on the server." as const, supabase: null };
  return { error: null, supabase };
}

function money(value: string) {
  const n = Number(value.replace(/,/g, "").trim());
  if (!Number.isFinite(n) || n <= 0 || n > 1_000_000_000_000) return null;
  return Math.round(n * 100) / 100;
}

export async function createFinanceProject(form: FormData): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  const gate = await desk();
  if (!gate.supabase) return { ok: false, error: gate.error };
  const name = String(form.get("name") ?? "").trim().slice(0, 80);
  if (!name) return { ok: false, error: "Enter a project name." };
  const { data, error } = await gate.supabase.from("finance_projects").insert({ name }).select("id").single();
  if (error || !data) {
    if (error?.code === "23505") return { ok: false, error: "A project with that name already exists." };
    return { ok: false, error: "Could not create the project. Run supabase/finance.sql in the Supabase SQL editor, then try again." };
  }
  refresh();
  return { ok: true, id: data.id };
}

export async function renameFinanceProject(form: FormData): Promise<{ ok: true } | { ok: false; error: string }> {
  const gate = await desk();
  if (!gate.supabase) return { ok: false, error: gate.error };
  const id = String(form.get("id") ?? "");
  const name = String(form.get("name") ?? "").trim().slice(0, 80);
  if (!ID.test(id)) return { ok: false, error: "That project could not be found." };
  if (!name) return { ok: false, error: "Enter a project name." };
  const { error } = await gate.supabase.from("finance_projects").update({ name }).eq("id", id);
  if (error) {
    if (error.code === "23505") return { ok: false, error: "A project with that name already exists." };
    return { ok: false, error: "Could not rename that project." };
  }
  refresh();
  return { ok: true };
}

export async function deleteFinanceProject(id: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const gate = await desk();
  if (!gate.supabase) return { ok: false, error: gate.error };
  if (!ID.test(id)) return { ok: false, error: "That project could not be found." };
  await gate.supabase.from("finance_entries").delete().eq("project_id", id);
  const { error } = await gate.supabase.from("finance_projects").delete().eq("id", id);
  if (error) return { ok: false, error: "Could not delete that project." };
  refresh();
  return { ok: true };
}

function entryFields(form: FormData) {
  const monthly = form.get("monthly") === "1";
  const projectId = String(form.get("projectId") ?? "");
  if (!monthly && !ID.test(projectId)) return { error: "Choose a project first." as const };
  const kind = monthly ? "expense" : String(form.get("kind") ?? "");
  if (kind !== "income" && kind !== "expense") return { error: "Choose income or expense." as const };
  const amount = money(String(form.get("amount") ?? ""));
  if (amount == null) return { error: "Enter an amount greater than zero." as const };
  const occurredOn = String(form.get("date") ?? "").trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(occurredOn)) return { error: "Choose a date." as const };
  const categoryRaw = String(form.get("category") ?? "").trim().slice(0, 80);
  const category = (EXPENSE_CATEGORIES as readonly string[]).includes(categoryRaw) ? categoryRaw : "Other";
  const note = String(form.get("note") ?? "").trim().slice(0, 240);
  return {
    row: {
      project_id: monthly ? null : projectId,
      kind: kind as FinanceKind,
      amount,
      occurred_on: occurredOn,
      category: kind === "expense" ? category : "",
      note,
      project: "",
    },
  };
}

export async function addFinanceEntry(form: FormData): Promise<{ ok: true } | { ok: false; error: string }> {
  const gate = await desk();
  if (!gate.supabase) return { ok: false, error: gate.error };
  const parsed = entryFields(form);
  if ("error" in parsed) return { ok: false, error: parsed.error ?? "Could not read that entry." };
  const { error } = await gate.supabase.from("finance_entries").insert(parsed.row);
  if (error) return { ok: false, error: "Could not save that entry. Run supabase/finance.sql in the Supabase SQL editor, then try again." };
  refresh();
  return { ok: true };
}

export async function updateFinanceEntry(form: FormData): Promise<{ ok: true } | { ok: false; error: string }> {
  const gate = await desk();
  if (!gate.supabase) return { ok: false, error: gate.error };
  const id = String(form.get("id") ?? "");
  if (!ID.test(id)) return { ok: false, error: "That entry could not be found." };
  const parsed = entryFields(form);
  if ("error" in parsed) return { ok: false, error: parsed.error ?? "Could not read that entry." };
  const { error } = await gate.supabase.from("finance_entries").update(parsed.row).eq("id", id);
  if (error) return { ok: false, error: "Could not update that entry." };
  refresh();
  return { ok: true };
}

export async function deleteFinanceEntry(id: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const gate = await desk();
  if (!gate.supabase) return { ok: false, error: gate.error };
  if (!ID.test(id)) return { ok: false, error: "That entry could not be found." };
  const { error } = await gate.supabase.from("finance_entries").delete().eq("id", id);
  if (error) return { ok: false, error: "Could not delete that entry." };
  refresh();
  return { ok: true };
}

function subscriptionFields(form: FormData) {
  const name = String(form.get("name") ?? "").trim().slice(0, 80);
  const amount = money(String(form.get("amount") ?? ""));
  const startedOn = String(form.get("startedOn") ?? "").trim();
  const endedRaw = String(form.get("endedOn") ?? "").trim();
  const note = String(form.get("note") ?? "").trim().slice(0, 240);
  if (!name) return { error: "Name the subscription." as const };
  if (amount == null) return { error: "Enter a monthly amount greater than zero." as const };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(startedOn)) return { error: "Choose a start date." as const };
  if (endedRaw && !/^\d{4}-\d{2}-\d{2}$/.test(endedRaw)) return { error: "The end date is not valid." as const };
  if (endedRaw && endedRaw < startedOn) return { error: "The end date must be on or after the start date." as const };
  return { row: { name, amount, started_on: startedOn, ended_on: endedRaw || null, note } };
}

export async function saveFinanceSubscription(form: FormData): Promise<{ ok: true } | { ok: false; error: string }> {
  const gate = await desk();
  if (!gate.supabase) return { ok: false, error: gate.error };
  const parsed = subscriptionFields(form);
  if ("error" in parsed) return { ok: false, error: parsed.error ?? "Could not read that subscription." };
  const id = String(form.get("id") ?? "");
  const query = ID.test(id)
    ? gate.supabase.from("finance_subscriptions").update(parsed.row).eq("id", id)
    : gate.supabase.from("finance_subscriptions").insert(parsed.row);
  const { error } = await query;
  if (error) return { ok: false, error: "Could not save that subscription. Run supabase/finance.sql again in the Supabase SQL editor." };
  refresh();
  return { ok: true };
}

export async function stopFinanceSubscription(id: string, endedOn: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const gate = await desk();
  if (!gate.supabase) return { ok: false, error: gate.error };
  if (!ID.test(id) || !/^\d{4}-\d{2}-\d{2}$/.test(endedOn)) return { ok: false, error: "That subscription could not be updated." };
  const { error } = await gate.supabase.from("finance_subscriptions").update({ ended_on: endedOn }).eq("id", id);
  if (error) return { ok: false, error: "Could not stop that subscription." };
  refresh();
  return { ok: true };
}

export async function resumeFinanceSubscription(id: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const gate = await desk();
  if (!gate.supabase) return { ok: false, error: gate.error };
  if (!ID.test(id)) return { ok: false, error: "That subscription could not be found." };
  const { error } = await gate.supabase.from("finance_subscriptions").update({ ended_on: null }).eq("id", id);
  if (error) return { ok: false, error: "Could not resume that subscription." };
  refresh();
  return { ok: true };
}

export async function deleteFinanceSubscription(id: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const gate = await desk();
  if (!gate.supabase) return { ok: false, error: gate.error };
  if (!ID.test(id)) return { ok: false, error: "That subscription could not be found." };
  const { error } = await gate.supabase.from("finance_subscriptions").delete().eq("id", id);
  if (error) return { ok: false, error: "Could not delete that subscription." };
  refresh();
  return { ok: true };
}

/** Second lock. The admin session must already be open. */
export async function unlockFinance(formData: FormData) {
  const raw = String(formData.get("locale") ?? "en");
  const locale = (enabledLocales as readonly string[]).includes(raw) ? raw : "en";
  const path = `/${locale}/${DESK}/finance`;
  if (!(await isDeskAuthed())) redirect(`/${locale}/${DESK}`);
  const password = String(formData.get("password") ?? "");
  if (!financePasswordMatch(password)) {
    await new Promise((r) => setTimeout(r, 400));
    redirect(`${path}?e=1`);
  }
  await setFinanceCookie();
  redirect(path);
}
