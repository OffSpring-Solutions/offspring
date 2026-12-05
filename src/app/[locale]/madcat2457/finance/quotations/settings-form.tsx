"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import type { QuotationSettings } from "@/lib/quotation-shared";
import { saveQuotationSettings } from "./actions";
import { QUOTATION_TEMPLATES } from "@/components/quotation/templates";

const input = "mt-1.5 block h-11 w-full rounded-xl border border-line-strong bg-canvas px-4 text-[15px] outline-none focus:border-signal";

/** Company details and standard terms used on every quotation. */
export function SettingsForm({ settings }: { settings: QuotationSettings }) {
  const router = useRouter();
  const [open, setOpen] = useState(!settings.tradeLicenseNo || !settings.signatoryName);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSaving(true);
    setNotice(null);
    const res = await saveQuotationSettings(new FormData(e.currentTarget));
    setSaving(false);
    setNotice(res.ok ? { ok: true, text: "Settings saved. New and existing quotations now use them." } : { ok: false, text: res.error });
    if (res.ok) router.refresh();
  }

  return (
    <section className="card-surface mt-10 rounded-3xl">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-4 p-6 text-left"
      >
        <span>
          <span className="block text-lg font-semibold tracking-tight">Quotation settings</span>
          <span className="mt-0.5 block text-[14px] text-fg-muted">Trade license number, signatory and standard terms printed on every quotation.</span>
        </span>
        <span className="text-xl text-fg-muted">{open ? "−" : "+"}</span>
      </button>

      {open && (
        <form onSubmit={submit} className="grid gap-5 border-t border-line p-6 sm:grid-cols-2">
          <label className="text-[13px] font-medium text-fg-muted sm:col-span-2">
            Quotation design
            <select name="template" defaultValue={settings.template} className={input}>
              {Object.entries(QUOTATION_TEMPLATES).map(([key, t]) => (
                <option key={key} value={key}>
                  {t.label} — {t.description}
                </option>
              ))}
            </select>
          </label>
          <label className="text-[13px] font-medium text-fg-muted">
            Trade license number
            <input name="tradeLicenseNo" defaultValue={settings.tradeLicenseNo} placeholder="e.g. TRAD/DNCC/012345/2026" className={input} />
          </label>
          <label className="text-[13px] font-medium text-fg-muted">
            BIN / VAT registration (optional)
            <input name="binNo" defaultValue={settings.binNo} placeholder="e.g. 001234567-0101" className={input} />
          </label>
          <label className="text-[13px] font-medium text-fg-muted">
            Signatory name
            <input name="signatoryName" defaultValue={settings.signatoryName} placeholder="Who signs the quotation" className={input} />
          </label>
          <label className="text-[13px] font-medium text-fg-muted">
            Signatory title
            <input name="signatoryTitle" defaultValue={settings.signatoryTitle} placeholder="e.g. Managing Director" className={input} />
          </label>
          <label className="text-[13px] font-medium text-fg-muted">
            Default validity (days)
            <input name="validityDays" type="number" min={1} max={365} defaultValue={settings.validityDays} className={input} />
          </label>
          <label className="text-[13px] font-medium text-fg-muted">
            Footer note
            <input name="footerNote" defaultValue={settings.footerNote} className={input} />
          </label>
          <label className="text-[13px] font-medium text-fg-muted sm:col-span-2">
            Standard terms &amp; conditions <span className="font-normal text-fg-subtle">· one per line · copied into each new quotation, where you can still edit them</span>
            <textarea
              name="terms"
              defaultValue={settings.terms}
              rows={7}
              className="mt-1.5 block w-full resize-y rounded-xl border border-line-strong bg-canvas px-4 py-3 text-[15px] leading-relaxed outline-none focus:border-signal"
            />
          </label>
          <div className="flex flex-wrap items-center gap-4 sm:col-span-2">
            <button type="submit" disabled={saving} className="h-11 rounded-full bg-ink px-6 text-[14px] font-semibold text-white disabled:opacity-50">
              {saving ? "Saving…" : "Save settings"}
            </button>
            {notice && <p className={notice.ok ? "text-[14px] text-signal" : "text-[14px] text-[#9f3a3a]"}>{notice.text}</p>}
          </div>
        </form>
      )}
    </section>
  );
}
