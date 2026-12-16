import type { DataSourceKind, DealType } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { MACRO_SERIES, MARKET_METRICS, matchPrimary, matchSecondary } from "@/lib/market-intel";
import { TYPE_MAP } from "@/lib/import-mappings";

// ---------------------------------------------------------------------------
// Column specs for each importable dataset. The same headers are used for the
// downloadable CSV templates, so a template filled in and dropped back in
// imports cleanly.
//
// Conventions
//   $ amounts are in $M.
//   Percent columns accept "12%", 0.12 or 12 (a plain number above 1 is read
//   as percentage points). Multiples are plain numbers (11.5 = 11.5x).
//   Industries must match the CRM taxonomy (lib/taxonomy.ts); rows that do not
//   are skipped and reported, never re-mapped by guess.
// ---------------------------------------------------------------------------

type ColType = "string" | "number" | "percent" | "date" | "dealType" | "sourceKind";
type Col = { header: string; field: string; type: ColType; required?: boolean };

export const IMPORT_KINDS = {
  comps: {
    label: "Priced deals / transaction comps",
    description:
      "Co-invest offers, independent sponsor deals, bank processes and closed comps from reports. One row per transaction.",
    columns: [
      { header: "Target", field: "targetName", type: "string", required: true },
      { header: "Acquirer / Sponsor", field: "acquirer", type: "string" },
      { header: "Date", field: "announcedAt", type: "date", required: true },
      { header: "Primary Industry", field: "primaryIndustry", type: "string", required: true },
      { header: "Secondary Industry", field: "secondaryIndustry", type: "string" },
      { header: "Deal Type", field: "dealType", type: "dealType" },
      { header: "Source Kind", field: "sourceKind", type: "sourceKind" },
      { header: "Source Name", field: "sourceName", type: "string" },
      { header: "Enterprise Value ($M)", field: "enterpriseValue", type: "number" },
      { header: "Equity Value ($M)", field: "equityValue", type: "number" },
      { header: "LTM Revenue ($M)", field: "revenue", type: "number" },
      { header: "LTM EBITDA ($M)", field: "ebitda", type: "number" },
      { header: "EV / EBITDA (x)", field: "evEbitda", type: "number" },
      { header: "EV / Revenue (x)", field: "evRevenue", type: "number" },
      { header: "Revenue Growth (%)", field: "revenueGrowth", type: "percent" },
      { header: "EBITDA Growth (%)", field: "ebitdaGrowth", type: "percent" },
      { header: "EBITDA Margin (%)", field: "ebitdaMargin", type: "percent" },
      { header: "FCF Conversion (%)", field: "fcfConversion", type: "percent" },
      { header: "Recurring Revenue (%)", field: "recurringRevenuePct", type: "percent" },
      { header: "Top Customer (%)", field: "topCustomerPct", type: "percent" },
      { header: "Total Leverage (x)", field: "totalLeverage", type: "number" },
      { header: "Senior Leverage (x)", field: "seniorLeverage", type: "number" },
      { header: "Equity Contribution (%)", field: "equityContribution", type: "percent" },
      { header: "Interest Coverage (x)", field: "interestCoverage", type: "number" },
      { header: "Debt Spread (bps)", field: "debtSpreadBps", type: "number" },
      { header: "Debt Coupon (%)", field: "debtCoupon", type: "percent" },
      { header: "OID / Fee (%)", field: "debtOidPct", type: "percent" },
      { header: "Ownership Acquired (%)", field: "ownershipPct", type: "percent" },
      { header: "Target Gross IRR (%)", field: "targetGrossIrr", type: "percent" },
      { header: "Target Gross MOIC (x)", field: "targetGrossMoic", type: "number" },
      { header: "Hold (yrs)", field: "holdYears", type: "number" },
      { header: "Citation", field: "citation", type: "string" },
      { header: "Notes", field: "notes", type: "string" },
    ] as Col[],
  },
  marks: {
    label: "LP look-through marks",
    description:
      "Portfolio company marks from fund quarterly reports. One row per company per quarter; re-importing the same fund/company/date updates it.",
    columns: [
      { header: "Manager", field: "manager", type: "string", required: true },
      { header: "Fund", field: "fundName", type: "string", required: true },
      { header: "Company", field: "companyName", type: "string", required: true },
      { header: "As Of", field: "asOf", type: "date", required: true },
      { header: "Primary Industry", field: "primaryIndustry", type: "string", required: true },
      { header: "Secondary Industry", field: "secondaryIndustry", type: "string" },
      { header: "Investment Date", field: "investmentDate", type: "date" },
      { header: "Cost ($M)", field: "cost", type: "number" },
      { header: "Fair Value ($M)", field: "fairValue", type: "number" },
      { header: "Gross MOIC (x)", field: "grossMoic", type: "number" },
      { header: "Gross IRR (%)", field: "grossIrr", type: "percent" },
      { header: "Entry EV / EBITDA (x)", field: "entryEvEbitda", type: "number" },
      { header: "Mark EV / EBITDA (x)", field: "evEbitdaMark", type: "number" },
      { header: "LTM Revenue ($M)", field: "revenue", type: "number" },
      { header: "LTM EBITDA ($M)", field: "ebitda", type: "number" },
      { header: "EBITDA Margin (%)", field: "ebitdaMargin", type: "percent" },
      { header: "Net Leverage (x)", field: "netLeverage", type: "number" },
      { header: "Revenue Growth (%)", field: "revenueGrowth", type: "percent" },
      { header: "EBITDA Growth (%)", field: "ebitdaGrowth", type: "percent" },
      { header: "Citation", field: "citation", type: "string" },
      { header: "Notes", field: "notes", type: "string" },
    ] as Col[],
  },
  datapoints: {
    label: "Market report data points",
    description: `Single figures pulled from a bank's market report (e.g. median EV/EBITDA, deal count). Metric must be one of: ${Object.keys(MARKET_METRICS).join(", ")}.`,
    columns: [
      { header: "Primary Industry", field: "primaryIndustry", type: "string", required: true },
      { header: "Secondary Industry", field: "secondaryIndustry", type: "string" },
      { header: "Metric", field: "metric", type: "string", required: true },
      { header: "Value", field: "value", type: "number", required: true },
      { header: "As Of", field: "asOf", type: "date", required: true },
      { header: "Source Kind", field: "sourceKind", type: "sourceKind" },
      { header: "Source Name", field: "sourceName", type: "string", required: true },
      { header: "Citation", field: "citation", type: "string" },
      { header: "Notes", field: "notes", type: "string" },
    ] as Col[],
  },
  macro: {
    label: "Macro series",
    description: `Dated observations for macro series. Series must be one of: ${Object.keys(MACRO_SERIES).join(", ")}. Re-importing the same series/date updates the value.`,
    columns: [
      { header: "Series", field: "series", type: "string", required: true },
      { header: "Date", field: "date", type: "date", required: true },
      { header: "Value", field: "value", type: "number", required: true },
      { header: "Source", field: "source", type: "string" },
    ] as Col[],
  },
} as const;

