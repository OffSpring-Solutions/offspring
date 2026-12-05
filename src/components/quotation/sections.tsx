/**
 * Building blocks of the quotation document. Each section reads the shared
 * context and styles itself from the theme (CSS variables set by QuotationDocument):
 *   --q-primary --q-secondary --q-accent --q-ink --q-muted --q-line --q-soft --q-radius
 * Edit a block here to change it in every template; edit templates.ts to change
 * colours or the order of blocks.
 */
import type { ReactNode } from "react";
import type { QuotationTheme, SectionId } from "./templates";
import {
  amountInWords,
  formatDate,
  formatMoney,
  lineTotal,
  type Quotation,
  type QuotationSettings,
} from "@/lib/quotation-shared";

export type DocCompany = {
  name: string;
  tagline: string;
  address: string;
  phone: string;
  email: string;
  website: string;
  logo: string;
};

export type DocContext = {
  q: Omit<Quotation, "id" | "createdAt"> & { id?: string };
  settings: QuotationSettings;
  company: DocCompany;
  totals: { subtotal: number; discount: number; taxable: number; vat: number; ait: number; total: number };
  theme: QuotationTheme;
};

const money = (ctx: DocContext, n: number) => formatMoney(n, ctx.q.currency);
const v = (name: string) => `var(--q-${name})`;

function Label({ children }: { children: ReactNode }) {
  return (
    <p style={{ color: v("primary"), fontSize: 10.5, fontWeight: 700, letterSpacing: "0.12em", textTransform: "uppercase" }}>{children}</p>
  );
}

/* ── header ─────────────────────────────────────────────────────────── */

function Logo({ ctx, size = 46, onDark = false }: { ctx: DocContext; size?: number; onDark?: boolean }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
      <span
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#fff",
          borderRadius: 12,
          padding: onDark ? 7 : 0,
          boxShadow: onDark ? "0 4px 12px rgb(0 0 0 / 0.15)" : "none",
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={ctx.company.logo} alt="" width={size} height={size} />
      </span>
      <span style={{ lineHeight: 1.05 }}>
        <span style={{ display: "block", fontSize: 19, fontWeight: 700, letterSpacing: "0.14em" }}>OFFSPRING</span>
        <span style={{ display: "block", marginTop: 3, fontSize: 9.5, letterSpacing: "0.5em", opacity: 0.75 }}>SOLUTIONS</span>
      </span>
    </div>
  );
}

