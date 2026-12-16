import { Fragment } from "react";
import Link from "next/link";
import { Card, PageHeader, Button, EmptyState } from "@/components/ui";
import { RangeToggle, fmtX, fmtPct, fmtM, fmtBps, th, thR, td, tdR } from "@/components/market-intel-ui";
import { getIndustryView } from "@/lib/market-intel-data";
import { parseRange, slugify, type RangeKey } from "@/lib/market-intel";
import { INDUSTRY_TAXONOMY, PRIMARY_INDUSTRIES } from "@/lib/taxonomy";

const MAX = 6;

type View = Awaited<ReturnType<typeof getIndustryView>>;

const ROWS: { label: string; group: string; get: (v: View) => string }[] = [
  { group: "Coverage", label: "Transactions (comps + CRM)", get: (v) => String(v.compStats.count) },
  { group: "Coverage", label: "LP marks", get: (v) => String(v.markStats.count) },
  { group: "Coverage", label: "Reports filed", get: (v) => String(v.documents.filter((d) => d.category === "MARKET_REPORT").length) },
  { group: "Valuation", label: "EV / EBITDA (median)", get: (v) => fmtX(v.compStats.medianEvEbitda) },
  { group: "Valuation", label: "EV / EBITDA (25th–75th)", get: (v) => (v.compStats.p25EvEbitda == null ? "—" : `${fmtX(v.compStats.p25EvEbitda)} – ${fmtX(v.compStats.p75EvEbitda)}`) },
  { group: "Valuation", label: "EV / revenue (median)", get: (v) => fmtX(v.compStats.medianEvRevenue, 2) },
  { group: "Valuation", label: "Enterprise value (median)", get: (v) => fmtM(v.compStats.medianEv) },
  { group: "Valuation", label: "Bank report EV / EBITDA (latest)", get: (v) => fmtX(v.latestByMetric.find((x) => x.latest.metric === "EV_EBITDA_MEDIAN")?.latest.value) },
  { group: "Operating", label: "EBITDA margin (median)", get: (v) => fmtPct(v.compStats.medianMargin, 1) },
  { group: "Operating", label: "Revenue growth (median)", get: (v) => fmtPct(v.compStats.medianGrowth, 1) },
  { group: "Capital structure", label: "Total leverage (median)", get: (v) => fmtX(v.compStats.medianLeverage) },
  { group: "Capital structure", label: "Senior leverage (median)", get: (v) => fmtX(v.compStats.medianSeniorLeverage) },
  { group: "Capital structure", label: "Equity contribution (median)", get: (v) => fmtPct(v.compStats.medianEquityContribution) },
  { group: "Capital structure", label: "Spread over SOFR (median)", get: (v) => fmtBps(v.compStats.medianSpread) },
  { group: "Returns", label: "Underwritten gross IRR (median)", get: (v) => fmtPct(v.compStats.medianIrr) },
  { group: "Returns", label: "Underwritten gross MOIC (median)", get: (v) => fmtX(v.compStats.medianMoic) },
  { group: "LP look-through", label: "Mark EV / EBITDA (median)", get: (v) => fmtX(v.markStats.medianMark) },
  { group: "LP look-through", label: "Entry EV / EBITDA (median)", get: (v) => fmtX(v.markStats.medianEntry) },
  { group: "LP look-through", label: "Gross MOIC (median)", get: (v) => fmtX(v.markStats.medianMoic, 2) },
  { group: "LP look-through", label: "EBITDA growth (median)", get: (v) => fmtPct(v.markStats.medianEbitdaGrowth, 1) },
];

function parseSegment(s: string): { primary: string; secondary: string | null } | null {
  const [p, sec] = s.split("|");
  if (!INDUSTRY_TAXONOMY[p]) return null;
  if (sec && !INDUSTRY_TAXONOMY[p].includes(sec)) return null;
  return { primary: p, secondary: sec || null };
}

