// Field definitions for every editable Market Intel record. One spec drives
// the add/edit forms, the list columns, the filters and the CSV export, so a
// field added here shows up everywhere.
//
// Percent fields are stored as decimals (0.12) and shown / entered as
// percentage points (12) in forms.

import { MACRO_SERIES, MARKET_METRICS, SOURCE_KIND_LABELS } from "@/lib/market-intel";
import { TYPE_LABELS } from "@/lib/taxonomy";

export type FieldType = "text" | "textarea" | "number" | "percent" | "date" | "select" | "primary" | "secondary";
export type Unit = "x" | "$M" | "bps" | "yrs" | "%" | "";

export type FieldSpec = {
  name: string;
  label: string;
  type: FieldType;
  group: string;
  required?: boolean;
  unit?: Unit;
  options?: { value: string; label: string }[];
  hint?: string;
  wide?: boolean;
};

const DEAL_TYPE_OPTIONS = Object.entries(TYPE_LABELS).map(([value, label]) => ({ value, label }));
const SOURCE_KIND_OPTIONS = Object.entries(SOURCE_KIND_LABELS).map(([value, label]) => ({ value, label }));
const METRIC_OPTIONS = Object.entries(MARKET_METRICS).map(([value, m]) => ({ value, label: `${m.group}: ${m.label} (${m.unit})` }));
const SERIES_OPTIONS = Object.entries(MACRO_SERIES).map(([value, m]) => ({ value, label: `${m.label} (${m.unit})` }));

