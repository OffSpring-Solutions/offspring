"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import clsx from "clsx";
import { QuotationDocument } from "@/components/quotation/QuotationDocument";
import {
  QUOTATION_STATUSES,
  QUOTATION_UNITS,
  addDays,
  formatMoney,
  lineTotal,
  quotationTotals,
  type Quotation,
  type QuotationItem,
  type QuotationSettings,
} from "@/lib/quotation-shared";
import { saveQuotation } from "./actions";

type Draft = Omit<Quotation, "id" | "createdAt"> & { id?: string };
type Row = QuotationItem & { key: number };

const input = "mt-1.5 block h-10 w-full rounded-lg border border-line-strong bg-canvas px-3 text-[14px] text-fg outline-none focus:border-signal";
const label = "text-[12px] font-medium text-fg-muted";


/** Form on the left, live A4 preview (in the chosen design) on the right. */
export function QuotationEditor({ initial, settings, base }: { initial: Draft; settings: QuotationSettings; base: string }) {
  const router = useRouter();
  const [q, setQ] = useState<Draft>(initial);
  const [rows, setRows] = useState<Row[]>(() => initial.items.map((it, i) => ({ ...it, key: i })));
  const [nextKey, setNextKey] = useState(initial.items.length);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [showPreview, setShowPreview] = useState(false);

  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => setQ((d) => ({ ...d, [key]: value }));
  const items: QuotationItem[] = rows.map(({ key: _k, ...it }) => {
    void _k;
    return it;
  });
  const draft = { ...q, items };
  const totals = quotationTotals(draft);

  function setRow(key: number, patch: Partial<QuotationItem>) {
    setRows((list) => list.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  }
  function addRow() {
    setRows((list) => [...list, { key: nextKey, description: "", details: "", qty: 1, unit: "pcs", rate: 0 }]);
    setNextKey((k) => k + 1);
  }
  function move(key: number, by: -1 | 1) {
    setRows((list) => {
      const i = list.findIndex((r) => r.key === key);
      const j = i + by;
      if (i < 0 || j < 0 || j >= list.length) return list;
      const copy = [...list];
      [copy[i], copy[j]] = [copy[j], copy[i]];
      return copy;
    });
  }

  async function save(openPdf = false) {
    setSaving(true);
    setNotice(null);
    const res = await saveQuotation({ ...draft, id: q.id });
    setSaving(false);
    if (!res.ok) return setNotice({ ok: false, text: res.error });
    setQ((d) => ({ ...d, id: res.id, number: res.number }));
    setNotice({ ok: true, text: `Saved as ${res.number}.` });
    if (openPdf) window.open(`${base}/${res.id}/print`, "_blank", "noopener");
    if (!q.id) router.replace(`${base}/${res.id}`);
    else router.refresh();
  }

  return (
    <div className="mt-6 grid items-start gap-8 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      {/* ── Form ── */}
      <div className="grid gap-6">
        <section className="card-surface rounded-2xl p-5">
          <h3 className="text-[15px] font-semibold">Client</h3>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <label className={label}>
              Company / organisation
              <input value={q.clientCompany} onChange={(e) => set("clientCompany", e.target.value)} className={input} />
            </label>
            <label className={label}>
              Contact person
              <input value={q.clientContact} onChange={(e) => set("clientContact", e.target.value)} className={input} />
            </label>
            <label className={label}>
              Phone
              <input value={q.clientPhone} onChange={(e) => set("clientPhone", e.target.value)} className={input} />
            </label>
            <label className={label}>
              Email
              <input type="email" value={q.clientEmail} onChange={(e) => set("clientEmail", e.target.value)} className={input} />
            </label>
            <label className={clsx(label, "sm:col-span-2")}>
              Address
              <input value={q.clientAddress} onChange={(e) => set("clientAddress", e.target.value)} className={input} />
            </label>
          </div>
        </section>

        <section className="card-surface rounded-2xl p-5">
          <h3 className="text-[15px] font-semibold">Quotation</h3>
          <div className="mt-3 grid gap-3 sm:grid-cols-3">
            <label className={clsx(label, "sm:col-span-3")}>
              Subject
              <input value={q.subject} onChange={(e) => set("subject", e.target.value)} placeholder="e.g. Supply and installation of a 100 kVA generator" className={input} />
            </label>
            <label className={label}>
              Date
              <input
                type="date"
                value={q.issueDate}
                // valid-until is no longer printed; keep it in step so saving never fails
                onChange={(e) => setQ((d) => ({ ...d, issueDate: e.target.value, validUntil: e.target.value ? addDays(e.target.value, settings.validityDays) : d.validUntil }))}
                className={input}
              />
            </label>
            <label className={label}>
              Currency
              <select value={q.currency} onChange={(e) => set("currency", e.target.value as Draft["currency"])} className={input}>
                <option value="BDT">BDT (৳)</option>
                <option value="USD">USD ($)</option>
              </select>
            </label>
            <label className={label}>
              Status
              <select value={q.status} onChange={(e) => set("status", e.target.value as Draft["status"])} className={clsx(input, "capitalize")}>
                {QUOTATION_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </section>

        <section className="card-surface rounded-2xl p-5">
          <h3 className="text-[15px] font-semibold">Items</h3>
          <ul className="mt-3 grid gap-3">
            {rows.map((r, i) => (
              <li key={r.key} className="rounded-xl bg-surface p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[12px] text-fg-subtle">{String(i + 1).padStart(2, "0")}</span>
                  <div className="flex gap-1">
                    <button type="button" onClick={() => move(r.key, -1)} disabled={i === 0} aria-label="Move up" className="h-7 w-7 rounded-md text-fg-muted hover:bg-fg/5 disabled:opacity-30">↑</button>
                    <button type="button" onClick={() => move(r.key, 1)} disabled={i === rows.length - 1} aria-label="Move down" className="h-7 w-7 rounded-md text-fg-muted hover:bg-fg/5 disabled:opacity-30">↓</button>
                    <button
                      type="button"
                      onClick={() => setRows((list) => (list.length > 1 ? list.filter((x) => x.key !== r.key) : list))}
                      disabled={rows.length === 1}
                      aria-label="Remove item"
                      className="h-7 w-7 rounded-md text-[#9f3a3a] hover:bg-[#fbecec] disabled:opacity-30"
                    >
                      ×
                    </button>
                  </div>
                </div>
                <input value={r.description} onChange={(e) => setRow(r.key, { description: e.target.value })} placeholder="Item / service name" className={clsx(input, "mt-2 font-medium")} />
                <textarea
                  value={r.details}
                  onChange={(e) => setRow(r.key, { details: e.target.value })}
                  placeholder="Details: brand, model, specification (optional)"
                  rows={2}
                  className="mt-2 block w-full resize-y rounded-lg border border-line-strong bg-canvas px-3 py-2 text-[13px] outline-none focus:border-signal"
                />
                <div className="mt-2 grid grid-cols-[1fr_1fr_1.4fr_1.4fr] gap-2">
                  <label className={label}>
                    Qty
                    <input type="number" min={0} step="any" value={r.qty} onChange={(e) => setRow(r.key, { qty: Number(e.target.value) })} className={input} />
                  </label>
                  <label className={label}>
                    Unit
                    <input list="quotation-units" value={r.unit} onChange={(e) => setRow(r.key, { unit: e.target.value })} className={input} />
                  </label>
                  <label className={label}>
                    Rate
                    <input type="number" min={0} step="any" value={r.rate} onChange={(e) => setRow(r.key, { rate: Number(e.target.value) })} className={input} />
                  </label>
                  <div className={label}>
                    Amount
                    <div className="mt-1.5 flex h-10 items-center justify-end rounded-lg bg-canvas px-3 text-[14px] font-semibold text-fg ring-1 ring-line">
                      {formatMoney(lineTotal(r), q.currency)}
                    </div>
                  </div>
                </div>
              </li>
            ))}
          </ul>
          <datalist id="quotation-units">
            {QUOTATION_UNITS.map((u) => (
              <option key={u} value={u} />
            ))}
          </datalist>
          <button type="button" onClick={addRow} className="mt-3 h-10 rounded-lg border border-dashed border-line-strong px-4 text-[13px] font-semibold text-fg-muted hover:border-signal hover:text-signal">
            + Add item
          </button>

          <div className="mt-5 grid gap-3 border-t border-line pt-4 sm:grid-cols-3">
            <label className={label}>
              Discount (amount)
              <input type="number" min={0} step="any" value={q.discount} onChange={(e) => set("discount", Number(e.target.value))} className={input} />
            </label>
            <label className={label}>
              VAT %
              <input type="number" min={0} max={100} step="any" value={q.vatPercent} onChange={(e) => set("vatPercent", Number(e.target.value))} className={input} />
            </label>
            <label className={label}>
              AIT %
              <input type="number" min={0} max={100} step="any" value={q.aitPercent} onChange={(e) => set("aitPercent", Number(e.target.value))} className={input} />
            </label>
          </div>
          <dl className="mt-4 grid gap-1 text-[14px]">
            {[
              ["Subtotal", totals.subtotal],
              ...(totals.discount ? [["Discount", -totals.discount] as [string, number]] : []),
              ...(totals.vat ? [[`VAT ${q.vatPercent}%`, totals.vat] as [string, number]] : []),
              ...(totals.ait ? [[`AIT ${q.aitPercent}%`, totals.ait] as [string, number]] : []),
            ].map(([k, n]) => (
              <div key={k as string} className="flex justify-between text-fg-muted">
                <dt>{k}</dt>
                <dd className="tabular-nums">{formatMoney(n as number, q.currency)}</dd>
              </div>
            ))}
            <div className="mt-1 flex justify-between border-t border-line pt-2 text-[16px] font-semibold">
              <dt>Total</dt>
              <dd className="tabular-nums">{formatMoney(totals.total, q.currency)}</dd>
            </div>
          </dl>
        </section>

        <section className="card-surface rounded-2xl p-5">
          <h3 className="text-[15px] font-semibold">Terms &amp; notes</h3>
          <label className={clsx(label, "mt-3 block")}>
            Terms &amp; conditions <span className="font-normal text-fg-subtle">· one per line · starts from your standard terms</span>
            <textarea
              value={q.terms}
              onChange={(e) => set("terms", e.target.value)}
              rows={6}
              className="mt-1.5 block w-full resize-y rounded-lg border border-line-strong bg-canvas px-3 py-2 text-[13px] leading-relaxed outline-none focus:border-signal"
            />
          </label>
          <button type="button" onClick={() => set("terms", settings.terms)} className="mt-2 text-[12px] font-semibold text-signal hover:text-fg">
            Reset to standard terms
          </button>
          <label className={clsx(label, "mt-4 block")}>
            Notes for this quotation (optional)
            <textarea
              value={q.notes}
              onChange={(e) => set("notes", e.target.value)}
              rows={3}
              className="mt-1.5 block w-full resize-y rounded-lg border border-line-strong bg-canvas px-3 py-2 text-[13px] leading-relaxed outline-none focus:border-signal"
            />
          </label>
        </section>

        {/* Actions */}
        <div className="sticky bottom-4 z-10 flex flex-wrap items-center gap-3 rounded-2xl bg-canvas/95 p-3 shadow-[0_10px_30px_-12px_rgb(2_40_58/0.35)] ring-1 ring-line backdrop-blur">
          <button type="button" onClick={() => save(false)} disabled={saving} className="h-11 rounded-full bg-ink px-6 text-[14px] font-semibold text-white disabled:opacity-50">
            {saving ? "Saving…" : q.id ? "Save changes" : "Save quotation"}
          </button>
          <button type="button" onClick={() => save(true)} disabled={saving} className="h-11 rounded-full bg-accent px-6 text-[14px] font-semibold text-ink hover:bg-accent-strong disabled:opacity-50">
            Save &amp; download PDF
          </button>
          <button type="button" onClick={() => setShowPreview((v) => !v)} className="h-11 rounded-full border border-line-strong px-5 text-[14px] font-medium xl:hidden">
            {showPreview ? "Hide preview" : "Preview"}
          </button>
          {notice && <p className={notice.ok ? "text-[14px] text-signal" : "text-[14px] text-[#9f3a3a]"}>{notice.text}</p>}
        </div>
      </div>

      {/* ── Live preview ── */}
      <div className={clsx("xl:sticky xl:top-6", showPreview ? "block" : "hidden xl:block")}>
        <p className="mb-2 text-[12px] font-medium uppercase tracking-[0.14em] text-fg-subtle">Live preview</p>
        <PreviewFrame>
          <QuotationDocument quotation={draft} settings={settings} />
        </PreviewFrame>
      </div>
    </div>
  );
}

/** Shows the A4 page scaled to the column width, growing with the document's real height. */
function PreviewFrame({ children }: { children: ReactNode }) {
  const outer = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.6);
  const [height, setHeight] = useState(0);

  useEffect(() => {
    const o = outer.current;
    const i = inner.current;
    if (!o || !i) return;
    const update = () => {
      const s = Math.min(1, o.clientWidth / i.offsetWidth);
      setScale(s);
      setHeight(i.offsetHeight * s);
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(o);
    ro.observe(i);
    return () => ro.disconnect();
  }, []);

  return (
    <div ref={outer} className="overflow-hidden rounded-xl bg-surface ring-1 ring-line" style={{ height: height || undefined }}>
      <div ref={inner} className="w-fit origin-top-left shadow-lg" style={{ transform: `scale(${scale})` }}>
        {children}
      </div>
    </div>
  );
}