export type ImportKind = keyof typeof IMPORT_KINDS;

export function isImportKind(v: string): v is ImportKind {
  return v in IMPORT_KINDS;
}

export function templateCsv(kind: ImportKind) {
  return IMPORT_KINDS[kind].columns.map((c) => `"${c.header}"`).join(",") + "\n";
}

// ---------------------------------------------------------------------------
// Parsing
// ---------------------------------------------------------------------------

type Cell = string | number | boolean | Date | null | undefined;

const SOURCE_KIND_ALIASES: Record<string, DataSourceKind> = {
  "market report": "MARKET_REPORT",
  report: "MARKET_REPORT",
  "lp statement": "LP_STATEMENT",
  lp: "LP_STATEMENT",
  "direct deal": "DIRECT_DEAL",
  direct: "DIRECT_DEAL",
  "co-invest": "CO_INVEST",
  coinvest: "CO_INVEST",
  "co invest": "CO_INVEST",
  "independent sponsor": "CO_INVEST",
  "bank process": "BANK_PROCESS",
  bank: "BANK_PROCESS",
  "public comps": "PUBLIC_COMPS",
  public: "PUBLIC_COMPS",
  macro: "MACRO",
  other: "OTHER",
};

function str(v: Cell): string | null {
  if (v === null || v === undefined) return null;
  if (v instanceof Date) return v.toISOString();
  const s = String(v).trim();
  return s && s !== "-" && s.toLowerCase() !== "n/a" && s.toLowerCase() !== "nm" ? s : null;
}

function num(v: Cell): number | null {
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  const s = str(v);
  if (s === null) return null;
  const n = Number(s.replace(/[$,x\s]/gi, "").replace(/^\((.*)\)$/, "-$1"));
  return Number.isFinite(n) ? n : null;
}

function pct(v: Cell): number | null {
  if (typeof v === "string" && v.trim().endsWith("%")) {
    const n = num(v.trim().slice(0, -1));
    return n === null ? null : n / 100;
  }
  const n = num(v);
  if (n === null) return null;
  return Math.abs(n) > 1 ? n / 100 : n;
}

