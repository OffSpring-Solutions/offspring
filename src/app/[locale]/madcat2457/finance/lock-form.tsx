import { unlockFinance } from "./actions";

/** Shown after the admin sign-in, before any finance figures. */
export function FinanceLock({ locale, failed }: { locale: string; failed: boolean }) {
  return (
    <form action={unlockFinance} className="card-surface mt-8 w-full max-w-md rounded-3xl p-8">
      <h2 className="text-2xl font-semibold tracking-tight">Finance password</h2>
      <p className="mt-2 text-[15px] leading-relaxed text-fg-muted">This ledger has its own password, separate from the admin sign-in.</p>
      <input type="hidden" name="locale" value={locale} />
      <label className="mt-6 block">
        <span className="mb-2 block text-[13px] font-medium text-fg-muted">Password</span>
        <input
          name="password"
          type="password"
          autoComplete="current-password"
          required
          className="h-12 w-full rounded-xl border border-line-strong bg-canvas px-4 text-[15px] outline-none focus:border-signal"
        />
      </label>
      {failed && <p className="mt-4 text-[14px] text-[#9f3a3a]">That password is not right.</p>}
      <button type="submit" className="mt-6 inline-flex h-12 w-full items-center justify-center rounded-full bg-accent px-6 text-[15px] font-semibold text-ink">
        Unlock finance
      </button>
    </form>
  );
}
