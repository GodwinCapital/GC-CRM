import type { DataSourceKind, DealType, Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { INDUSTRY_TAXONOMY, PRIMARY_INDUSTRIES } from "@/lib/taxonomy";
import {
  MACRO_SERIES,
  RangeKey,
  RANGE_OPTIONS,
  median,
  quarterKey,
  quarterKeys,
  rangeStart,
} from "@/lib/market-intel";

// ---------------------------------------------------------------------------
// Unified comp row: CompTransaction rows + CRM deals that carry EV and EBITDA
// ---------------------------------------------------------------------------

export type CompRow = {
  key: string;
  origin: "comp" | "crm";
  name: string;
  acquirer: string | null;
  date: Date;
  secondaryIndustry: string | null;
  dealType: DealType | null;
  sourceKind: DataSourceKind | "CRM_PIPELINE";
  sourceName: string | null;
  enterpriseValue: number | null;
  revenue: number | null;
  ebitda: number | null;
  evEbitda: number | null;
  evRevenue: number | null;
  ebitdaMargin: number | null;
  revenueGrowth: number | null;
  totalLeverage: number | null;
  seniorLeverage: number | null;
  equityContribution: number | null;
  debtSpreadBps: number | null;
  ownershipPct: number | null;
  targetGrossIrr: number | null;
  targetGrossMoic: number | null;
  citation: string | null;
  href: string | null;
};

const ratio = (a: number | null | undefined, b: number | null | undefined) =>
  a != null && b != null && b > 0 ? a / b : null;

export function percentile(values: (number | null | undefined)[], p: number): number | null {
  const v = values.filter((x): x is number => typeof x === "number" && Number.isFinite(x)).sort((a, b) => a - b);
  if (!v.length) return null;
  const idx = (v.length - 1) * p;
  const lo = Math.floor(idx);
  const hi = Math.ceil(idx);
  return v[lo] + (v[hi] - v[lo]) * (idx - lo);
}

function industryWhere(primary: string, secondary: string | null) {
  return secondary ? { primaryIndustry: primary, secondaryIndustry: secondary } : { primaryIndustry: primary };
}

export async function loadComps(primary: string, secondary: string | null, from: Date, to: Date): Promise<CompRow[]> {
  const [comps, deals] = await Promise.all([
    prisma.compTransaction.findMany({
      where: { ...industryWhere(primary, secondary), announcedAt: { gte: from, lte: to } },
      orderBy: { announcedAt: "desc" },
    }),
    prisma.deal.findMany({
      where: {
        ...industryWhere(primary, secondary),
        dateReceived: { gte: from, lte: to },
        OR: [{ enterpriseValue: { not: null } }, { ebitda: { not: null } }],
      },
      include: { source: true },
      orderBy: { dateReceived: "desc" },
    }),
  ]);

  const rows: CompRow[] = comps.map((c) => ({
    key: `comp-${c.id}`,
    origin: "comp",
    name: c.targetName,
    acquirer: c.acquirer,
    date: c.announcedAt,
    secondaryIndustry: c.secondaryIndustry,
    dealType: c.dealType,
    sourceKind: c.sourceKind,
    sourceName: c.sourceName,
    enterpriseValue: c.enterpriseValue,
    revenue: c.revenue,
    ebitda: c.ebitda,
    evEbitda: c.evEbitda ?? ratio(c.enterpriseValue, c.ebitda),
    evRevenue: c.evRevenue ?? ratio(c.enterpriseValue, c.revenue),
    ebitdaMargin: c.ebitdaMargin ?? ratio(c.ebitda, c.revenue),
    revenueGrowth: c.revenueGrowth,
    totalLeverage: c.totalLeverage,
    seniorLeverage: c.seniorLeverage,
    equityContribution: c.equityContribution,
    debtSpreadBps: c.debtSpreadBps,
    ownershipPct: c.ownershipPct,
    targetGrossIrr: c.targetGrossIrr,
    targetGrossMoic: c.targetGrossMoic,
    citation: c.citation,
    href: `/market-intel/data/comps/${c.id}`,
  }));

  for (const d of deals) {
    rows.push({
      key: `crm-${d.id}`,
      origin: "crm",
      name: d.companyName || d.projectName || "Unnamed deal",
      acquirer: null,
      date: d.dateReceived,
      secondaryIndustry: d.secondaryIndustry,
      dealType: d.type,
      sourceKind: "CRM_PIPELINE",
      sourceName: d.source?.name ?? null,
      enterpriseValue: d.enterpriseValue,
      revenue: d.revenue,
      ebitda: d.ebitda,
      evEbitda: ratio(d.enterpriseValue, d.ebitda),
      evRevenue: ratio(d.enterpriseValue, d.revenue),
      ebitdaMargin: ratio(d.ebitda, d.revenue),
      revenueGrowth: null,
      totalLeverage: null,
      seniorLeverage: null,
      equityContribution: null,
      debtSpreadBps: null,
      ownershipPct: null,
      targetGrossIrr: null,
      targetGrossMoic: null,
      citation: "CRM deal record",
      href: `/deals/${d.id}`,
    });
  }
  return rows.sort((a, b) => b.date.getTime() - a.date.getTime());
}

export type CompStats = ReturnType<typeof compStats>;

export function compStats(rows: CompRow[]) {
  const col = <K extends keyof CompRow>(k: K) => rows.map((r) => r[k] as number | null);
  return {
    count: rows.length,
    withMultiple: rows.filter((r) => r.evEbitda != null).length,
    medianEv: median(col("enterpriseValue")),
    medianEbitda: median(col("ebitda")),
    medianEvEbitda: median(col("evEbitda")),
    p25EvEbitda: percentile(col("evEbitda"), 0.25),
    p75EvEbitda: percentile(col("evEbitda"), 0.75),
    medianEvRevenue: median(col("evRevenue")),
    medianMargin: median(col("ebitdaMargin")),
    medianGrowth: median(col("revenueGrowth")),
    medianLeverage: median(col("totalLeverage")),
    medianSeniorLeverage: median(col("seniorLeverage")),
    medianEquityContribution: median(col("equityContribution")),
    medianSpread: median(col("debtSpreadBps")),
    medianIrr: median(col("targetGrossIrr")),
    medianMoic: median(col("targetGrossMoic")),
  };
}

function markStats(marks: Awaited<ReturnType<typeof loadMarks>>) {
  return {
    count: marks.length,
    companies: new Set(marks.map((m) => `${m.fundName}|${m.companyName}`)).size,
    funds: new Set(marks.map((m) => m.fundName)).size,
    medianMark: median(marks.map((m) => m.evEbitdaMark)),
    medianEntry: median(marks.map((m) => m.entryEvEbitda)),
    medianMoic: median(marks.map((m) => m.grossMoic)),
    medianLeverage: median(marks.map((m) => m.netLeverage)),
    medianRevenueGrowth: median(marks.map((m) => m.revenueGrowth)),
    medianEbitdaGrowth: median(marks.map((m) => m.ebitdaGrowth)),
    medianMargin: median(marks.map((m) => m.ebitdaMargin ?? ratio(m.ebitda, m.revenue))),
  };
}

function loadMarks(primary: string, secondary: string | null, from: Date, to: Date) {
  return prisma.fundPositionMark.findMany({
    where: { ...industryWhere(primary, secondary), asOf: { gte: from, lte: to } },
    orderBy: [{ asOf: "desc" }, { companyName: "asc" }],
  });
}

// ---------------------------------------------------------------------------
// Industry view
// ---------------------------------------------------------------------------

export async function getIndustryView(primary: string, secondary: string | null, range: RangeKey) {
  const now = new Date();
  const from = rangeStart(range, now);
  const months = RANGE_OPTIONS.find((r) => r.key === range)!.months;
  const priorFrom = new Date(from);
  priorFrom.setMonth(priorFrom.getMonth() - months);

  const [comps, priorComps, marks, priorMarks, dataPoints, documents, macro] = await Promise.all([
    loadComps(primary, secondary, from, now),
    loadComps(primary, secondary, priorFrom, from),
    loadMarks(primary, secondary, from, now),
    loadMarks(primary, secondary, priorFrom, from),
    prisma.marketDataPoint.findMany({
      where: { ...industryWhere(primary, secondary), asOf: { gte: priorFrom, lte: now } },
      include: { document: { select: { id: true, title: true, dropboxPath: true, sourceUrl: true } } },
      orderBy: { asOf: "asc" },
    }),
    prisma.researchDocument.findMany({
      where: {
        ...(secondary
          ? { primaryIndustry: primary, OR: [{ secondaryIndustry: secondary }, { secondaryIndustry: null }] }
          : { primaryIndustry: primary }),
      },
      orderBy: [{ periodEnd: { sort: "desc", nulls: "last" } }, { title: "asc" }],
    }),
    prisma.macroObservation.findMany({ where: { date: { gte: from, lte: now } }, orderBy: { date: "asc" } }),
  ]);

  // Quarterly trend lines
  const qs = quarterKeys(from, now);
  const byQ = <T,>(items: T[], date: (t: T) => Date) => {
    const m = new Map<string, T[]>();
    for (const it of items) {
      const k = quarterKey(date(it));
      if (!m.has(k)) m.set(k, []);
      m.get(k)!.push(it);
    }
    return m;
  };
  const compsQ = byQ(comps, (c) => c.date);
  const marksQ = byQ(marks, (m) => m.asOf);
  const reportQ = byQ(
    dataPoints.filter((d) => d.metric === "EV_EBITDA_MEDIAN" && d.asOf >= from),
    (d) => d.asOf
  );
  const levReportQ = byQ(
    dataPoints.filter((d) => d.metric === "TOTAL_LEVERAGE" && d.asOf >= from),
    (d) => d.asOf
  );
  const valuationTrend = qs.map((q) => ({
    label: q,
    deals: median((compsQ.get(q) ?? []).map((c) => c.evEbitda)),
    lpMarks: median((marksQ.get(q) ?? []).map((m) => m.evEbitdaMark)),
    reports: median((reportQ.get(q) ?? []).map((d) => d.value)),
  }));
  const leverageTrend = qs.map((q) => ({
    label: q,
    deals: median((compsQ.get(q) ?? []).map((c) => c.totalLeverage)),
    lpMarks: median((marksQ.get(q) ?? []).map((m) => m.netLeverage)),
    reports: median((levReportQ.get(q) ?? []).map((d) => d.value)),
  }));
  const activityTrend = qs.map((q) => ({
    label: q,
    count: (compsQ.get(q) ?? []).length,
  }));

  // Latest report value per metric, with change vs the prior reading
  const latestByMetric = new Map<string, { latest: (typeof dataPoints)[number]; prior: (typeof dataPoints)[number] | null }>();
  for (const d of dataPoints) {
    const cur = latestByMetric.get(d.metric);
    if (!cur) latestByMetric.set(d.metric, { latest: d, prior: null });
    else latestByMetric.set(d.metric, { latest: d, prior: cur.latest });
  }

  // Macro: one series per key, plus first/last for the change column
  const macroSeries = Object.keys(MACRO_SERIES)
    .map((key) => {
      const points = macro.filter((m) => m.series === key);
      return {
        key,
        points: points.map((p) => ({ date: p.date.toISOString().slice(0, 10), value: p.value })),
        first: points[0]?.value ?? null,
        last: points[points.length - 1]?.value ?? null,
        lastDate: points[points.length - 1]?.date ?? null,
        source: points[points.length - 1]?.source ?? null,
      };
    })
    .filter((s) => s.points.length > 0);

  const docsInRange = documents.filter((d) => !d.periodEnd || d.periodEnd >= from);

  const gaps: string[] = [];
  if (!comps.some((c) => c.origin === "comp")) gaps.push("No priced transactions / co-invest comps logged in this window.");
  if (!comps.some((c) => c.origin === "crm")) gaps.push("No CRM pipeline deals with EV or EBITDA in this window.");
  if (!marks.length) gaps.push("No LP look-through marks from fund statements in this window.");
  if (!dataPoints.some((d) => d.asOf >= from)) gaps.push("No data points extracted from market reports in this window.");
  if (!documents.some((d) => d.category === "MARKET_REPORT")) gaps.push("No market reports filed for this industry yet.");
  if (!macroSeries.length) gaps.push("No macro series loaded for this window.");

  return {
    primary,
    secondary,
    range,
    from,
    to: now,
    comps,
    compStats: compStats(comps),
    priorCompStats: compStats(priorComps),
    marks,
    markStats: markStats(marks),
    priorMarkStats: markStats(priorMarks),
    dataPoints: dataPoints.filter((d) => d.asOf >= from).reverse(),
    latestByMetric: [...latestByMetric.values()].filter((v) => v.latest.asOf >= from),
    documents: docsInRange,
    valuationTrend,
    leverageTrend,
    activityTrend,
    macroSeries,
    gaps,
  };
}

// ---------------------------------------------------------------------------
// Overview across all industries
// ---------------------------------------------------------------------------

export async function getOverview(range: RangeKey) {
  const now = new Date();
  const from = rangeStart(range, now);

  const [comps, deals, marks, docs, points, lastSync] = await Promise.all([
    prisma.compTransaction.findMany({
      where: { announcedAt: { gte: from } },
      select: { primaryIndustry: true, evEbitda: true, enterpriseValue: true, ebitda: true, totalLeverage: true },
    }),
    prisma.deal.findMany({
      where: { dateReceived: { gte: from }, primaryIndustry: { not: null } },
      select: { primaryIndustry: true, enterpriseValue: true, ebitda: true },
    }),
    prisma.fundPositionMark.findMany({
      where: { asOf: { gte: from } },
      select: { primaryIndustry: true, evEbitdaMark: true },
    }),
    prisma.researchDocument.groupBy({ by: ["primaryIndustry", "category"], _count: { _all: true } }),
    prisma.marketDataPoint.groupBy({
      by: ["primaryIndustry"],
      where: { asOf: { gte: from } },
      _count: { _all: true },
    }),
    prisma.dropboxSyncRun.findFirst({ orderBy: { startedAt: "desc" } }),
  ]);

  const industries = PRIMARY_INDUSTRIES.map((p) => {
    const c = comps.filter((x) => x.primaryIndustry === p);
    const d = deals.filter((x) => x.primaryIndustry === p);
    const m = marks.filter((x) => x.primaryIndustry === p);
    const multiples = [
      ...c.map((x) => x.evEbitda ?? ratio(x.enterpriseValue, x.ebitda)),
      ...d.map((x) => ratio(x.enterpriseValue, x.ebitda)),
    ];
    return {
      name: p,
      secondaryCount: INDUSTRY_TAXONOMY[p].length,
      comps: c.length,
      crmDeals: d.length,
      marks: m.length,
      reports: docs
        .filter((x) => x.primaryIndustry === p && x.category === "MARKET_REPORT")
        .reduce((a, x) => a + x._count._all, 0),
      documents: docs.filter((x) => x.primaryIndustry === p).reduce((a, x) => a + x._count._all, 0),
      dataPoints: points.find((x) => x.primaryIndustry === p)?._count._all ?? 0,
      medianEvEbitda: median(multiples),
      medianMark: median(m.map((x) => x.evEbitdaMark)),
      medianLeverage: median(c.map((x) => x.totalLeverage)),
    };
  });

  const totals = {
    comps: comps.length,
    crmDeals: deals.length,
    marks: marks.length,
    documents: docs.reduce((a, x) => a + x._count._all, 0),
    untaggedDocuments: docs.filter((x) => !x.primaryIndustry).reduce((a, x) => a + x._count._all, 0),
  };

  return { industries, totals, lastSync };
}

export type DocumentFilter = Prisma.ResearchDocumentWhereInput;
