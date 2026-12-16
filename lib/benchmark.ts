import { loadComps, percentile, type CompRow } from "@/lib/market-intel-data";
import { median, rangeStart, type RangeKey } from "@/lib/market-intel";

export const BENCH_METRICS = [
  { key: "enterpriseValue", label: "Enterprise value", unit: "$M", higherIs: "larger" },
  { key: "ebitda", label: "LTM EBITDA", unit: "$M", higherIs: "larger" },
  { key: "evEbitda", label: "EV / EBITDA", unit: "x", higherIs: "richer" },
  { key: "evRevenue", label: "EV / revenue", unit: "x", higherIs: "richer" },
  { key: "ebitdaMargin", label: "EBITDA margin", unit: "%", higherIs: "better" },
  { key: "revenueGrowth", label: "Revenue growth", unit: "%", higherIs: "better" },
  { key: "totalLeverage", label: "Total leverage", unit: "x", higherIs: "more levered" },
  { key: "seniorLeverage", label: "Senior leverage", unit: "x", higherIs: "more levered" },
  { key: "equityContribution", label: "Equity contribution", unit: "%", higherIs: "more equity" },
  { key: "debtSpreadBps", label: "Spread over SOFR", unit: "bps", higherIs: "wider" },
  { key: "targetGrossIrr", label: "Underwritten gross IRR", unit: "%", higherIs: "higher" },
  { key: "targetGrossMoic", label: "Underwritten gross MOIC", unit: "x", higherIs: "higher" },
] as const;

export type BenchKey = (typeof BENCH_METRICS)[number]["key"];
export type Subject = Partial<Record<BenchKey, number | null>>;

export type BenchRow = {
  key: BenchKey;
  label: string;
  unit: string;
  higherIs: string;
  subject: number | null;
  peers: number;
  p25: number | null;
  median: number | null;
  p75: number | null;
  min: number | null;
  max: number | null;
  /** Share of peers below the subject plus half of ties (0–1). Null without a subject value or with too few peers. */
  rank: number | null;
};

/** Minimum peer count before a percentile rank is shown. */
export const MIN_PEERS = 3;

export async function benchmark(opts: {
  primary: string;
  secondary: string | null;
  range: RangeKey;
  subject: Subject;
  excludeKey?: string;
}) {
  const peers = (await loadComps(opts.primary, opts.secondary, rangeStart(opts.range), new Date())).filter(
    (c) => c.key !== opts.excludeKey
  );
  const rows: BenchRow[] = BENCH_METRICS.map((m) => {
    const vals = peers
      .map((p) => p[m.key as keyof CompRow] as number | null)
      .filter((v): v is number => typeof v === "number" && Number.isFinite(v));
    const s = opts.subject[m.key] ?? null;
    let rank: number | null = null;
    if (s != null && vals.length >= MIN_PEERS) {
      const below = vals.filter((v) => v < s).length;
      const ties = vals.filter((v) => v === s).length;
      rank = (below + ties / 2) / vals.length;
    }
    return {
      key: m.key,
      label: m.label,
      unit: m.unit,
      higherIs: m.higherIs,
      subject: s,
      peers: vals.length,
      p25: percentile(vals, 0.25),
      median: median(vals),
      p75: percentile(vals, 0.75),
      min: vals.length ? Math.min(...vals) : null,
      max: vals.length ? Math.max(...vals) : null,
      rank,
    };
  });
  return { rows, peerCount: peers.length, peers };
}

export function fmtBench(v: number | null, unit: string) {
  if (v == null || !Number.isFinite(v)) return "—";
  if (unit === "x") return `${v.toFixed(1)}x`;
  if (unit === "%") return `${(v * 100).toFixed(1)}%`;
  if (unit === "bps") return `${Math.round(v)} bps`;
  if (unit === "$M") return `$${v.toLocaleString("en-US", { maximumFractionDigits: 1 })}M`;
  return String(v);
}