export const RECORD_KINDS = {
  comps: {
    label: "Priced Deals & Comps",
    singular: "Priced deal / comp",
    description: "Co-invest offers, independent sponsor deals, bank processes and closed comps. CRM pipeline deals are included automatically on industry pages.",
    titleField: "targetName",
    dateField: "announcedAt",
    hasIndustry: true,
    filters: ["dealType", "sourceKind"],
    listColumns: ["announcedAt", "targetName", "secondaryIndustry", "dealType", "sourceKind", "enterpriseValue", "ebitda", "evEbitda", "ebitdaMargin", "totalLeverage", "equityContribution", "debtSpreadBps", "targetGrossIrr"],
    fields: [
      { name: "targetName", label: "Target", type: "text", group: "Deal", required: true },
      { name: "acquirer", label: "Acquirer / Sponsor", type: "text", group: "Deal" },
      { name: "announcedAt", label: "Date", type: "date", group: "Deal", required: true, hint: "Announced, received or priced" },
      { name: "dealType", label: "Deal type", type: "select", group: "Deal", options: DEAL_TYPE_OPTIONS },
      { name: "primaryIndustry", label: "Primary industry", type: "primary", group: "Deal", required: true },
      { name: "secondaryIndustry", label: "Secondary industry", type: "secondary", group: "Deal" },
      { name: "sourceKind", label: "Source kind", type: "select", group: "Source", options: SOURCE_KIND_OPTIONS, required: true },
      { name: "sourceName", label: "Source name", type: "text", group: "Source", hint: "Sponsor, bank or report" },
      { name: "citation", label: "Citation", type: "text", group: "Source", hint: "Document and page", wide: true },
      { name: "enterpriseValue", label: "Enterprise value", type: "number", unit: "$M", group: "Size & valuation" },
      { name: "equityValue", label: "Equity value", type: "number", unit: "$M", group: "Size & valuation" },
      { name: "revenue", label: "LTM revenue", type: "number", unit: "$M", group: "Size & valuation" },
      { name: "ebitda", label: "LTM adj. EBITDA", type: "number", unit: "$M", group: "Size & valuation" },
      { name: "evEbitda", label: "EV / EBITDA", type: "number", unit: "x", group: "Size & valuation", hint: "Blank = EV / EBITDA" },
      { name: "evRevenue", label: "EV / revenue", type: "number", unit: "x", group: "Size & valuation", hint: "Blank = EV / revenue" },
      { name: "revenueGrowth", label: "Revenue growth", type: "percent", unit: "%", group: "Operating profile" },
      { name: "ebitdaGrowth", label: "EBITDA growth", type: "percent", unit: "%", group: "Operating profile" },
      { name: "ebitdaMargin", label: "EBITDA margin", type: "percent", unit: "%", group: "Operating profile", hint: "Blank = EBITDA / revenue" },
      { name: "fcfConversion", label: "FCF conversion", type: "percent", unit: "%", group: "Operating profile", hint: "(EBITDA − capex) / EBITDA" },
      { name: "recurringRevenuePct", label: "Recurring revenue", type: "percent", unit: "%", group: "Operating profile" },
      { name: "topCustomerPct", label: "Top customer", type: "percent", unit: "%", group: "Operating profile" },
      { name: "totalLeverage", label: "Total leverage", type: "number", unit: "x", group: "Capital structure" },
      { name: "seniorLeverage", label: "Senior leverage", type: "number", unit: "x", group: "Capital structure" },
      { name: "equityContribution", label: "Equity contribution", type: "percent", unit: "%", group: "Capital structure" },
      { name: "interestCoverage", label: "Interest coverage", type: "number", unit: "x", group: "Capital structure" },
      { name: "debtSpreadBps", label: "Spread over SOFR", type: "number", unit: "bps", group: "Capital structure" },
      { name: "debtCoupon", label: "All-in coupon", type: "percent", unit: "%", group: "Capital structure" },
      { name: "debtOidPct", label: "OID / fees", type: "percent", unit: "%", group: "Capital structure" },
      { name: "ownershipPct", label: "Stake acquired", type: "percent", unit: "%", group: "Ownership & returns" },
      { name: "targetGrossIrr", label: "Underwritten gross IRR", type: "percent", unit: "%", group: "Ownership & returns" },
      { name: "targetGrossMoic", label: "Underwritten gross MOIC", type: "number", unit: "x", group: "Ownership & returns" },
      { name: "holdYears", label: "Hold period", type: "number", unit: "yrs", group: "Ownership & returns" },
      { name: "notes", label: "Notes", type: "textarea", group: "Notes", wide: true },
    ] as FieldSpec[],
  },
  marks: {
    label: "LP Marks",
    singular: "LP mark",
    description: "Portfolio company marks from fund quarterly statements (LP look-through).",
    titleField: "companyName",
    dateField: "asOf",
    hasIndustry: true,
    filters: ["manager", "fundName"],
    listColumns: ["asOf", "companyName", "fundName", "manager", "secondaryIndustry", "cost", "fairValue", "grossMoic", "entryEvEbitda", "evEbitdaMark", "netLeverage", "ebitdaGrowth"],
    fields: [
      { name: "companyName", label: "Company", type: "text", group: "Position", required: true },
      { name: "fundName", label: "Fund", type: "text", group: "Position", required: true },
      { name: "manager", label: "Manager", type: "text", group: "Position", required: true },
      { name: "asOf", label: "As of", type: "date", group: "Position", required: true, hint: "Statement date" },
      { name: "investmentDate", label: "Investment date", type: "date", group: "Position" },
      { name: "primaryIndustry", label: "Primary industry", type: "primary", group: "Position", required: true },
      { name: "secondaryIndustry", label: "Secondary industry", type: "secondary", group: "Position" },
      { name: "citation", label: "Citation", type: "text", group: "Position", hint: "Statement and page", wide: true },
      { name: "cost", label: "Cost", type: "number", unit: "$M", group: "Value" },
      { name: "fairValue", label: "Fair value", type: "number", unit: "$M", group: "Value" },
      { name: "grossMoic", label: "Gross MOIC", type: "number", unit: "x", group: "Value", hint: "Blank = FV / cost" },
      { name: "grossIrr", label: "Gross IRR", type: "percent", unit: "%", group: "Value" },
      { name: "entryEvEbitda", label: "Entry EV / EBITDA", type: "number", unit: "x", group: "Valuation" },
      { name: "evEbitdaMark", label: "Mark EV / EBITDA", type: "number", unit: "x", group: "Valuation" },
      { name: "revenue", label: "LTM revenue", type: "number", unit: "$M", group: "Operating" },
      { name: "ebitda", label: "LTM EBITDA", type: "number", unit: "$M", group: "Operating" },
      { name: "ebitdaMargin", label: "EBITDA margin", type: "percent", unit: "%", group: "Operating" },
      { name: "netLeverage", label: "Net leverage", type: "number", unit: "x", group: "Operating" },
      { name: "revenueGrowth", label: "Revenue growth", type: "percent", unit: "%", group: "Operating" },
      { name: "ebitdaGrowth", label: "EBITDA growth", type: "percent", unit: "%", group: "Operating" },
      { name: "notes", label: "Notes", type: "textarea", group: "Notes", wide: true },
    ] as FieldSpec[],
  },
  datapoints: {
    label: "Report Data",
    singular: "Report data point",
    description: "Figures pulled from bank market reports: median multiples, deal counts, leverage, spreads.",
    titleField: "metric",
    dateField: "asOf",
    hasIndustry: true,
    filters: ["metric", "sourceKind"],
    listColumns: ["asOf", "metric", "value", "secondaryIndustry", "sourceName", "citation"],
    fields: [
      { name: "metric", label: "Metric", type: "select", group: "Figure", required: true, options: METRIC_OPTIONS, wide: true },
      { name: "value", label: "Value", type: "number", group: "Figure", required: true, hint: "In the metric's unit" },
      { name: "asOf", label: "As of", type: "date", group: "Figure", required: true, hint: "Period the figure covers" },
      { name: "primaryIndustry", label: "Primary industry", type: "primary", group: "Figure", required: true },
      { name: "secondaryIndustry", label: "Secondary industry", type: "secondary", group: "Figure" },
      { name: "sourceKind", label: "Source kind", type: "select", group: "Source", options: SOURCE_KIND_OPTIONS, required: true },
      { name: "sourceName", label: "Source name", type: "text", group: "Source", required: true, hint: "e.g. Houlihan Lokey Q3 2026 Healthcare" },
      { name: "citation", label: "Citation", type: "text", group: "Source", hint: "Page / chart" },
      { name: "documentId", label: "Linked report", type: "select", group: "Source", options: [] },
      { name: "notes", label: "Notes", type: "textarea", group: "Notes", wide: true },
    ] as FieldSpec[],
  },
  macro: {
    label: "Macro",
    singular: "Macro observation",
    description: "Dated observations for rates, spreads, inflation and market indices.",
    titleField: "series",
    dateField: "date",
    hasIndustry: false,
    filters: ["series"],
    listColumns: ["date", "series", "value", "source"],
    fields: [
      { name: "series", label: "Series", type: "select", group: "Observation", required: true, options: SERIES_OPTIONS },
      { name: "date", label: "Date", type: "date", group: "Observation", required: true },
      { name: "value", label: "Value", type: "number", group: "Observation", required: true, hint: "In the series' unit" },
      { name: "source", label: "Source", type: "text", group: "Observation", hint: "e.g. FRED, Bloomberg" },
    ] as FieldSpec[],
  },
} as const;