function date(v: Cell): Date | null {
  if (v instanceof Date) return Number.isNaN(v.getTime()) ? null : v;
  if (typeof v === "number") {
    // Excel serial date
    if (v > 20000 && v < 80000) return new Date(Math.round((v - 25569) * 86400 * 1000));
    return null;
  }
  const s = str(v);
  if (!s) return null;
  const q = s.match(/^Q([1-4])\s*'?\s*(\d{2,4})$/i) || s.match(/^(\d{4})\s*Q([1-4])$/i);
  if (q) {
    const [qq, yy] = s.toUpperCase().startsWith("Q") ? [Number(q[1]), q[2]] : [Number(q[2]), q[1]];
    const y = yy.length === 2 ? 2000 + Number(yy) : Number(yy);
    return new Date(Date.UTC(y, qq * 3, 0));
  }
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? null : d;
}

function findHeader(rows: Cell[][], kind: ImportKind) {
  const cols = IMPORT_KINDS[kind].columns;
  const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
  for (let i = 0; i < Math.min(rows.length, 30); i++) {
    const row = rows[i] ?? [];
    const idx: Record<string, number> = {};
    for (const c of cols) {
      const j = row.findIndex((cell) => typeof cell === "string" && norm(cell) === norm(c.header));
      if (j >= 0) idx[c.field] = j;
    }
    if (cols.filter((c) => c.required).every((c) => idx[c.field] !== undefined)) return { rowIndex: i, idx };
  }
  return null;
}

export type ImportResult = { created: number; updated: number; skipped: { row: number; reason: string }[] };

export async function importRows(kind: ImportKind, rows: Cell[][]): Promise<ImportResult> {
  const header = findHeader(rows, kind);
  if (!header) {
    const req = IMPORT_KINDS[kind].columns.filter((c) => c.required).map((c) => c.header);
    throw new Error(`Could not find a header row with the required columns: ${req.join(", ")}`);
  }
  const cols = IMPORT_KINDS[kind].columns;
  const result: ImportResult = { created: 0, updated: 0, skipped: [] };

  for (let r = header.rowIndex + 1; r < rows.length; r++) {
    const row = rows[r] ?? [];
    if (row.every((c) => str(c) === null)) continue;
    const rec: Record<string, unknown> = {};
    let error: string | null = null;

    for (const c of cols) {
      const j = header.idx[c.field];
      const raw = j === undefined ? null : row[j];
      let v: unknown = null;
      switch (c.type) {
        case "string":
          v = str(raw);
          break;
        case "number":
          v = num(raw);
          break;
        case "percent":
          v = pct(raw);
          break;
        case "date":
          v = date(raw);
          break;
        case "dealType": {
          const s = str(raw);
          v = s ? ((TYPE_MAP as Record<string, DealType>)[s] ?? null) : null;
          if (s && !v) error = `Unknown deal type "${s}"`;
          break;
        }
        case "sourceKind": {
          const s = str(raw);
          if (s) {
            const upper = s.toUpperCase().replace(/[\s-]+/g, "_");
            const valid = Object.values(SOURCE_KIND_ALIASES) as string[];
            v = SOURCE_KIND_ALIASES[s.toLowerCase()] ?? (valid.includes(upper) ? upper : null);
            if (!v) error = `Unknown source kind "${s}"`;
          }
          break;
        }
      }
      if (c.required && (v === null || v === undefined)) error = error ?? `Missing ${c.header}`;
      rec[c.field] = v;
    }

    if (!error && "primaryIndustry" in rec) {
      const p = matchPrimary(rec.primaryIndustry as string);
      if (!p) error = `Primary industry "${rec.primaryIndustry}" is not in the CRM taxonomy`;
      else {
        rec.primaryIndustry = p;
        if (rec.secondaryIndustry) {
          const s = matchSecondary(p, rec.secondaryIndustry as string);
          if (!s) error = `Secondary industry "${rec.secondaryIndustry}" is not under ${p}`;
          else rec.secondaryIndustry = s;
        }
      }
    }
    if (!error && kind === "datapoints" && !(String(rec.metric) in MARKET_METRICS)) {
      error = `Unknown metric "${rec.metric}"`;
    }
    if (!error && kind === "macro" && !(String(rec.series) in MACRO_SERIES)) {
      error = `Unknown macro series "${rec.series}"`;
    }
    if (error) {
      result.skipped.push({ row: r + 1, reason: error });
      continue;
    }

    try {
      if (kind === "comps") {
        await prisma.compTransaction.create({ data: rec as never });
        result.created++;
      } else if (kind === "datapoints") {
        await prisma.marketDataPoint.create({
          data: { ...(rec as object), unit: MARKET_METRICS[String(rec.metric)].unit } as never,
        });
        result.created++;
      } else if (kind === "marks") {
        const where = {
          fundName_companyName_asOf: {
            fundName: rec.fundName as string,
            companyName: rec.companyName as string,
            asOf: rec.asOf as Date,
          },
        };
        const exists = await prisma.fundPositionMark.findUnique({ where });
        await prisma.fundPositionMark.upsert({ where, create: rec as never, update: rec as never });
        if (exists) result.updated++;
        else result.created++;
      } else if (kind === "macro") {
        const where = { series_date: { series: rec.series as string, date: rec.date as Date } };
        const exists = await prisma.macroObservation.findUnique({ where });
        await prisma.macroObservation.upsert({ where, create: rec as never, update: rec as never });
        if (exists) result.updated++;
        else result.created++;
      }
    } catch (e) {
      result.skipped.push({ row: r + 1, reason: String(e).slice(0, 200) });
    }
  }
  return result;
}
