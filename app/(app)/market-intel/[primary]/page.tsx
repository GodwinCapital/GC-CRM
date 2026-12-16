import Link from "next/link";
import { notFound } from "next/navigation";
import { clsx } from "clsx";
import { Card, PageHeader, TypeBadge, EmptyState, LinkButton } from "@/components/ui";
import {
  RangeToggle,
  Delta,
  MetricTile,
  SectionTitle,
  fmtX,
  fmtPct,
  fmtM,
  fmtBps,
  fmtNum,
  th,
  thR,
  td,
  tdR,
} from "@/components/market-intel-ui";
import { TrendLineChart, CountBarChart, MacroSparkline } from "@/components/market-charts";
import { getIndustryView } from "@/lib/market-intel-data";
import {
  CATEGORY_LABELS,
  MACRO_SERIES,
  MARKET_METRICS,
  SOURCE_KIND_LABELS,
  dropboxWebUrl,
  metricLabel,
  parseRange,
  primaryFromSlug,
  secondaryFromSlug,
  slugify,
} from "@/lib/market-intel";
import { INDUSTRY_TAXONOMY } from "@/lib/taxonomy";
import { HL_INDUSTRY_PAGES, hlSeriesFor, hlSeriesUrl } from "@/lib/hl-coverage";
import { formatDate } from "@/lib/format";
import { AlertTriangle, ExternalLink, FileText, Plus, Gauge } from "lucide-react";

function fmtMetric(metric: string, v: number) {
  const unit = MARKET_METRICS[metric]?.unit;
  if (unit === "x") return fmtX(v);
  if (unit === "%") return `${fmtNum(v, 1)}%`;
  if (unit === "bps") return `${Math.round(v)} bps`;
  if (unit === "$B") return `$${fmtNum(v, 1)}B`;
  if (unit === "$M") return `$${fmtNum(v, 1)}M`;
  return fmtNum(v, 1);
}