export type RecordKind = keyof typeof RECORD_KINDS;
export const RECORD_KIND_KEYS = Object.keys(RECORD_KINDS) as RecordKind[];

export function isRecordKind(v: string): v is RecordKind {
  return v in RECORD_KINDS;
}

export function fieldsOf(kind: RecordKind): FieldSpec[] {
  return RECORD_KINDS[kind].fields as FieldSpec[];
}

export function fieldOf(kind: RecordKind, name: string): FieldSpec | undefined {
  return fieldsOf(kind).find((f) => f.name === name);
}

/** Display a stored value for a field (list cells, CSV, summaries). */
export function formatFieldValue(f: FieldSpec, v: unknown, row?: Record<string, unknown>): string {
  if (v === null || v === undefined || v === "") return "—";
  if (f.type === "date") return (v instanceof Date ? v : new Date(String(v))).toISOString().slice(0, 10);
  if (f.type === "percent") return `${(Number(v) * 100).toFixed(1)}%`;
  if (f.type === "select") {
    const hit = f.options?.find((o) => o.value === v);
    if (f.name === "metric") return MARKET_METRICS[String(v)]?.label ?? String(v);
    if (f.name === "series") return MACRO_SERIES[String(v)]?.label ?? String(v);
    return hit?.label ?? String(v);
  }
  if (f.type === "number") {
    const n = Number(v);
    let unit = f.unit;
    if (f.name === "value" && row?.metric) unit = (MARKET_METRICS[String(row.metric)]?.unit as Unit) ?? "";
    if (f.name === "value" && row?.series) unit = (MACRO_SERIES[String(row.series)]?.unit as Unit) ?? "";
    switch (unit) {
      case "x":
        return `${n.toFixed(1)}x`;
      case "$M":
        return `$${n.toLocaleString("en-US", { maximumFractionDigits: 1 })}M`;
      case "bps":
        return `${Math.round(n)} bps`;
      case "yrs":
        return `${n.toFixed(1)} yrs`;
      case "%":
        return `${n.toLocaleString("en-US", { maximumFractionDigits: 2 })}%`;
      default:
        return n.toLocaleString("en-US", { maximumFractionDigits: 2 });
    }
  }
  return String(v);
}

/** Value for an <input> default: percent fields as percentage points, dates as yyyy-mm-dd. */
export function inputValue(f: FieldSpec, v: unknown): string {
  if (v === null || v === undefined) return "";
  if (f.type === "date") return (v instanceof Date ? v : new Date(String(v))).toISOString().slice(0, 10);
  if (f.type === "percent") return String(Math.round(Number(v) * 100 * 1e6) / 1e6);
  return String(v);
}

/** Fills derived comp figures the same way the industry views do. */
export function deriveComp<T extends Record<string, unknown>>(c: T): T {
  const n = (k: string) => (typeof c[k] === "number" ? (c[k] as number) : null);
  const ratio = (a: number | null, b: number | null) => (a != null && b != null && b > 0 ? a / b : null);
  return {
    ...c,
    evEbitda: n("evEbitda") ?? ratio(n("enterpriseValue"), n("ebitda")),
    evRevenue: n("evRevenue") ?? ratio(n("enterpriseValue"), n("revenue")),
    ebitdaMargin: n("ebitdaMargin") ?? ratio(n("ebitda"), n("revenue")),
  };
}

export function deriveMark<T extends Record<string, unknown>>(m: T): T {
  const n = (k: string) => (typeof m[k] === "number" ? (m[k] as number) : null);
  const ratio = (a: number | null, b: number | null) => (a != null && b != null && b > 0 ? a / b : null);
  return {
    ...m,
    grossMoic: n("grossMoic") ?? ratio(n("fairValue"), n("cost")),
    ebitdaMargin: n("ebitdaMargin") ?? ratio(n("ebitda"), n("revenue")),
  };
}
