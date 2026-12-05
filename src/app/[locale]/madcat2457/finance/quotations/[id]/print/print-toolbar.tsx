"use client";

import Link from "next/link";

export function PrintToolbar({ backHref }: { backHref: string }) {
  return (
    <div className="no-print mx-auto mb-6 flex w-[210mm] max-w-[calc(100vw-2rem)] flex-wrap items-center justify-between gap-3">
      <Link href={backHref} className="text-[14px] font-medium text-fg-muted hover:text-fg">
        ← Back to editor
      </Link>
      <div className="flex items-center gap-3">
        <span className="hidden text-[13px] text-fg-muted sm:inline">In the print window choose “Save as PDF”.</span>
        <button
          type="button"
          onClick={() => window.print()}
          className="h-11 rounded-full bg-accent px-6 text-[14px] font-semibold text-ink hover:bg-accent-strong"
        >
          Download PDF
        </button>
      </div>
    </div>
  );
}