/** Labelled contact lines: label · value, one line each, columns aligned. */
function Contacts({ ctx, align = "right" }: { ctx: DocContext; align?: "left" | "right" }) {
  const c = ctx.company;
  const rows: [string, string][] = [
    ["Phone", c.phone],
    ["Email", c.email],
    ["Web", c.website],
    ["Address", c.address],
  ];
  return (
    <table style={{ fontSize: 10.5, lineHeight: 1.5, borderCollapse: "collapse", marginLeft: align === "right" ? "auto" : 0 }}>
      <tbody>
        {rows.map(([label, value]) => (
          <tr key={label}>
            <td style={{ width: 58, padding: "2px 12px 2px 0", verticalAlign: "top", fontWeight: 600, opacity: 0.7, whiteSpace: "nowrap" }}>{label}</td>
            <td style={{ padding: "2px 0", verticalAlign: "top", whiteSpace: "nowrap" }}>{value}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Header({ ctx }: { ctx: DocContext }) {
  const t = ctx.theme;
  if (t.header === "band") {
    return (
      <div
        style={{
          margin: "-14mm -14mm 0",
          padding: "11mm 14mm",
          color: "#fff",
          background: `linear-gradient(115deg, ${t.primary} 0%, ${t.primary} 45%, ${t.secondary} 100%)`,
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 24,
        }}
      >
        <Logo ctx={ctx} onDark />
        <div style={{ opacity: 0.92 }}>
          <Contacts ctx={ctx} />
        </div>
      </div>
    );
  }
  if (t.header === "split") {
    return (
      <div style={{ margin: "-14mm -14mm 0", display: "flex", minHeight: 140 }}>
        <div style={{ width: "38%", background: t.primary, color: "#fff", padding: "11mm 10mm", display: "flex", flexDirection: "column", justifyContent: "space-between", gap: 16 }}>
          <Logo ctx={ctx} onDark />
          <div style={{ fontSize: 10.5, opacity: 0.85 }}>{ctx.company.tagline}</div>
        </div>
        <div style={{ flex: 1, padding: "11mm 14mm 8mm 10mm", display: "flex", flexDirection: "column", justifyContent: "space-between", gap: 14, color: v("ink") }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
            <h1 style={{ fontSize: 30, fontWeight: 700, letterSpacing: "0.06em", color: t.primary }}>QUOTATION</h1>
            <span style={{ background: t.accent, color: "#0a0d14", fontSize: 10, fontWeight: 700, padding: "4px 10px", borderRadius: 999 }}>
              {ctx.q.number || "DRAFT"}
            </span>
          </div>
          <div style={{ color: v("muted") }}>
            <Contacts ctx={ctx} align="left" />
          </div>
        </div>
      </div>
    );
  }
  // rule
  return (
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 24, paddingBottom: 14, borderBottom: `3px solid ${t.primary}`, color: v("ink") }}>
      <Logo ctx={ctx} />
      <div style={{ color: v("muted") }}>
        <Contacts ctx={ctx} />
      </div>
    </div>
  );
}

/* ── title + parties ────────────────────────────────────────────────── */

function Title({ ctx }: { ctx: DocContext }) {
  return (
    <div style={{ marginTop: 26, display: "flex", justifyContent: "space-between", alignItems: "flex-end", gap: 16 }}>
      <h1 style={{ fontSize: 30, fontWeight: 700, letterSpacing: "0.06em", color: v("primary") }}>QUOTATION</h1>
      <span style={{ fontFamily: "ui-monospace, monospace", fontSize: 13, fontWeight: 600, color: v("muted") }}>{ctx.q.number || "Draft — number on save"}</span>
    </div>
  );
}

function Parties({ ctx }: { ctx: DocContext }) {
  const q = ctx.q;
  const rows: [string, string][] = [
    ["Quotation no.", q.number || "—"],
    ["Date", formatDate(q.issueDate)],
    ["Currency", q.currency === "BDT" ? "BDT (Taka)" : "USD (US Dollar)"],
  ];
  return (
    <div style={{ marginTop: 22, display: "grid", gridTemplateColumns: "1.25fr 1fr", gap: 18 }}>
      <div style={{ background: v("soft"), borderRadius: v("radius"), padding: "14px 16px" }}>
        <Label>Quotation for</Label>
        <div style={{ marginTop: 8, fontSize: 14, fontWeight: 700, color: v("ink") }}>{q.clientCompany || q.clientContact || "Client name"}</div>
        <div style={{ marginTop: 4, fontSize: 11.5, lineHeight: 1.6, color: v("muted"), whiteSpace: "pre-line" }}>
          {q.clientCompany && q.clientContact && <div>Attn: {q.clientContact}</div>}
          {q.clientAddress && <div>{q.clientAddress}</div>}
          {(q.clientPhone || q.clientEmail) && <div>{[q.clientPhone, q.clientEmail].filter(Boolean).join(" · ")}</div>}
        </div>
      </div>
      <div style={{ padding: "4px 0" }}>
        <Label>Details</Label>
        <table style={{ marginTop: 8, width: "100%", fontSize: 11.5, borderCollapse: "collapse" }}>
          <tbody>
            {rows.map(([k, val]) => (
              <tr key={k}>
                <td style={{ padding: "3px 0", color: v("muted") }}>{k}</td>
                <td style={{ padding: "3px 0", textAlign: "right", fontWeight: 600, color: v("ink") }}>{val}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function Subject({ ctx }: { ctx: DocContext }) {
  if (!ctx.q.subject) return null;
  return (
    <p style={{ marginTop: 18, fontSize: 12.5, color: v("ink") }}>
      <span style={{ fontWeight: 700, color: v("primary") }}>Subject: </span>
      {ctx.q.subject}
    </p>
  );
}

/* ── items + totals ─────────────────────────────────────────────────── */

function Items({ ctx }: { ctx: DocContext }) {
  const filled = ctx.theme.table === "filled";
  const th = {
    padding: "9px 10px",
    fontSize: 10.5,
    fontWeight: 700,
    letterSpacing: "0.06em",
    textTransform: "uppercase" as const,
    color: filled ? "#fff" : v("primary"),
    background: filled ? v("primary") : "transparent",
    borderBottom: filled ? "none" : `2px solid ${ctx.theme.primary}`,
  };
  const td = { padding: "9px 10px", fontSize: 11.5, verticalAlign: "top" as const, color: v("ink"), borderBottom: `1px solid ${ctx.theme.line}` };
  return (
    <table style={{ marginTop: 18, width: "100%", borderCollapse: "collapse", borderRadius: v("radius"), overflow: "hidden" }}>
      <thead>
        <tr>
          <th style={{ ...th, width: 34, textAlign: "left" }}>#</th>
          <th style={{ ...th, textAlign: "left" }}>Description</th>
          <th style={{ ...th, width: 54, textAlign: "right" }}>Qty</th>
          <th style={{ ...th, width: 52, textAlign: "left" }}>Unit</th>
          <th style={{ ...th, width: 96, textAlign: "right" }}>Rate</th>
          <th style={{ ...th, width: 108, textAlign: "right" }}>Amount</th>
        </tr>
      </thead>
      <tbody>
        {ctx.q.items.map((it, i) => (
          <tr key={i} style={{ background: filled && i % 2 ? v("soft") : "transparent", breakInside: "avoid" }}>
            <td style={{ ...td, color: v("muted") }}>{String(i + 1).padStart(2, "0")}</td>
            <td style={td}>
              <div style={{ fontWeight: 600 }}>{it.description || "—"}</div>
              {it.details && <div style={{ marginTop: 2, fontSize: 10.5, color: v("muted"), whiteSpace: "pre-line" }}>{it.details}</div>}
            </td>
            <td style={{ ...td, textAlign: "right" }}>{it.qty}</td>
            <td style={td}>{it.unit}</td>
            <td style={{ ...td, textAlign: "right", whiteSpace: "nowrap" }}>{money(ctx, it.rate)}</td>
            <td style={{ ...td, textAlign: "right", fontWeight: 600, whiteSpace: "nowrap" }}>{money(ctx, lineTotal(it))}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Totals({ ctx }: { ctx: DocContext }) {
  const t = ctx.totals;
  const q = ctx.q;
  const rows: [string, number, string?][] = [["Subtotal", t.subtotal]];
  if (t.discount) rows.push(["Discount", -t.discount, "#9f3a3a"]);
  if (q.vatPercent) rows.push([`VAT (${q.vatPercent}%)`, t.vat]);
  if (q.aitPercent) rows.push([`AIT (${q.aitPercent}%)`, t.ait]);
  return (
    <div style={{ marginTop: 14, display: "flex", justifyContent: "flex-end", breakInside: "avoid" }}>
      <div style={{ width: "48%" }}>
        {rows.map(([k, n, color]) => (
          <div key={k} style={{ display: "flex", justifyContent: "space-between", padding: "5px 10px", fontSize: 11.5, color: v("muted") }}>
            <span>{k}</span>
            <span style={{ fontWeight: 600, color: color ?? v("ink") }}>
              {n < 0 ? "− " : ""}
              {money(ctx, Math.abs(n))}
            </span>
          </div>
        ))}
        <div
          style={{
            marginTop: 6,
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            padding: "10px 10px",
            // Plain total: no fill, a strong rule above and below in the brand colour
            color: v("primary"),
            borderTop: `2px solid ${ctx.theme.primary}`,
            borderBottom: `2px solid ${ctx.theme.primary}`,
          }}
        >
          <span style={{ fontSize: 12, fontWeight: 700, letterSpacing: "0.06em", textTransform: "uppercase" }}>Total</span>
          <span style={{ fontSize: 16, fontWeight: 700 }}>{money(ctx, t.total)}</span>
        </div>
      </div>
    </div>
  );
}

function Words({ ctx }: { ctx: DocContext }) {
  return (
    <p style={{ marginTop: 12, fontSize: 11.5, color: v("ink") }}>
      <span style={{ fontWeight: 700, color: v("primary") }}>In words: </span>
      {amountInWords(ctx.totals.total, ctx.q.currency)}
    </p>
  );
}

/* ── notes, terms, signature, footer ────────────────────────────────── */

function Notes({ ctx }: { ctx: DocContext }) {
  if (!ctx.q.notes) return null;
  return (
    <div style={{ marginTop: 18, breakInside: "avoid" }}>
      <Label>Notes</Label>
      <p style={{ marginTop: 6, fontSize: 11.5, lineHeight: 1.6, color: v("ink"), whiteSpace: "pre-line" }}>{ctx.q.notes}</p>
    </div>
  );
}

function Terms({ ctx }: { ctx: DocContext }) {
  const lines = ctx.q.terms.split("\n").map((l) => l.trim()).filter(Boolean);
  if (!lines.length) return null;
  return (
    <div style={{ marginTop: 20, breakInside: "avoid" }}>
      <Label>Terms &amp; conditions</Label>
      <ol style={{ marginTop: 8, paddingLeft: 18, fontSize: 11, lineHeight: 1.65, color: v("muted"), listStyle: "decimal" }}>
        {lines.map((l, i) => (
          <li key={i}>{l}</li>
        ))}
      </ol>
    </div>
  );
}

function Signature({ ctx }: { ctx: DocContext }) {
  const s = ctx.settings;
  return (
    <div style={{ marginTop: 34, display: "flex", justifyContent: "space-between", alignItems: "flex-end", gap: 24, breakInside: "avoid" }}>
      <div style={{ fontSize: 11, color: v("muted"), maxWidth: "50%" }}>
        For any questions about this quotation, email us at {ctx.company.email.split(" · ")[0]}.
      </div>
      <div style={{ width: 200, textAlign: "center" }}>
        <div style={{ height: 42 }} />
        <div style={{ borderTop: `1px solid ${ctx.theme.ink}`, paddingTop: 6, fontSize: 11.5, fontWeight: 700, color: v("ink") }}>
          {s.signatoryName || "Authorised signatory"}
        </div>
        <div style={{ fontSize: 10.5, color: v("muted") }}>
          {s.signatoryTitle ? `${s.signatoryTitle}, ` : ""}
          {ctx.company.name}
        </div>
      </div>
    </div>
  );
}

function Footer({ ctx }: { ctx: DocContext }) {
  const s = ctx.settings;
  const bits = [
    s.tradeLicenseNo && `Trade License: ${s.tradeLicenseNo}`,
    s.binNo && `BIN: ${s.binNo}`,
    ctx.company.website,
  ].filter(Boolean);
  return (
    <div style={{ marginTop: "auto", paddingTop: 22 }}>
      {s.footerNote && <p style={{ textAlign: "center", fontSize: 11.5, fontWeight: 600, color: v("primary") }}>{s.footerNote}</p>}
      <div
        style={{
          marginTop: 10,
          paddingTop: 10,
          borderTop: `1px solid ${ctx.theme.line}`,
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "center",
          gap: "4px 14px",
          fontSize: 10,
          color: v("muted"),
        }}
      >
        {bits.map((b) => (
          <span key={b as string}>{b}</span>
        ))}
      </div>
      <div style={{ margin: "10px -14mm -14mm", height: 6, background: `linear-gradient(90deg, ${ctx.theme.primary}, ${ctx.theme.secondary}, ${ctx.theme.accent})` }} />
    </div>
  );
}

/** Section id → block. Add a new block here and list its id in templates.ts. */
export const SECTIONS: Record<SectionId, (props: { ctx: DocContext }) => ReactNode> = {
  header: Header,
  title: Title,
  parties: Parties,
  subject: Subject,
  items: Items,
  totals: Totals,
  words: Words,
  notes: Notes,
  terms: Terms,
  signature: Signature,
  footer: Footer,
};
