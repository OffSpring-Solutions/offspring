import "server-only";
import { getSupabaseAdmin } from "@/lib/supabase";
import type { FinanceEntry, FinanceKind, FinanceProject, FinanceSubscription } from "@/lib/finance-shared";

export type { FinanceEntry, FinanceKind, FinanceProject, FinanceSubscription } from "@/lib/finance-shared";
export { EXPENSE_CATEGORIES } from "@/lib/finance-shared";

type ProjectRow = { id: string; name: string };
type EntryRow = {
  id: string;
  project_id: string | null;
  kind: FinanceKind;
  amount: number | string;
  occurred_on: string;
  category: string | null;
  note: string | null;
};

/** Projects, ledger rows, and repeating subscriptions. The public key cannot read these tables. */
export async function getFinance(): Promise<{
  projects: FinanceProject[];
  entries: FinanceEntry[];
  subscriptions: FinanceSubscription[];
  error: "missing-key" | "missing-table" | null;
}> {
  const supabase = getSupabaseAdmin();
  if (!supabase) return { projects: [], entries: [], subscriptions: [], error: "missing-key" };

  const [projectsRes, entriesRes, subsRes] = await Promise.all([
    supabase.from("finance_projects").select("id, name").order("created_at", { ascending: true }),
    supabase
      .from("finance_entries")
      .select("id, project_id, kind, amount, occurred_on, category, note")
      .order("occurred_on", { ascending: false })
      .limit(5000),
    supabase.from("finance_subscriptions").select("id, name, amount, started_on, ended_on, note").order("created_at", { ascending: true }),
  ]);

  if (projectsRes.error || entriesRes.error || !projectsRes.data || !entriesRes.data) {
    return { projects: [], entries: [], subscriptions: [], error: "missing-table" };
  }

  const projects = (projectsRes.data as ProjectRow[]).map((p) => ({ id: p.id, name: p.name }));
  const entries = (entriesRes.data as EntryRow[])
    .map((row) => ({
      id: row.id,
      projectId: row.project_id ?? "",
      kind: row.kind,
      amount: Number(row.amount),
      occurredOn: row.occurred_on.slice(0, 10),
      category: row.category ?? "",
      note: row.note ?? "",
    }))
    .filter((e) => Number.isFinite(e.amount));

  const subscriptions = subsRes.error || !subsRes.data
    ? []
    : (subsRes.data as { id: string; name: string; amount: number | string; started_on: string; ended_on: string | null; note: string | null }[])
        .map((row) => ({
          id: row.id,
          name: row.name,
          amount: Number(row.amount),
          startedOn: row.started_on.slice(0, 10),
          endedOn: row.ended_on ? row.ended_on.slice(0, 10) : "",
          note: row.note ?? "",
        }))
        .filter((s) => Number.isFinite(s.amount));

  return { projects, entries, subscriptions, error: null };
}
