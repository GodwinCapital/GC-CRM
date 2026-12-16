import Link from "next/link";
import { clsx } from "clsx";
import { RANGE_OPTIONS, type RangeKey } from "@/lib/market-intel";

export function RangeToggle({ basePath, range, extra, extraQuery }: { basePath: string; range: RangeKey; extra?: Record<string, string>; extraQuery?: string }) {
  return (
    <div className="inline-flex rounded-lg border border-slate-300 bg-white p-0.5 dark:border-slate-700 dark:bg-slate-900">
      {RANGE_OPTIONS.map((r) => {
        const q = new URLSearchParams({ ...(extra ?? {}), range: r.key });
        return (
          <Link
            key={r.key}
            href={`${basePath}?${q}${extraQuery ? `&${extraQuery}` : ""}`}
            scroll={false}
            className={clsx(
              "rounded-md px-2.5 py-1 text-xs font-medium transition",
              r.key === range
                ? "bg-emerald-500 text-slate-950"
                : "text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
            )}
          >
            {r.label}
          </Link>
        );
      })}
    </div>
  );
}

export const fmtX = (v: number | null | undefined, d = 1) => (v == null || !Number.isFinite(v) ? "—" : `${v.toFixed(d)}x`);
export const fmtPct = (v: number | null | undefined, d = 0) => (v == null || !Number.isFinite(v) ? "—" : `${(v * 100).toFixed(d)}%`);
export const fmtM = (v: number | null | undefined) =>
  v == null || !Number.isFinite(v) ? "—" : `$${v.toLocaleString("en-US", { maximumFractionDigits: 1 })}M`;
export const fmtBps = (v: number | null | undefined) => (v == null || !Number.isFinite(v) ? "—" : `${Math.round(v)} bps`);
export const fmtNum = (v: number | null | undefined, d = 2) =>
  v == null || !Number.isFinite(v) ? "—" : v.toLocaleString("en-US", { maximumFractionDigits: d });

/** Change vs the prior equal-length window. Shows "n/a" when either side is missing. */
export function Delta({
  current,
  prior,
  kind = "x",
}: {
  current: number | null | undefined;
  prior: number | null | undefined;
  kind?: "x" | "pct" | "bps" | "m";
}) {
  if (current == null || prior == null) return <span className="text-slate-400">vs prior: n/a</span>;
  const diff = current - prior;
  const txt =
    kind === "x"
      ? `${diff >= 0 ? "+" : ""}${diff.toFixed(1)}x`
      : kind === "pct"
        ? `${diff >= 0 ? "+" : ""}${(diff * 100).toFixed(1)} pts`
        : kind === "bps"
          ? `${diff >= 0 ? "+" : ""}${Math.round(diff)} bps`
          : `${diff >= 0 ? "+" : ""}$${diff.toFixed(1)}M`;
  return (
    <span className={clsx(diff > 0 ? "text-emerald-600 dark:text-emerald-400" : diff < 0 ? "text-red-600 dark:text-red-400" : "text-slate-500")}>
      {txt} vs prior period
    </span>
  );
}

export function MetricTile({ label, value, sub }: { label: string; value: React.ReactNode; sub?: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900/60">
      <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500">{label}</p>
      <p className="mt-1 text-xl font-semibold tabular-nums text-slate-900 dark:text-white">{value}</p>
      {sub && <p className="mt-0.5 text-xs">{sub}</p>}
    </div>
  );
}

export function SectionTitle({ children, note }: { children: React.ReactNode; note?: React.ReactNode }) {
  return (
    <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
      <h2 className="text-sm font-semibold text-slate-900 dark:text-white">{children}</h2>
      {note && <div className="text-xs text-slate-500">{note}</div>}
    </div>
  );
}

export const th = "px-3 py-2 text-left text-[11px] font-medium uppercase tracking-wide text-slate-500 whitespace-nowrap";
export const thR = th.replace("text-left", "text-right");
export const td = "px-3 py-2 text-sm text-slate-700 dark:text-slate-300 whitespace-nowrap";
export const tdR = td + " text-right tabular-nums";