export default async function ComparePage({ searchParams }: { searchParams: Promise<{ s?: string | string[]; range?: string }> }) {
  const sp = await searchParams;
  const range: RangeKey = parseRange(sp.range);
  const raw = Array.isArray(sp.s) ? sp.s : sp.s ? [sp.s] : [];
  const segs = raw.map(parseSegment).filter((x): x is NonNullable<typeof x> => !!x).slice(0, MAX);
  const views = await Promise.all(segs.map((s) => getIndustryView(s.primary, s.secondary, range)));
  const selected = new Set(raw);
  const extra = new URLSearchParams();
  raw.forEach((r) => extra.append("s", r));

  return (
    <div>
      <PageHeader
        title="Compare industries"
        description={`Side-by-side medians for up to ${MAX} industries or sub-sectors over the same window.`}
        actions={<RangeToggle basePath="/market-intel/compare" range={range} extraQuery={extra.toString()} />}
      />

      <Card className="mb-6">
        <form className="space-y-3">
          <input type="hidden" name="range" value={range} />
          <div className="grid gap-2 md:grid-cols-2 xl:grid-cols-3">
            {PRIMARY_INDUSTRIES.map((p) => (
              <details key={p} className="rounded-lg border border-slate-200 p-2 dark:border-slate-800" open={raw.some((r) => r.startsWith(p + "|") || r === p)}>
                <summary className="cursor-pointer text-sm font-medium text-slate-800 dark:text-slate-200">
                  <label className="inline-flex items-center gap-2">
                    <input type="checkbox" name="s" value={p} defaultChecked={selected.has(p)} /> {p}
                  </label>
                </summary>
                <div className="mt-2 grid gap-1 pl-5">
                  {INDUSTRY_TAXONOMY[p].map((s) => (
                    <label key={s} className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
                      <input type="checkbox" name="s" value={`${p}|${s}`} defaultChecked={selected.has(`${p}|${s}`)} /> {s}
                    </label>
                  ))}
                </div>
              </details>
            ))}
          </div>
          <div className="flex items-center gap-3">
            <Button type="submit">Compare</Button>
            <span className="text-xs text-slate-500">Up to {MAX}; extra selections are ignored.</span>
          </div>
        </form>
      </Card>

      {views.length === 0 ? (
        <EmptyState title="Pick industries or sub-sectors above" />
      ) : (
        <Card className="overflow-x-auto p-0">
          <table className="min-w-full divide-y divide-slate-200 dark:divide-slate-800">
            <thead>
              <tr>
                <th className={th}>Last {range}</th>
                {views.map((v) => (
                  <th key={`${v.primary}|${v.secondary}`} className={thR}>
                    <Link
                      href={`/market-intel/${slugify(v.primary)}?range=${range}${v.secondary ? `&sub=${slugify(v.secondary)}` : ""}`}
                      className="normal-case text-emerald-700 hover:underline dark:text-emerald-400"
                    >
                      {v.secondary ?? v.primary}
                    </Link>
                    {v.secondary && <span className="block normal-case text-slate-400">{v.primary}</span>}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
              {ROWS.map((r, i) => (
                <Fragment key={r.label}>
                  {(i === 0 || ROWS[i - 1].group !== r.group) && (
                    <tr className="bg-slate-50 dark:bg-slate-900">
                      <td colSpan={views.length + 1} className="px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                        {r.group}
                      </td>
                    </tr>
                  )}
                  <tr>
                    <td className={td}>{r.label}</td>
                    {views.map((v) => (
                      <td key={`${v.primary}|${v.secondary}`} className={tdR}>
                        {r.get(v)}
                      </td>
                    ))}
                  </tr>
                </Fragment>
              ))}
            </tbody>
          </table>
        </Card>
      )}
      <p className="mt-3 text-xs text-slate-500">&ldquo;—&rdquo; = no data in the window for that segment. Medians use only rows that carry the value.</p>
    </div>
  );
}
