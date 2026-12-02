"use client";

import { useMemo, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import clsx from "clsx";
import { EXPENSE_CATEGORIES, type FinanceEntry, type FinanceProject } from "@/lib/finance-shared";
import { addFinanceEntry, createFinanceProject, deleteFinanceEntry, deleteFinanceProject, renameFinanceProject, updateFinanceEntry } from "./actions";

const money = new Intl.NumberFormat("en-BD", { style: "currency", currency: "BDT", minimumFractionDigits: 0, maximumFractionDigits: 2 });
const LOSS = "text-[#9f3a3a]";
const SLICE = {
  project: "#02283a",
  food: "#ffb21e",
  transport: "#1fa85a",
  subscriptions: "#3d7ea6",
  other: "#c5cad3",
  kept: "#00775f",
} as const;
const field = "mt-1.5 block h-10 w-full rounded-lg border border-line-strong bg-canvas px-3 text-[14px] font-normal text-fg";
const primary = "h-10 rounded-lg bg-ink px-4 text-[13px] font-semibold text-white disabled:opacity-50";
const quiet = "text-[13px] font-medium text-fg-muted hover:text-fg disabled:opacity-50";

function dhakaToday() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Dhaka", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}

function shiftMonth(ym: string, by: number) {
  const [y, m] = ym.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + by, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

function monthsEnding(ym: string, count = 12) {
  return Array.from({ length: count }, (_, i) => shiftMonth(ym, i - (count - 1)));
}

function monthLabel(ym: string, month: "long" | "short" = "long") {
  const [y, m] = ym.split("-").map(Number);
  return new Intl.DateTimeFormat("en-GB", { month, year: "numeric", timeZone: "UTC" }).format(new Date(Date.UTC(y, m - 1, 1)));
}

function sum(rows: FinanceEntry[]) {
  return rows.reduce((n, e) => n + e.amount, 0);
}

function categorySum(rows: FinanceEntry[], category: string) {
  return sum(rows.filter((e) => e.category === category));
}

type Books = {
  revenue: number;
  projectCosts: number;
  profit: number;
  food: number;
  transport: number;
  subscriptions: number;
  other: number;
  operating: number;
  savings: number;
};

function booksFrom(projectRows: FinanceEntry[], overhead: FinanceEntry[]): Books {
  const revenue = sum(projectRows.filter((e) => e.kind === "income"));
  const projectCosts = sum(projectRows.filter((e) => e.kind === "expense"));
  const food = categorySum(overhead, "Food");
  const transport = categorySum(overhead, "Transportation");
  const subscriptions = categorySum(overhead, "Subscriptions");
  const other = sum(overhead.filter((e) => e.category !== "Food" && e.category !== "Transportation" && e.category !== "Subscriptions"));
  const operating = food + transport + subscriptions + other;
  const profit = revenue - projectCosts;
  return { revenue, projectCosts, profit, food, transport, subscriptions, other, operating, savings: profit - operating };
}

function booksFor(ym: string, projectLedger: FinanceEntry[], monthlyLedger: FinanceEntry[]) {
  return booksFrom(
    projectLedger.filter((e) => e.occurredOn.startsWith(ym)),
    monthlyLedger.filter((e) => e.occurredOn.startsWith(ym)),
  );
}

function rate(part: number, whole: number) {
  if (whole === 0) return "—";
  return `${Math.round((part / whole) * 100)}%`;
}

function taka(amount: number, deduct = false) {
  const text = money.format(Math.abs(amount));
  if (amount < 0 || (deduct && amount > 0)) return `(${text})`;
  return text;
}

function slicesFor(books: Books) {
  const slices: { name: string; amount: number; color: string }[] = [
    { name: "Project costs", amount: books.projectCosts, color: SLICE.project },
    { name: "Food", amount: books.food, color: SLICE.food },
    { name: "Transport", amount: books.transport, color: SLICE.transport },
    { name: "Subscriptions", amount: books.subscriptions, color: SLICE.subscriptions },
    { name: "Other", amount: books.other, color: SLICE.other },
  ];
  if (books.savings > 0) slices.push({ name: "Kept", amount: books.savings, color: SLICE.kept });
  return slices;
}

export function FinanceDesk({
  projects,
  entries,
}: {
  projects: FinanceProject[];
  entries: FinanceEntry[];
}) {
  const router = useRouter();
  const ledgerRef = useRef<HTMLDivElement>(null);
  const [selected, setSelected] = useState(projects[0]?.id ?? "");
  const [kind, setKind] = useState<FinanceEntry["kind"]>("income");
  const [editing, setEditing] = useState<FinanceEntry | null>(null);
  const [renaming, setRenaming] = useState(false);
  const [creating, setCreating] = useState(false);
  const [addingEntry, setAddingEntry] = useState(false);
  const [addingCost, setAddingCost] = useState(false);
  const [month, setMonth] = useState(() => dhakaToday().slice(0, 7));
  const [monthlyEdit, setMonthlyEdit] = useState<FinanceEntry | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const today = dhakaToday();
  const projectLedger = useMemo(() => entries.filter((e) => e.projectId), [entries]);
  const monthlyLedger = useMemo(() => entries.filter((e) => !e.projectId && e.kind === "expense"), [entries]);

  const current = projects.find((p) => p.id === selected) ?? projects[0] ?? null;
  const life = useMemo(() => booksFrom(projectLedger, monthlyLedger), [projectLedger, monthlyLedger]);
  const now = booksFor(month, projectLedger, monthlyLedger);
  const prior = booksFor(shiftMonth(month, -1), projectLedger, monthlyLedger);
  const trail = monthsEnding(month).map((id) => ({ id, savings: booksFor(id, projectLedger, monthlyLedger).savings }));
  const projectEntries = current ? projectLedger.filter((e) => e.projectId === current.id) : [];
  const monthRows = monthlyLedger.filter((e) => e.occurredOn.startsWith(month));
  const monthDate = month === today.slice(0, 7) ? today : `${month}-01`;
  const period = monthLabel(month);
  const showEntryForm = addingEntry || editing != null || projectEntries.length === 0;
  const showCostForm = addingCost || monthlyEdit != null || monthRows.length === 0;
  const showCreate = creating || projects.length === 0;

  function pickProject(id: string, add = false) {
    setSelected(id);
    setEditing(null);
    setRenaming(false);
    setKind("income");
    setAddingEntry(add);
    if (add) requestAnimationFrame(() => ledgerRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" }));
  }

  async function run(form: HTMLFormElement | null, work: () => Promise<{ ok: true } | { ok: false; error: string } | { ok: true; id: string }>, done: (result: { ok: true; id?: string }) => void) {
    setBusy(true);
    setNotice(null);
    const result = await work();
    setBusy(false);
    if (!result.ok) {
      setNotice({ kind: "error", text: result.error });
      return;
    }
    form?.reset();
    done(result);
    router.refresh();
  }

  function onCreate(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    void run(form, () => createFinanceProject(new FormData(form)), (result) => {
      if (result.id) setSelected(result.id);
      setCreating(false);
      setNotice({ kind: "ok", text: "Project added." });
    });
  }

  function onAdd(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!current) return;
    const form = e.currentTarget;
    const wasEdit = editing != null;
    void run(form, () => (wasEdit ? updateFinanceEntry(new FormData(form)) : addFinanceEntry(new FormData(form))), () => {
      setEditing(null);
      setAddingEntry(false);
      setKind("income");
      setNotice({ kind: "ok", text: wasEdit ? "Entry updated." : "Saved to this project." });
    });
  }

  function onMonthly(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const wasEdit = monthlyEdit != null;
    void run(form, () => (wasEdit ? updateFinanceEntry(new FormData(form)) : addFinanceEntry(new FormData(form))), () => {
      setMonthlyEdit(null);
      setAddingCost(false);
      setNotice({ kind: "ok", text: wasEdit ? "Monthly cost updated." : "Monthly cost saved." });
    });
  }

  function onRename(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    void run(form, () => renameFinanceProject(new FormData(form)), () => {
      setRenaming(false);
      setNotice({ kind: "ok", text: "Project name updated." });
    });
  }

  async function onDeleteEntry(id: string) {
    if (!window.confirm("Delete this entry?")) return;
    setBusy(true);
    const result = await deleteFinanceEntry(id);
    setBusy(false);
    if (!result.ok) setNotice({ kind: "error", text: result.error });
    else router.refresh();
  }

  async function onDeleteProject(id: string, name: string) {
    if (!window.confirm(`Delete ${name} and all of its income and expenses?`)) return;
    setBusy(true);
    const result = await deleteFinanceProject(id);
    setBusy(false);
    if (!result.ok) setNotice({ kind: "error", text: result.error });
    else {
      if (selected === id) setSelected("");
      router.refresh();
    }
  }

  return (
    <div className="mt-8 grid gap-8">
      {notice && (
        <p className={clsx("rounded-lg px-4 py-3 text-[14px]", notice.kind === "error" ? "bg-[#fdecec] text-[#9f3a3a]" : "bg-signal-soft text-signal")} role="status">
          {notice.text}
        </p>
      )}

      <section className="card-surface relative overflow-hidden rounded-2xl p-5">
        <div className={clsx("pointer-events-none absolute -right-20 -top-24 h-64 w-64 rounded-full blur-2xl", life.savings < 0 ? "bg-[#9f3a3a]/15" : "bg-signal/15")} />
        <div className="pointer-events-none absolute -bottom-24 left-10 h-48 w-48 rounded-full bg-accent/20 blur-2xl" />
        <div className="relative">
          <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-fg-subtle">All time</p>
          <h2 className="mt-1 text-xl font-semibold tracking-tight">How the company is going</h2>
          <p className="mt-1 max-w-xl text-[13px] text-fg-muted">Every project and every monthly cost, added together. Changing the month below does not change this.</p>
          <div className="mt-5 grid items-center gap-6 lg:grid-cols-[minmax(0,22rem)_1fr]">
            <Ring
              slices={slicesFor(life)}
              caption={life.savings < 0 ? "Loss" : life.savings > 0 ? "Kept" : "Level"}
              center={taka(Math.abs(life.savings))}
              negative={life.savings < 0}
              label="All-time split of costs and money kept"
            />
            <dl className="grid gap-4 sm:grid-cols-2">
              <Total label="Revenue" value={taka(life.revenue)} hint="All project income" />
              <Total label="Profit" value={taka(life.profit)} hint="Revenue minus project costs" negative={life.profit < 0} />
              <Total label="Operating expenses" value={taka(life.operating)} hint="All monthly costs" />
              <Total label="Savings" value={taka(life.savings)} hint="Profit left after monthly costs" negative={life.savings < 0} />
            </dl>
          </div>
        </div>
      </section>

      <section className="grid gap-4">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-fg-subtle">Selected month</p>
            <h2 className="mt-1 text-xl font-semibold tracking-tight">{period}</h2>
          </div>
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => setMonth(shiftMonth(month, -1))} className="h-10 w-10 rounded-lg border border-line text-lg text-fg-muted hover:text-fg" aria-label="Previous month">
              ‹
            </button>
            <input type="month" value={month} onChange={(e) => e.target.value && setMonth(e.target.value)} aria-label="Month" className="h-10 rounded-lg border border-line-strong bg-canvas px-3 text-[14px] text-fg" />
            <button type="button" onClick={() => setMonth(shiftMonth(month, 1))} className="h-10 w-10 rounded-lg border border-line text-lg text-fg-muted hover:text-fg" aria-label="Next month">
              ›
            </button>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <Kpi label="Revenue" value={taka(now.revenue)} hint="Income booked to projects" current={now.revenue} previous={prior.revenue} />
          <Kpi label="Profit" value={taka(now.profit)} hint={now.revenue === 0 ? "Revenue minus project costs" : `${rate(now.profit, now.revenue)} of revenue, after project costs`} current={now.profit} previous={prior.profit} signed />
          <Kpi label="Operating expenses" value={taka(now.operating)} hint="Food, transport and other monthly costs" current={now.operating} previous={prior.operating} lowerIsBetter />
          <Kpi label="Savings" value={taka(now.savings)} hint={now.revenue === 0 ? "Profit left after operating costs" : `${rate(now.savings, now.revenue)} of revenue kept`} current={now.savings} previous={prior.savings} signed />
        </div>

        <div className="grid gap-4 lg:grid-cols-5">
          <article className="card-surface rounded-2xl p-5 lg:col-span-3">
            <h3 className="text-[13px] font-semibold tracking-tight">Profit and loss</h3>
            <p className="mt-1 text-[12px] text-fg-subtle">Compared with {monthLabel(shiftMonth(month, -1))}.</p>
            <dl className="mt-3">
              <Line label="Revenue" value={taka(now.revenue)} />
              <Line label="Project costs" value={taka(now.projectCosts, true)} />
              <Line label="Gross profit" value={taka(now.profit)} aside={rate(now.profit, now.revenue)} strong negative={now.profit < 0} />
              <Line label="Food" value={taka(now.food, true)} indent />
              <Line label="Transportation" value={taka(now.transport, true)} indent />
              <Line label="Subscriptions" value={taka(now.subscriptions, true)} indent />
              <Line label="Other operating" value={taka(now.other, true)} indent />
              <Line label="Operating expenses" value={taka(now.operating, true)} strong />
              <Line label="Savings" value={taka(now.savings)} aside={rate(now.savings, now.revenue)} strong negative={now.savings < 0} />
            </dl>
          </article>

          <article className="card-surface flex flex-col gap-6 rounded-2xl p-5 lg:col-span-2">
            <div>
              <h3 className="text-[13px] font-semibold tracking-tight">This month at a glance</h3>
              <Ring slices={slicesFor(now)} caption={period.slice(0, 3)} center={taka(Math.abs(now.savings))} negative={now.savings < 0} label={`${period} split of costs and money kept`} />
            </div>
            <div>
              <h3 className="text-[13px] font-semibold tracking-tight">Savings, last 12 months</h3>
              <Trend months={trail} active={month} onPick={setMonth} />
            </div>
          </article>
        </div>
      </section>

      <section className="card-surface rounded-2xl p-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-fg-subtle">Projects</p>
            <h2 className="mt-1 text-lg font-semibold tracking-tight">Results for {period}</h2>
            <p className="mt-1 text-[13px] text-fg-muted">Use Add entry on a project to record its income or expenses. The ledger below follows the project you pick.</p>
          </div>
          {!showCreate && (
            <button type="button" onClick={() => setCreating(true)} className={primary}>
              New project
            </button>
          )}
        </div>

        {showCreate && (
          <form onSubmit={onCreate} className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end">
            <label className="block min-w-0 flex-1 text-[12px] font-medium text-fg-muted">
              Project name
              <input name="name" required maxLength={80} placeholder="School ERP" className={field} />
            </label>
            <div className="flex items-center gap-3">
              <button type="submit" disabled={busy} className={primary}>
                Create project
              </button>
              {projects.length > 0 && (
                <button type="button" onClick={() => setCreating(false)} className={quiet}>
                  Cancel
                </button>
              )}
            </div>
          </form>
        )}

        <ProjectBars projects={projects} ledger={projectLedger} selected={current?.id ?? ""} onPick={pickProject} />

        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-[14px]">
            <thead className="bg-surface text-[11px] uppercase tracking-[0.14em] text-fg-subtle">
              <tr>
                <th className="px-3 py-2 font-medium">Project</th>
                <th className="px-3 py-2 text-right font-medium">Revenue</th>
                <th className="px-3 py-2 text-right font-medium">Expenses</th>
                <th className="px-3 py-2 text-right font-medium">Profit</th>
                <th className="px-3 py-2 font-medium">Margin</th>
                <th className="px-3 py-2 text-right font-medium">All-time profit</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {projects.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-3 py-6 text-fg-muted">
                    No projects yet.
                  </td>
                </tr>
              )}
              {projects.map((project) => {
                const rows = projectLedger.filter((e) => e.projectId === project.id);
                const periodRows = rows.filter((e) => e.occurredOn.startsWith(month));
                const revenue = sum(periodRows.filter((e) => e.kind === "income"));
                const expenses = sum(periodRows.filter((e) => e.kind === "expense"));
                const profit = revenue - expenses;
                const life = sum(rows.filter((e) => e.kind === "income")) - sum(rows.filter((e) => e.kind === "expense"));
                const on = current?.id === project.id;
                return (
                  <tr key={project.id} className={clsx("transition-colors", on && "bg-[#f4fbf7]")}>
                    <td className="px-3 py-3">
                      <div className="flex items-center justify-between gap-3">
                        <button type="button" onClick={() => pickProject(project.id)} className={clsx("text-left font-medium", on && "text-signal")} aria-current={on ? "true" : undefined}>
                          {project.name}
                        </button>
                        <button type="button" onClick={() => pickProject(project.id, true)} className="shrink-0 text-[13px] font-semibold text-signal">
                          Add entry
                        </button>
                      </div>
                    </td>
                    <td className="px-3 py-3 text-right tabular-nums">{taka(revenue)}</td>
                    <td className="px-3 py-3 text-right tabular-nums">{taka(expenses)}</td>
                    <td className={clsx("px-3 py-3 text-right font-medium tabular-nums", profit < 0 && LOSS)}>{taka(profit)}</td>
                    <td className="px-3 py-3">
                      <Margin revenue={revenue} profit={profit} />
                    </td>
                    <td className={clsx("px-3 py-3 text-right tabular-nums", life < 0 && LOSS)}>{taka(life)}</td>
                  </tr>
                );
              })}
            </tbody>
            {projects.length > 0 && (
              <tfoot className="border-t border-line text-[14px] font-semibold">
                <tr>
                  <td className="px-3 py-3">Total</td>
                  <td className="px-3 py-3 text-right tabular-nums">{taka(now.revenue)}</td>
                  <td className="px-3 py-3 text-right tabular-nums">{taka(now.projectCosts)}</td>
                  <td className={clsx("px-3 py-3 text-right tabular-nums", now.profit < 0 && LOSS)}>{taka(now.profit)}</td>
                  <td className="px-3 py-3">
                    <Margin revenue={now.revenue} profit={now.profit} />
                  </td>
                  <td />
                </tr>
              </tfoot>
            )}
          </table>
        </div>

        {current && (
          <div ref={ledgerRef} className="mt-4 rounded-xl bg-[#f4fbf7] p-4 transition-colors">
            <div className="flex flex-wrap items-center justify-between gap-3">
              {renaming ? (
                <form onSubmit={onRename} className="flex min-w-0 flex-1 items-center gap-2">
                  <input type="hidden" name="id" value={current.id} />
                  <input name="name" required maxLength={80} defaultValue={current.name} aria-label="Project name" className="h-10 min-w-0 flex-1 rounded-lg border border-line-strong bg-canvas px-3 text-[14px]" />
                  <button type="submit" disabled={busy} className="text-[13px] font-semibold text-signal">
                    Save
                  </button>
                  <button type="button" onClick={() => setRenaming(false)} className={quiet}>
                    Cancel
                  </button>
                </form>
              ) : (
                <>
                  <div>
                    <h3 className="text-[15px] font-semibold tracking-tight">{current.name}</h3>
                    <p className="mt-0.5 text-[12px] text-fg-subtle">Ledger for this project</p>
                  </div>
                  <div className="flex items-center gap-4">
                    {!showEntryForm && (
                      <button type="button" onClick={() => setAddingEntry(true)} className="text-[13px] font-semibold text-signal">
                        Add entry
                      </button>
                    )}
                    <button type="button" onClick={() => setRenaming(true)} className={quiet} disabled={busy}>
                      Rename
                    </button>
                    <button type="button" onClick={() => onDeleteProject(current.id, current.name)} className={quiet} disabled={busy}>
                      Delete
                    </button>
                  </div>
                </>
              )}
            </div>

            {showEntryForm && !renaming && (
              <form key={editing?.id ?? "new-entry"} onSubmit={onAdd} className="mt-4 grid max-w-3xl gap-3 sm:grid-cols-2">
                <input type="hidden" name="projectId" value={current.id} />
                {editing && <input type="hidden" name="id" value={editing.id} />}
                <label className="text-[12px] font-medium text-fg-muted">
                  Type
                  <select name="kind" value={kind} onChange={(e) => setKind(e.target.value as FinanceEntry["kind"])} className={field}>
                    <option value="income">Income</option>
                    <option value="expense">Expense</option>
                  </select>
                </label>
                <label className="text-[12px] font-medium text-fg-muted">
                  Amount (BDT)
                  <input name="amount" type="number" min="1" step="0.01" required inputMode="decimal" autoComplete="off" placeholder="0" defaultValue={editing?.amount ?? ""} className={field} />
                </label>
                <label className="text-[12px] font-medium text-fg-muted">
                  Date
                  <input name="date" type="date" required defaultValue={editing?.occurredOn ?? monthDate} className={field} />
                </label>
                {kind === "expense" && (
                  <label className="text-[12px] font-medium text-fg-muted">
                    Category
                    <select name="category" className={field} defaultValue={editing?.category || EXPENSE_CATEGORIES[0]}>
                      {EXPENSE_CATEGORIES.map((c) => (
                        <option key={c}>{c}</option>
                      ))}
                    </select>
                  </label>
                )}
                <label className={clsx("text-[12px] font-medium text-fg-muted", kind === "income" && "sm:col-span-1")}>
                  Note
                  <input name="note" maxLength={240} placeholder="Optional" defaultValue={editing?.note ?? ""} className={field} />
                </label>
                <div className="flex items-center gap-3 sm:col-span-2">
                  <button type="submit" disabled={busy} className={primary}>
                    {busy ? "Saving…" : editing ? "Save entry" : "Add to project"}
                  </button>
                  {(editing || projectEntries.length > 0) && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditing(null);
                        setAddingEntry(false);
                        setKind("income");
                      }}
                      className={quiet}
                    >
                      Cancel
                    </button>
                  )}
                </div>
              </form>
            )}

            {projectEntries.length > 0 && <p className="mt-4 text-[12px] text-fg-subtle">A mark on the left means the row is in {period}.</p>}
            <div className={clsx("overflow-x-auto", projectEntries.length > 0 ? "mt-2" : "mt-4")}>
              <table className="w-full min-w-[560px] text-left text-[14px]">
                <thead className="text-[11px] uppercase tracking-[0.14em] text-fg-subtle">
                  <tr>
                    <th className="py-2 pr-3 font-medium">Date</th>
                    <th className="py-2 pr-3 font-medium">Type</th>
                    <th className="py-2 pr-3 font-medium">Detail</th>
                    <th className="py-2 pr-3 text-right font-medium">Amount</th>
                    <th />
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {projectEntries.length === 0 && (
                    <tr>
                      <td colSpan={5} className="py-4 text-fg-muted">
                        No income or expenses on {current.name} yet.
                      </td>
                    </tr>
                  )}
                  {projectEntries.map((e) => (
                    <tr key={e.id} className={e.occurredOn.startsWith(month) ? "shadow-[inset_2px_0_0_var(--color-signal)]" : undefined}>
                      <td className="whitespace-nowrap py-2.5 pr-3 tabular-nums">{e.occurredOn}</td>
                      <td className="py-2.5 pr-3">{e.kind === "income" ? "Income" : "Expense"}</td>
                      <td className="py-2.5 pr-3 text-fg-muted">{e.kind === "expense" ? [e.category, e.note].filter(Boolean).join(" · ") || "—" : e.note || "—"}</td>
                      <td className={clsx("whitespace-nowrap py-2.5 pr-3 text-right font-medium tabular-nums", e.kind === "expense" && LOSS)}>
                        {e.kind === "expense" ? taka(e.amount, true) : taka(e.amount)}
                      </td>
                      <td className="py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() => {
                            setEditing(e);
                            setKind(e.kind);
                            setAddingEntry(true);
                          }}
                          className="mr-3 text-[13px] font-medium text-signal"
                          disabled={busy}
                        >
                          Edit
                        </button>
                        <button type="button" onClick={() => onDeleteEntry(e.id)} className={quiet} disabled={busy}>
                          Delete
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>

      <section>
        <article className="card-surface rounded-2xl p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-fg-subtle">Monthly costs</p>
              <h2 className="mt-1 text-lg font-semibold tracking-tight">{period}</h2>
              <p className="mt-1 text-[13px] text-fg-muted">Company costs that do not belong to a project. They reduce savings, not project profit.</p>
            </div>
            {!showCostForm && (
              <button type="button" onClick={() => setAddingCost(true)} className="shrink-0 text-[13px] font-semibold text-signal">
                Add cost
              </button>
            )}
          </div>

          {showCostForm && (
            <form key={monthlyEdit?.id ?? `month-${month}`} onSubmit={onMonthly} className="mt-4 grid gap-3 sm:grid-cols-2">
              <input type="hidden" name="monthly" value="1" />
              {monthlyEdit && <input type="hidden" name="id" value={monthlyEdit.id} />}
              <label className="text-[12px] font-medium text-fg-muted">
                Category
                <select name="category" defaultValue={monthlyEdit?.category || "Food"} className={field}>
                  {EXPENSE_CATEGORIES.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </label>
              <label className="text-[12px] font-medium text-fg-muted">
                Amount (BDT)
                <input name="amount" type="number" min="1" step="0.01" required inputMode="decimal" autoComplete="off" placeholder="0" defaultValue={monthlyEdit?.amount ?? ""} className={field} />
              </label>
              <label className="text-[12px] font-medium text-fg-muted">
                Date
                <input name="date" type="date" required defaultValue={monthlyEdit?.occurredOn ?? monthDate} className={field} />
              </label>
              <label className="text-[12px] font-medium text-fg-muted">
                Note
                <input name="note" maxLength={240} placeholder="Optional" defaultValue={monthlyEdit?.note ?? ""} className={field} />
              </label>
              <div className="flex items-center gap-3 sm:col-span-2">
                <button type="submit" disabled={busy} className={primary}>
                  {busy ? "Saving…" : monthlyEdit ? "Save cost" : "Add cost"}
                </button>
                {(monthlyEdit || monthRows.length > 0) && (
                  <button
                    type="button"
                    onClick={() => {
                      setMonthlyEdit(null);
                      setAddingCost(false);
                    }}
                    className={quiet}
                  >
                    Cancel
                  </button>
                )}
              </div>
            </form>
          )}

          <ul className="mt-4 divide-y divide-line">
            {monthRows.length === 0 && <li className="py-3 text-[14px] text-fg-muted">No monthly costs in {period}.</li>}
            {monthRows.map((e) => (
              <li key={e.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-[14px]">
                <span>
                  <span className="font-medium">{e.category}</span>
                  <span className="ml-2 tabular-nums text-fg-subtle">{e.occurredOn}</span>
                  {e.note && <span className="ml-2 text-fg-muted">{e.note}</span>}
                </span>
                <span className="flex items-center gap-3">
                  <span className={clsx("font-medium tabular-nums", LOSS)}>{taka(e.amount, true)}</span>
                  <button type="button" onClick={() => setMonthlyEdit(e)} className="text-[13px] font-medium text-signal" disabled={busy}>
                    Edit
                  </button>
                  <button type="button" onClick={() => onDeleteEntry(e.id)} className={quiet} disabled={busy}>
                    Delete
                  </button>
                </span>
              </li>
            ))}
          </ul>
        </article>
      </section>
    </div>
  );
}

function Total({ label, value, hint, negative = false }: { label: string; value: string; hint: string; negative?: boolean }) {
  return (
    <div>
      <dt className="text-[11px] font-medium uppercase tracking-[0.16em] text-fg-subtle">{label}</dt>
      <dd className={clsx("mt-1 text-[22px] font-semibold tracking-tight tabular-nums", negative && LOSS)}>{value}</dd>
      <dd className="mt-1 text-[12px] text-fg-muted">{hint}</dd>
    </div>
  );
}

function Kpi({ label, value, hint, current, previous, signed = false, lowerIsBetter = false }: { label: string; value: string; hint: string; current: number; previous: number; signed?: boolean; lowerIsBetter?: boolean }) {
  const delta = current - previous;
  const better = delta === 0 ? null : lowerIsBetter ? delta < 0 : delta > 0;
  return (
    <article className={clsx("card-surface rounded-2xl border-l-4 px-4 py-4", signed && current < 0 ? "border-l-[#9f3a3a]" : signed && current > 0 ? "border-l-signal" : lowerIsBetter ? "border-l-[#02283a]" : "border-l-accent")}>
      <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-fg-subtle">{label}</p>
      <p className={clsx("mt-2 text-[26px] font-semibold tracking-tight tabular-nums", signed && current < 0 && LOSS)}>{value}</p>
      <p className="mt-1 text-[12px] leading-snug text-fg-muted">{hint}</p>
      <p className={clsx("mt-3 text-[12px] tabular-nums", better == null ? "text-fg-subtle" : better ? "text-signal" : LOSS)}>
        {delta === 0 ? "No change from last month" : `${delta > 0 ? "+" : "−"}${money.format(Math.abs(delta))} from last month`}
      </p>
    </article>
  );
}

function Line({ label, value, aside, strong, indent, negative }: { label: string; value: string; aside?: string; strong?: boolean; indent?: boolean; negative?: boolean }) {
  return (
    <div className={clsx("flex items-baseline justify-between gap-4 py-1.5", strong && "mt-1 border-t border-line pt-2.5")}>
      <dt className={clsx("text-[14px]", strong ? "font-semibold" : "text-fg-muted", indent && "pl-4")}>{label}</dt>
      <dd className="flex items-baseline gap-3">
        {aside && <span className="text-[12px] tabular-nums text-fg-subtle">{aside}</span>}
        <span className={clsx("text-[14px] tabular-nums", strong && "font-semibold", negative && LOSS)}>{value}</span>
      </dd>
    </div>
  );
}

function Ring({ slices, caption, center, negative, label }: { slices: { name: string; amount: number; color: string }[]; caption: string; center: string; negative: boolean; label: string }) {
  const parts = slices.filter((slice) => slice.amount > 0);
  const total = parts.reduce((n, slice) => n + slice.amount, 0);
  const r = 52;
  const c = 2 * Math.PI * r;
  let cursor = 0;
  return (
    <div className="flex flex-wrap items-center gap-5">
      <div className="relative h-40 w-40 shrink-0">
        <svg viewBox="0 0 140 140" className="h-full w-full" role="img" aria-label={label}>
          <circle cx="70" cy="70" r={r} fill="none" stroke="#eef1f5" strokeWidth="18" />
          {total > 0 && parts.length === 1 && <circle cx="70" cy="70" r={r} fill="none" stroke={parts[0].color} strokeWidth="18" />}
          {total > 0 &&
            parts.length > 1 &&
            parts.map((slice) => {
              const len = (slice.amount / total) * c;
              const draw = Math.max(len - 3, 0);
              const node = (
                <circle
                  key={slice.name}
                  cx="70"
                  cy="70"
                  r={r}
                  fill="none"
                  stroke={slice.color}
                  strokeWidth="18"
                  strokeDasharray={`${draw} ${c - draw}`}
                  strokeDashoffset={-cursor}
                  transform="rotate(-90 70 70)"
                />
              );
              cursor += len;
              return node;
            })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center px-8 text-center">
          <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-fg-subtle">{caption}</span>
          <span className={clsx("mt-1 text-[12px] font-semibold leading-tight tabular-nums", negative && LOSS)}>{center}</span>
        </div>
      </div>
      <ul className="grid min-w-36 flex-1 gap-1.5 text-[13px]">
        {parts.length === 0 && <li className="text-fg-muted">Nothing recorded yet.</li>}
        {parts.map((slice) => (
          <li key={slice.name} className="flex items-center justify-between gap-3">
            <span className="flex items-center gap-2 text-fg-muted">
              <span className="h-2.5 w-2.5 rounded-full" style={{ background: slice.color }} />
              {slice.name}
            </span>
            <span className="tabular-nums">{taka(slice.amount)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Trend({ months, active, onPick }: { months: { id: string; savings: number }[]; active: string; onPick: (id: string) => void }) {
  const peak = Math.max(...months.map((m) => Math.abs(m.savings)), 1);
  const chosen = months.find((m) => m.id === active);
  return (
    <div className="mt-3">
      {chosen && (
        <p className={clsx("text-[13px] font-semibold tabular-nums", chosen.savings < 0 ? LOSS : "text-signal")}>
          {monthLabel(chosen.id, "short")} · {taka(chosen.savings)}
        </p>
      )}
      <div className="relative mt-2 flex h-36 items-stretch gap-1.5">
        <div className="pointer-events-none absolute inset-x-0 top-1/2 border-t border-dashed border-line-strong" />
        {months.map((m) => {
          const height = `${Math.max(m.savings === 0 ? 0 : 8, (Math.abs(m.savings) / peak) * 46)}%`;
          const on = m.id === active;
          return (
            <button key={m.id} type="button" onClick={() => onPick(m.id)} title={`${monthLabel(m.id, "short")}: ${taka(m.savings)}`} aria-label={`${monthLabel(m.id, "short")}, savings ${taka(m.savings)}`} className="relative h-full flex-1">
              <span
                className={clsx("absolute inset-x-0 rounded-md", m.savings < 0 ? "bg-gradient-to-b from-[#d36a6a] to-[#9f3a3a]" : "bg-gradient-to-t from-[#00775f] to-[#3dce7a]", on && "ring-2 ring-accent ring-offset-1")}
                style={m.savings < 0 ? { top: "50%", height } : { bottom: "50%", height }}
              />
            </button>
          );
        })}
      </div>
      <div className="mt-2 flex gap-1.5">
        {months.map((m) => (
          <span key={m.id} className={clsx("flex-1 text-center text-[10px]", m.id === active ? "font-semibold text-fg" : "text-fg-subtle")}>
            {monthLabel(m.id, "short").slice(0, 3)}
          </span>
        ))}
      </div>
    </div>
  );
}

function ProjectBars({ projects, ledger, selected, onPick }: { projects: FinanceProject[]; ledger: FinanceEntry[]; selected: string; onPick: (id: string, add?: boolean) => void }) {
  const rows = projects.map((project) => {
    const mine = ledger.filter((entry) => entry.projectId === project.id);
    const profit = sum(mine.filter((entry) => entry.kind === "income")) - sum(mine.filter((entry) => entry.kind === "expense"));
    return { id: project.id, name: project.name, profit };
  });
  const peak = Math.max(...rows.map((row) => Math.abs(row.profit)), 1);
  if (rows.length === 0) return null;
  return (
    <div className="mt-5">
      <p className="text-[12px] font-medium uppercase tracking-[0.14em] text-fg-subtle">All-time result</p>
      <ul className="mt-2 grid gap-1">
      {rows.map((row) => (
        <li key={row.id}>
          <div className={clsx("flex items-center gap-2 rounded-xl px-2 py-1.5 transition-colors", selected === row.id && "bg-[#f4fbf7]")}>
            <button type="button" onClick={() => onPick(row.id)} className="grid min-w-0 flex-1 grid-cols-[7.5rem_1fr_auto] items-center gap-3 text-left" aria-current={selected === row.id ? "true" : undefined}>
              <span className="truncate text-[14px] font-medium">{row.name}</span>
              <span className="h-3 overflow-hidden rounded-full bg-surface-2">
                <span className={clsx("block h-full rounded-full", row.profit < 0 ? "bg-gradient-to-r from-[#d36a6a] to-[#9f3a3a]" : "bg-gradient-to-r from-[#00775f] to-[#3dce7a]")} style={{ width: `${row.profit === 0 ? 0 : Math.max(6, (Math.abs(row.profit) / peak) * 100)}%` }} />
              </span>
              <span className={clsx("text-[13px] font-medium tabular-nums", row.profit < 0 && LOSS)}>{taka(row.profit)}</span>
            </button>
            <button type="button" onClick={() => onPick(row.id, true)} className="shrink-0 text-[13px] font-semibold text-signal">
              Add entry
            </button>
          </div>
        </li>
      ))}
    </ul>
    </div>
  );
}

function Margin({ revenue, profit }: { revenue: number; profit: number }) {
  if (revenue <= 0) return <span className="text-[12px] text-fg-subtle">—</span>;
  const pct = Math.round((profit / revenue) * 100);
  return (
    <span className="flex items-center gap-2">
      <span className="h-1.5 w-14 overflow-hidden rounded-full bg-surface-2">
        <span className={clsx("block h-full rounded-full", pct < 0 ? "bg-[#9f3a3a]" : "bg-signal")} style={{ width: `${Math.min(100, Math.abs(pct))}%` }} />
      </span>
      <span className={clsx("text-[12px] tabular-nums", pct < 0 && LOSS)}>{pct}%</span>
    </span>
  );
}