export default async function IndustryPage({
  params,
  searchParams,
}: {
  params: Promise<{ primary: string }>;
  searchParams: Promise<{ range?: string; sub?: string }>;
}) {
  const { primary: primarySlug } = await params;
  const { range: r, sub } = await searchParams;
  const primary = primaryFromSlug(primarySlug);
  if (!primary) notFound();
  const secondary = secondaryFromSlug(primary, sub);
  const range = parseRange(r);
  const v = await getIndustryView(primary, secondary, range);
  const s = v.compStats;
  const ps = v.priorCompStats;
  const m = v.markStats;
  const pm = v.priorMarkStats;
  const basePath = `/market-intel/${primarySlug}`;
  const hl = hlSeriesFor(primary, secondary);
  const back = `${basePath}?range=${range}${secondary ? `&sub=${slugify(secondary)}` : ""}`;
  const addQs = new URLSearchParams({ primaryIndustry: primary, ...(secondary ? { secondaryIndustry: secondary } : {}), next: back }).toString();
  const benchQs = new URLSearchParams({
    primaryIndustry: primary,
    ...(secondary ? { secondaryIndustry: secondary } : {}),
    range: range === "3M" || range === "6M" || range === "9M" ? "12M" : range,
  }).toString();

  return (
    <div>
      <div className="mb-2 text-xs text-slate-500">
        <Link href={`/market-intel?range=${range}`} className="hover:underline">
          Market Intel
        </Link>{" "}
        / {primary}
        {secondary ? ` / ${secondary}` : ""}
      </div>
      <PageHeader
        title={secondary ?? primary}
        description={`${secondary ? `${primary} · ` : ""}${formatDate(v.from)} – ${formatDate(v.to)}. Change figures compare against the prior window of the same length.`}
        actions={<RangeToggle basePath={basePath} range={range} extra={secondary ? { sub: slugify(secondary) } : undefined} />}
      />
      <div className="-mt-3 mb-5 flex flex-wrap gap-2">
        {(["comps", "marks", "datapoints"] as const).map((k) => (
          <LinkButton key={k} href={`/market-intel/data/${k}/new?${addQs}`} variant="secondary" className="py-1.5 text-xs">
            <Plus size={14} /> {k === "comps" ? "Add priced deal / comp" : k === "marks" ? "Add LP mark" : "Log report figure"}
          </LinkButton>
        ))}
        <LinkButton href={`/market-intel/benchmark?${benchQs}`} variant="secondary" className="py-1.5 text-xs">
          <Gauge size={14} /> Benchmark a deal here
        </LinkButton>
      </div>

      {/* Sub-sector selector */}
      <div className="mb-6 flex flex-wrap gap-1.5">
        <Link
          href={`${basePath}?range=${range}`}
          className={clsx(
            "rounded-full px-3 py-1 text-xs font-medium ring-1 ring-inset",
            !secondary
              ? "bg-emerald-500 text-slate-950 ring-emerald-500"
              : "text-slate-600 ring-slate-300 hover:bg-slate-100 dark:text-slate-300 dark:ring-slate-700 dark:hover:bg-slate-800"
          )}
        >
          All {primary}
        </Link>
        {INDUSTRY_TAXONOMY[primary].map((sec) => (
          <Link
            key={sec}
            href={`${basePath}?range=${range}&sub=${slugify(sec)}`}
            className={clsx(
              "rounded-full px-3 py-1 text-xs font-medium ring-1 ring-inset",
              sec === secondary
                ? "bg-emerald-500 text-slate-950 ring-emerald-500"
                : "text-slate-600 ring-slate-300 hover:bg-slate-100 dark:text-slate-300 dark:ring-slate-700 dark:hover:bg-slate-800"
            )}
          >
            {sec}
          </Link>
        ))}
      </div>

      {v.gaps.length > 0 && (
        <Card className="mb-6 border-amber-300 bg-amber-50/60 dark:border-amber-900/60 dark:bg-amber-950/20">
          <div className="flex gap-3">
            <AlertTriangle size={18} className="mt-0.5 shrink-0 text-amber-600" />
            <div>
              <p className="text-sm font-semibold text-slate-900 dark:text-white">Data gaps in this window</p>
              <ul className="mt-1 list-disc pl-5 text-sm text-slate-600 dark:text-slate-300">
                {v.gaps.map((g) => (
                  <li key={g}>{g}</li>
                ))}
              </ul>
              <p className="mt-2 text-xs text-slate-500">
                Figures below are computed only from what is loaded. Nothing is estimated or filled.{" "}
                <Link href="/market-intel/import" className="underline">
                  Load data
                </Link>
              </p>
            </div>
          </div>
        </Card>
      )}

      {/* Valuation & terms */}
      <section className="mb-6">
        <SectionTitle note={`${s.count} transactions (${s.withMultiple} with EV/EBITDA): logged comps + CRM pipeline deals`}>
          Valuation and deal terms
        </SectionTitle>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-6">
          <MetricTile
            label="EV / EBITDA (median)"
            value={fmtX(s.medianEvEbitda)}
            sub={<Delta current={s.medianEvEbitda} prior={ps.medianEvEbitda} />}
          />
          <MetricTile label="EV / EBITDA (25th–75th)" value={s.p25EvEbitda == null ? "—" : `${fmtX(s.p25EvEbitda)} – ${fmtX(s.p75EvEbitda)}`} />
          <MetricTile label="EV / Revenue (median)" value={fmtX(s.medianEvRevenue, 2)} sub={<Delta current={s.medianEvRevenue} prior={ps.medianEvRevenue} />} />
          <MetricTile label="Enterprise value (median)" value={fmtM(s.medianEv)} sub={<Delta current={s.medianEv} prior={ps.medianEv} kind="m" />} />
          <MetricTile label="LTM EBITDA (median)" value={fmtM(s.medianEbitda)} sub={<Delta current={s.medianEbitda} prior={ps.medianEbitda} kind="m" />} />
          <MetricTile label="EBITDA margin (median)" value={fmtPct(s.medianMargin, 1)} sub={<Delta current={s.medianMargin} prior={ps.medianMargin} kind="pct" />} />
          <MetricTile label="Revenue growth (median)" value={fmtPct(s.medianGrowth, 1)} sub={<Delta current={s.medianGrowth} prior={ps.medianGrowth} kind="pct" />} />
          <MetricTile label="Total leverage (median)" value={fmtX(s.medianLeverage)} sub={<Delta current={s.medianLeverage} prior={ps.medianLeverage} />} />
          <MetricTile label="Senior leverage (median)" value={fmtX(s.medianSeniorLeverage)} sub={<Delta current={s.medianSeniorLeverage} prior={ps.medianSeniorLeverage} />} />
          <MetricTile label="Equity contribution" value={fmtPct(s.medianEquityContribution)} sub={<Delta current={s.medianEquityContribution} prior={ps.medianEquityContribution} kind="pct" />} />
          <MetricTile label="Debt spread (median)" value={fmtBps(s.medianSpread)} sub={<Delta current={s.medianSpread} prior={ps.medianSpread} kind="bps" />} />
          <MetricTile
            label="Underwritten gross IRR / MOIC"
            value={s.medianIrr == null && s.medianMoic == null ? "—" : `${fmtPct(s.medianIrr)} / ${fmtX(s.medianMoic)}`}
          />
        </div>
      </section>

      {/* LP look-through */}
      <section className="mb-6">
        <SectionTitle note={`${m.companies} companies across ${m.funds} funds, from LP statements`}>LP look-through (fund marks)</SectionTitle>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-6">
          <MetricTile label="Mark EV / EBITDA" value={fmtX(m.medianMark)} sub={<Delta current={m.medianMark} prior={pm.medianMark} />} />
          <MetricTile label="Entry EV / EBITDA" value={fmtX(m.medianEntry)} />
          <MetricTile label="Gross MOIC (median)" value={fmtX(m.medianMoic, 2)} sub={<Delta current={m.medianMoic} prior={pm.medianMoic} />} />
          <MetricTile label="Net leverage" value={fmtX(m.medianLeverage)} sub={<Delta current={m.medianLeverage} prior={pm.medianLeverage} />} />
          <MetricTile label="Revenue growth" value={fmtPct(m.medianRevenueGrowth, 1)} sub={<Delta current={m.medianRevenueGrowth} prior={pm.medianRevenueGrowth} kind="pct" />} />
          <MetricTile label="EBITDA growth" value={fmtPct(m.medianEbitdaGrowth, 1)} sub={<Delta current={m.medianEbitdaGrowth} prior={pm.medianEbitdaGrowth} kind="pct" />} />
        </div>
      </section>

      {/* Trends */}
      <section className="mb-6 grid gap-4 xl:grid-cols-2">
        <Card>
          <SectionTitle note="Quarterly median; blank quarters have no data">EV / EBITDA trend</SectionTitle>
          <TrendLineChart
            data={v.valuationTrend}
            suffix="x"
            series={[
              { key: "deals", label: "Our deals + comps" },
              { key: "lpMarks", label: "LP marks" },
              { key: "reports", label: "Bank reports" },
            ]}
          />
        </Card>
        <Card>
          <SectionTitle note="Quarterly median">Leverage trend</SectionTitle>
          <TrendLineChart
            data={v.leverageTrend}
            suffix="x"
            series={[
              { key: "deals", label: "Deal total leverage" },
              { key: "lpMarks", label: "LP net leverage" },
              { key: "reports", label: "Bank reports (LBO)" },
            ]}
          />
        </Card>
        <Card>
          <SectionTitle note="Logged comps + CRM deals by quarter">Deal activity we have seen</SectionTitle>
          <CountBarChart data={v.activityTrend} label="Deals" />
        </Card>
        <Card>
          <SectionTitle note="Latest reading in window vs the one before it">Market report readings</SectionTitle>
          {v.latestByMetric.length === 0 ? (
            <EmptyState title="No report data points in this window" description="Load figures from bank reports on the Load data page." />
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full">
                <thead>
                  <tr>
                    <th className={th}>Metric</th>
                    <th className={thR}>Latest</th>
                    <th className={thR}>Prior</th>
                    <th className={th}>As of</th>
                    <th className={th}>Source</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                  {v.latestByMetric.map(({ latest, prior }) => (
                    <tr key={latest.metric}>
                      <td className={td}>{metricLabel(latest.metric)}</td>
                      <td className={tdR}>{fmtMetric(latest.metric, latest.value)}</td>
                      <td className={tdR}>{prior ? fmtMetric(prior.metric, prior.value) : "—"}</td>
                      <td className={td}>{formatDate(latest.asOf)}</td>
                      <td className={td} title={latest.citation ?? ""}>
                        {latest.sourceName}
                        {latest.citation ? <span className="text-slate-400"> · {latest.citation}</span> : null}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </section>

      {/* Macro */}
      <section className="mb-6">
        <SectionTitle note="Same window; change is first to last observation">Macro backdrop</SectionTitle>
        {v.macroSeries.length === 0 ? (
          <EmptyState title="No macro series loaded for this window" description="Import 10Y, SOFR, HY spreads, CPI etc. from the Load data page." />
        ) : (
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
            {v.macroSeries.map((ser) => {
              const meta = MACRO_SERIES[ser.key];
              const chg = ser.first != null && ser.last != null ? ser.last - ser.first : null;
              return (
                <Card key={ser.key} className="p-4">
                  <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500">{meta.label}</p>
                  <p className="mt-1 text-lg font-semibold tabular-nums text-slate-900 dark:text-white">
                    {fmtNum(ser.last)} <span className="text-xs font-normal text-slate-500">{meta.unit}</span>
                  </p>
                  <p className="text-xs text-slate-500">
                    {chg == null ? "" : `${chg >= 0 ? "+" : ""}${fmtNum(chg)} ${meta.unit} over window`} · {ser.lastDate ? formatDate(ser.lastDate) : ""}
                    {ser.source ? ` · ${ser.source}` : ""}
                  </p>
                  <MacroSparkline points={ser.points} />
                </Card>
              );
            })}
          </div>
        )}
      </section>

      {/* Comps table */}
      <section className="mb-6">
        <SectionTitle note="$M · LTM · CRM rows link to the deal record">Transactions</SectionTitle>
        {v.comps.length === 0 ? (
          <EmptyState title="No transactions in this window" />
        ) : (
          <Card className="overflow-x-auto p-0">
            <table className="min-w-full divide-y divide-slate-200 dark:divide-slate-800">
              <thead>
                <tr>
                  <th className={th}>Date</th>
                  <th className={th}>Target</th>
                  <th className={th}>Sub-sector</th>
                  <th className={th}>Type</th>
                  <th className={th}>Source</th>
                  <th className={thR}>EV</th>
                  <th className={thR}>Revenue</th>
                  <th className={thR}>EBITDA</th>
                  <th className={thR}>EV/EBITDA</th>
                  <th className={thR}>EV/Rev</th>
                  <th className={thR}>Margin</th>
                  <th className={thR}>Growth</th>
                  <th className={thR}>Total lev.</th>
                  <th className={thR}>Equity %</th>
                  <th className={thR}>Spread</th>
                  <th className={thR}>Stake</th>
                  <th className={thR}>Tgt IRR</th>
                  <th className={thR}>Tgt MOIC</th>
                  <th className={th}>Citation</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                {v.comps.map((c) => (
                  <tr key={c.key} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className={td}>{formatDate(c.date)}</td>
                    <td className={td}>
                      {c.href ? (
                        <Link href={c.href} className="font-medium text-emerald-700 hover:underline dark:text-emerald-400">
                          {c.name}
                        </Link>
                      ) : (
                        <span className="font-medium">{c.name}</span>
                      )}
                      {c.acquirer && <span className="block text-xs text-slate-400">{c.acquirer}</span>}
                    </td>
                    <td className={td}>{c.secondaryIndustry ?? "—"}</td>
                    <td className={td}>
                      <TypeBadge type={c.dealType} />
                    </td>
                    <td className={td}>
                      {c.sourceKind === "CRM_PIPELINE" ? "CRM pipeline" : SOURCE_KIND_LABELS[c.sourceKind]}
                      {c.sourceName && <span className="block text-xs text-slate-400">{c.sourceName}</span>}
                    </td>
                    <td className={tdR}>{fmtM(c.enterpriseValue)}</td>
                    <td className={tdR}>{fmtM(c.revenue)}</td>
                    <td className={tdR}>{fmtM(c.ebitda)}</td>
                    <td className={tdR}>{fmtX(c.evEbitda)}</td>
                    <td className={tdR}>{fmtX(c.evRevenue, 2)}</td>
                    <td className={tdR}>{fmtPct(c.ebitdaMargin, 1)}</td>
                    <td className={tdR}>{fmtPct(c.revenueGrowth, 1)}</td>
                    <td className={tdR}>{fmtX(c.totalLeverage)}</td>
                    <td className={tdR}>{fmtPct(c.equityContribution)}</td>
                    <td className={tdR}>{fmtBps(c.debtSpreadBps)}</td>
                    <td className={tdR}>{fmtPct(c.ownershipPct)}</td>
                    <td className={tdR}>{fmtPct(c.targetGrossIrr)}</td>
                    <td className={tdR}>{fmtX(c.targetGrossMoic)}</td>
                    <td className={clsx(td, "max-w-[220px] truncate text-xs")} title={c.citation ?? ""}>
                      {c.citation ?? <span className="text-amber-600">no citation</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        )}
      </section>

      {/* LP marks */}
      <section className="mb-6">
        <SectionTitle note="$M">LP look-through positions</SectionTitle>
        {v.marks.length === 0 ? (
          <EmptyState title="No fund marks in this window" />
        ) : (
          <Card className="overflow-x-auto p-0">
            <table className="min-w-full divide-y divide-slate-200 dark:divide-slate-800">
              <thead>
                <tr>
                  <th className={th}>As of</th>
                  <th className={th}>Company</th>
                  <th className={th}>Fund / Manager</th>
                  <th className={th}>Sub-sector</th>
                  <th className={thR}>Cost</th>
                  <th className={thR}>FV</th>
                  <th className={thR}>MOIC</th>
                  <th className={thR}>Entry x</th>
                  <th className={thR}>Mark x</th>
                  <th className={thR}>Net lev.</th>
                  <th className={thR}>Rev gr.</th>
                  <th className={thR}>EBITDA gr.</th>
                  <th className={th}>Citation</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                {v.marks.map((mk) => (
                  <tr key={mk.id}>
                    <td className={td}>{formatDate(mk.asOf)}</td>
                    <td className={td}>
                      <Link href={`/market-intel/data/marks/${mk.id}`} className="font-medium text-emerald-700 hover:underline dark:text-emerald-400">
                        {mk.companyName}
                      </Link>
                    </td>
                    <td className={td}>
                      {mk.fundName}
                      <span className="block text-xs text-slate-400">{mk.manager}</span>
                    </td>
                    <td className={td}>{mk.secondaryIndustry ?? "—"}</td>
                    <td className={tdR}>{fmtM(mk.cost)}</td>
                    <td className={tdR}>{fmtM(mk.fairValue)}</td>
                    <td className={tdR}>{fmtX(mk.grossMoic, 2)}</td>
                    <td className={tdR}>{fmtX(mk.entryEvEbitda)}</td>
                    <td className={tdR}>{fmtX(mk.evEbitdaMark)}</td>
                    <td className={tdR}>{fmtX(mk.netLeverage)}</td>
                    <td className={tdR}>{fmtPct(mk.revenueGrowth, 1)}</td>
                    <td className={tdR}>{fmtPct(mk.ebitdaGrowth, 1)}</td>
                    <td className={clsx(td, "max-w-[200px] truncate text-xs")} title={mk.citation ?? ""}>
                      {mk.citation ?? <span className="text-amber-600">no citation</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        )}
      </section>

      {/* Reports */}
      <section className="mb-6 grid gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <SectionTitle note="Files in the Dropbox Database folder tagged to this industry">Reports and documents</SectionTitle>
          {v.documents.length === 0 ? (
            <EmptyState
              title="No documents filed"
              description={`Drop PDFs into /Active Opps/Database/01 - Market Reports/<Bank>/${primary}/ and run a sync.`}
            />
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800/60">
              {v.documents.map((d) => {
                const href = d.sourceUrl ?? dropboxWebUrl(d.dropboxPath);
                return (
                  <li key={d.id} className="flex items-start justify-between gap-3 py-2">
                    <div className="flex min-w-0 gap-2">
                      <FileText size={16} className="mt-0.5 shrink-0 text-slate-400" />
                      <div className="min-w-0">
                        <Link href={`/market-intel/library/${d.id}`} className="block truncate text-sm text-slate-800 hover:underline dark:text-slate-200">
                          {d.title}
                        </Link>
                        <p className="text-xs text-slate-500">
                          {[d.publisher, CATEGORY_LABELS[d.category], d.secondaryIndustry, d.period].filter(Boolean).join(" · ")}
                        </p>
                      </div>
                    </div>
                    {href && (
                      <a href={href} target="_blank" rel="noreferrer" className="shrink-0 text-xs text-emerald-700 hover:underline dark:text-emerald-400">
                        Open <ExternalLink size={12} className="inline" />
                      </a>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
        <Card>
          <SectionTitle>Houlihan Lokey coverage</SectionTitle>
          <a href={HL_INDUSTRY_PAGES[primary]} target="_blank" rel="noreferrer" className="mb-3 block text-sm font-medium text-emerald-700 hover:underline dark:text-emerald-400">
            HL {primary} industry page <ExternalLink size={12} className="inline" />
          </a>
          {hl.length === 0 ? (
            <p className="text-sm text-slate-500">
              No verified Houlihan Lokey series is mapped to {secondary ?? primary} yet. See{" "}
              <code className="text-xs">lib/hl-coverage.ts</code>.
            </p>
          ) : (
            <ul className="space-y-2">
              {hl.map((h) => (
                <li key={h.slug}>
                  <a href={hlSeriesUrl(h.slug)} target="_blank" rel="noreferrer" className="text-sm text-emerald-700 hover:underline dark:text-emerald-400">
                    {h.title} <ExternalLink size={12} className="inline" />
                  </a>
                </li>
              ))}
            </ul>
          )}
          <a
            href={dropboxWebUrl(`/Active Opps/Database/01 - Market Reports/Houlihan Lokey/${primary}`, "folder") ?? "#"}
            target="_blank"
            rel="noreferrer"
            className="mt-4 block text-xs text-slate-500 hover:underline"
          >
            Dropbox folder for {primary} reports <ExternalLink size={11} className="inline" />
          </a>
        </Card>
      </section>
    </div>
  );
}
