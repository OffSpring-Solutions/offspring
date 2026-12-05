"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import clsx from "clsx";
import {
  QUOTATION_STATUSES,
  formatDate,
  formatMoney,
  quotationTotals,
  type Quotation,
  type QuotationStatus,
} from "@/lib/quotation-shared";
import { deleteQuotation, duplicateQuotation, setQuotationStatus } from "./actions";

export const STATUS_STYLE: Record<QuotationStatus, string> = {
  draft: "bg-surface text-fg-muted ring-1 ring-line",
  sent: "bg-[#e8f1fb] text-[#1d5f9e]",
  accepted: "bg-signal-soft text-signal",
  rejected: "bg-[#fbecec] text-[#9f3a3a]",
};

export function QuotationList({ quotations, base }: { quotations: Quotation[]; base: string }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return quotations;
    return quotations.filter((x) =>
      [x.number, x.clientCompany, x.clientContact, x.subject].some((v) => v.toLowerCase().includes(q)),
    );
  }, [quotations, query]);

  async function run(id: string, task: () => Promise<{ ok: boolean; error?: string; id?: string }>, then?: (id?: string) => void) {
    setBusy(id);
    setError("");
    const res = await task();
    setBusy(null);
    if (!res.ok) return setError(res.error ?? "Something went wrong.");
    then?.(res.id);
    router.refresh();
  }

  return (
    <section className="mt-8">
      <input
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Search by number, client or subject"
        className="h-11 w-full max-w-md rounded-xl border border-line-strong bg-canvas px-4 text-[15px] outline-none focus:border-signal"
      />
      {error && <p role="alert" className="mt-4 rounded-xl bg-[#fbecec] px-4 py-3 text-[14px] text-[#9f3a3a]">{error}</p>}

      {quotations.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-dashed border-line-strong p-10 text-center text-fg-muted">
          No quotations yet. Click <span className="font-semibold text-fg">New quotation</span> to create the first one.
        </div>
      ) : (
        <div className="mt-6 overflow-x-auto rounded-2xl border border-line bg-canvas">
          <table className="w-full min-w-[760px] text-left text-[14px]">
            <thead className="bg-surface text-[12px] uppercase tracking-wide text-fg-subtle">
              <tr>
                <th className="px-4 py-3 font-medium">Number</th>
                <th className="px-4 py-3 font-medium">Client</th>
                <th className="px-4 py-3 font-medium">Date</th>
                <th className="px-4 py-3 text-right font-medium">Total</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {shown.map((q) => (
                <tr key={q.id} className={clsx(busy === q.id && "opacity-50")}>
                  <td className="whitespace-nowrap px-4 py-3 font-mono text-[13px] font-semibold">
                    <Link href={`${base}/${q.id}`} className="hover:text-signal">
                      {q.number}
                    </Link>
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-medium">{q.clientCompany || q.clientContact}</div>
                    {q.subject && <div className="text-[13px] text-fg-muted">{q.subject}</div>}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-fg-muted">{formatDate(q.issueDate)}</td>
                  <td className="whitespace-nowrap px-4 py-3 text-right font-semibold tabular-nums">
                    {formatMoney(quotationTotals(q).total, q.currency)}
                  </td>
                  <td className="px-4 py-3">
                    <select
                      value={q.status}
                      disabled={!!busy}
                      onChange={(e) => run(q.id, () => setQuotationStatus(q.id, e.target.value))}
                      aria-label={`Status of ${q.number}`}
                      className={clsx("h-8 rounded-full border-0 px-3 text-[12px] font-semibold capitalize outline-none", STATUS_STYLE[q.status])}
                    >
                      {QUOTATION_STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-right">
                    <div className="inline-flex gap-1.5">
                      <Link href={`${base}/${q.id}`} className="rounded-full border border-line-strong px-3 py-1.5 text-[13px] font-medium hover:bg-fg/5">
                        Edit
                      </Link>
                      <a
                        href={`${base}/${q.id}/print`}
                        target="_blank"
                        rel="noopener"
                        className="rounded-full border border-line-strong px-3 py-1.5 text-[13px] font-medium hover:bg-fg/5"
                      >
                        PDF
                      </a>
                      <button
                        type="button"
                        disabled={!!busy}
                        onClick={() => run(q.id, () => duplicateQuotation(q.id), (newId) => newId && router.push(`${base}/${newId}`))}
                        className="rounded-full border border-line-strong px-3 py-1.5 text-[13px] font-medium hover:bg-fg/5"
                      >
                        Duplicate
                      </button>
                      <button
                        type="button"
                        disabled={!!busy}
                        onClick={() => {
                          if (window.confirm(`Delete quotation ${q.number}? This can't be undone.`)) run(q.id, () => deleteQuotation(q.id));
                        }}
                        className="rounded-full border border-[#f0d2d2] px-3 py-1.5 text-[13px] font-medium text-[#9f3a3a] hover:bg-[#fbecec]"
                      >
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {shown.length === 0 && <p className="p-6 text-center text-[14px] text-fg-muted">No quotations match “{query}”.</p>}
        </div>
      )}
    </section>
  );
}
