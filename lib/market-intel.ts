import type { DataSourceKind, DocumentCategory } from "@prisma/client";
import { INDUSTRY_TAXONOMY, PRIMARY_INDUSTRIES } from "@/lib/taxonomy";

// ---------------------------------------------------------------------------
// Time windows for the industry view toggle
// ---------------------------------------------------------------------------

export const RANGE_OPTIONS = [
  { key: "3M", label: "3M", months: 3 },
  { key: "6M", label: "6M", months: 6 },
  { key: "9M", label: "9M", months: 9 },
  { key: "12M", label: "12M", months: 12 },
  { key: "2Y", label: "2Y", months: 24 },
  { key: "3Y", label: "3Y", months: 36 },
  { key: "5Y", label: "5Y", months: 60 },
] as const;

export type RangeKey = (typeof RANGE_OPTIONS)[number]["key"];
export const DEFAULT_RANGE: RangeKey = "12M";

export function parseRange(value: string | undefined | null): RangeKey {
  const hit = RANGE_OPTIONS.find((r) => r.key === value);
  return hit ? hit.key : DEFAULT_RANGE;
}

export function rangeStart(range: RangeKey, now = new Date()): Date {
  const months = RANGE_OPTIONS.find((r) => r.key === range)!.months;
  const d = new Date(now);
  d.setMonth(d.getMonth() - months);
  return d;
}

// ---------------------------------------------------------------------------
// Metrics captured from market reports / statements
// ---------------------------------------------------------------------------

export const MARKET_METRICS: Record<string, { label: string; unit: string; group: string }> = {
  // Valuation
  EV_EBITDA_MEDIAN: { label: "M&A EV / EBITDA (median)", unit: "x", group: "Valuation" },
  EV_REVENUE_MEDIAN: { label: "M&A EV / Revenue (median)", unit: "x", group: "Valuation" },
  LBO_PURCHASE_MULTIPLE: { label: "LBO purchase multiple", unit: "x", group: "Valuation" },
  PUBLIC_EV_EBITDA: { label: "Public comps EV / NTM EBITDA", unit: "x", group: "Valuation" },
  PUBLIC_EV_REVENUE: { label: "Public comps EV / NTM Revenue", unit: "x", group: "Valuation" },
  // Deal activity
  DEAL_VOLUME: { label: "M&A deal count", unit: "#", group: "Activity" },
  DEAL_VALUE: { label: "M&A deal value", unit: "$B", group: "Activity" },
  MEDIAN_DEAL_SIZE: { label: "Median deal size (EV)", unit: "$M", group: "Activity" },
  PE_SHARE_OF_DEALS: { label: "PE share of deals", unit: "%", group: "Activity" },
  // Capital structure
  TOTAL_LEVERAGE: { label: "Total leverage (LBO)", unit: "x", group: "Capital structure" },
  SENIOR_LEVERAGE: { label: "Senior leverage (LBO)", unit: "x", group: "Capital structure" },
  EQUITY_CONTRIBUTION: { label: "Equity contribution (LBO)", unit: "%", group: "Capital structure" },
  LOAN_SPREAD: { label: "Loan spread over SOFR", unit: "bps", group: "Capital structure" },
  INTEREST_COVERAGE: { label: "Interest coverage", unit: "x", group: "Capital structure" },
  // Operating
  REVENUE_GROWTH: { label: "Revenue growth (median)", unit: "%", group: "Operating" },
  EBITDA_GROWTH: { label: "EBITDA growth (median)", unit: "%", group: "Operating" },
  EBITDA_MARGIN: { label: "EBITDA margin (median)", unit: "%", group: "Operating" },
  // Public markets
  INDEX_RETURN_QTD: { label: "Sector index return (QTD)", unit: "%", group: "Public markets" },
  INDEX_RETURN_LTM: { label: "Sector index return (LTM)", unit: "%", group: "Public markets" },
};

export function metricLabel(key: string) {
  return MARKET_METRICS[key]?.label ?? key;
}

// ---------------------------------------------------------------------------
// Macro series. Values are loaded by import; nothing is pre-filled.
// ---------------------------------------------------------------------------

export const MACRO_SERIES: Record<string, { label: string; unit: string }> = {
  UST_10Y: { label: "10Y Treasury yield", unit: "%" },
  UST_2Y: { label: "2Y Treasury yield", unit: "%" },
  SOFR: { label: "SOFR", unit: "%" },
  FED_FUNDS: { label: "Fed funds (upper)", unit: "%" },
  HY_SPREAD: { label: "HY OAS spread", unit: "bps" },
  LEV_LOAN_YIELD: { label: "Leveraged loan yield", unit: "%" },
  CPI_YOY: { label: "CPI YoY", unit: "%" },
  GDP_GROWTH: { label: "Real GDP growth (QoQ ann.)", unit: "%" },
  ISM_MFG: { label: "ISM Manufacturing PMI", unit: "idx" },
  SP500: { label: "S&P 500", unit: "idx" },
  VIX: { label: "VIX", unit: "idx" },
};

export function macroLabel(key: string) {
  return MACRO_SERIES[key]?.label ?? key;
}

// ---------------------------------------------------------------------------
// Labels
// ---------------------------------------------------------------------------

export const SOURCE_KIND_LABELS: Record<DataSourceKind, string> = {
  MARKET_REPORT: "Market Report",
  LP_STATEMENT: "LP Statement",
  DIRECT_DEAL: "Direct Deal",
  CO_INVEST: "Co-Invest",
  BANK_PROCESS: "Bank Process",
  PUBLIC_COMPS: "Public Comps",
  MACRO: "Macro",
  OTHER: "Other",
};

export const CATEGORY_LABELS: Record<DocumentCategory, string> = {
  MARKET_REPORT: "Market Report",
  FUND_LP: "Fund / LP",
  DEAL: "Deal",
  MACRO: "Macro",
  TEMPLATE: "Template",
  OTHER: "Other",
};

// ---------------------------------------------------------------------------
// Industry slugs (URL-safe) <-> taxonomy names
// ---------------------------------------------------------------------------

export function slugify(name: string) {
  return name
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function primaryFromSlug(slug: string): string | null {
  return PRIMARY_INDUSTRIES.find((p) => slugify(p) === slug) ?? null;
}

export function secondaryFromSlug(primary: string, slug: string | undefined | null): string | null {
  if (!slug) return null;
  return INDUSTRY_TAXONOMY[primary]?.find((s) => slugify(s) === slug) ?? null;
}

/** Case/punctuation-insensitive match of free text to a taxonomy name. */
export function matchPrimary(value: string | null | undefined): string | null {
  if (!value) return null;
  const s = slugify(value);
  return PRIMARY_INDUSTRIES.find((p) => slugify(p) === s) ?? null;
}

export function matchSecondary(primary: string | null, value: string | null | undefined): string | null {
  if (!primary || !value) return null;
  const s = slugify(value);
  return INDUSTRY_TAXONOMY[primary]?.find((x) => slugify(x) === s) ?? null;
}

// ---------------------------------------------------------------------------
// Dropbox folder layout. Mirrors /Active Opps/Database on the firm Dropbox.
//   01 - Market Reports/<Publisher>/<Primary>/[<Secondary>/]<file>
//   02 - Fund and LP Data/...       -> FUND_LP
//   03 - Direct and Co-Invest Deals -> DEAL
//   04 - Macro and Market Data      -> MACRO
//   05 - Import Templates           -> TEMPLATE
// Any folder level that matches a primary/secondary industry name tags the file.
// ---------------------------------------------------------------------------

export const DROPBOX_TOP_FOLDERS: Record<string, DocumentCategory> = {
  "01 - market reports": "MARKET_REPORT",
  "02 - fund and lp data": "FUND_LP",
  "03 - direct and co-invest deals": "DEAL",
  "04 - macro and market data": "MACRO",
  "05 - import templates": "TEMPLATE",
};

export type ClassifiedPath = {
  category: DocumentCategory;
  publisher: string | null;
  primaryIndustry: string | null;
  secondaryIndustry: string | null;
  title: string;
  period: string | null;
  periodEnd: Date | null;
};

/** `relPath` is relative to the Database root, e.g. "01 - Market Reports/Houlihan Lokey/Healthcare/Q3 2026 - Healthcare Market Update.pdf". */
export function classifyDropboxPath(relPath: string): ClassifiedPath {
  const parts = relPath.split("/").filter(Boolean);
  const fileName = parts[parts.length - 1] ?? relPath;
  const folders = parts.slice(0, -1);
  const category = DROPBOX_TOP_FOLDERS[(folders[0] ?? "").toLowerCase()] ?? "OTHER";

  let publisher: string | null = null;
  if (category === "MARKET_REPORT" && folders[1]) publisher = folders[1];

  let primaryIndustry: string | null = null;
  let secondaryIndustry: string | null = null;
  for (const f of folders.slice(1)) {
    if (!primaryIndustry) {
      const p = matchPrimary(f);
      if (p) {
        primaryIndustry = p;
        continue;
      }
    } else if (!secondaryIndustry) {
      const s = matchSecondary(primaryIndustry, f);
      if (s) secondaryIndustry = s;
    }
  }

  const title = fileName.replace(/\.[a-z0-9]+$/i, "");
  const { period, periodEnd } = parsePeriod(title);
  return { category, publisher, primaryIndustry, secondaryIndustry, title, period, periodEnd };
}

const SEASON_END: Record<string, [number, number]> = {
  // month index (0-based) and day of the period end
  winter: [2, 31],
  spring: [5, 30],
  summer: [8, 30],
  fall: [11, 31],
  autumn: [11, 31],
};

/**
 * Reads a reporting period out of a file name. Accepts "Q3 2026", "2026 Q3",
 * "3Q26", "Q3-26", "Summer 2025", "2025-09" and "September 2025". Returns
 * nulls when no period is found; never guesses.
 */
export function parsePeriod(text: string): { period: string | null; periodEnd: Date | null } {
  const t = text.replace(/_/g, " ");
  const qEnd = (q: number, y: number) => new Date(Date.UTC(y, q * 3, 0));
  const fullYear = (y: string) => (y.length === 2 ? 2000 + Number(y) : Number(y));

  let m = t.match(/\bQ([1-4])[\s\-']*((?:19|20)?\d{2})\b/i);
  if (m) {
    const q = Number(m[1]);
    const y = fullYear(m[2]);
    return { period: `Q${q} ${y}`, periodEnd: qEnd(q, y) };
  }
  m = t.match(/\b((?:19|20)\d{2})[\s\-]*Q([1-4])\b/i);
  if (m) {
    const q = Number(m[2]);
    const y = Number(m[1]);
    return { period: `Q${q} ${y}`, periodEnd: qEnd(q, y) };
  }
  m = t.match(/\b([1-4])Q[\s\-']*((?:19|20)?\d{2})\b/i);
  if (m) {
    const q = Number(m[1]);
    const y = fullYear(m[2]);
    return { period: `Q${q} ${y}`, periodEnd: qEnd(q, y) };
  }
  m = t.match(/\b(winter|spring|summer|fall|autumn)\s+((?:19|20)\d{2})\b/i);
  if (m) {
    const [mo, day] = SEASON_END[m[1].toLowerCase()];
    const y = Number(m[2]);
    const label = m[1][0].toUpperCase() + m[1].slice(1).toLowerCase();
    return { period: `${label} ${y}`, periodEnd: new Date(Date.UTC(y, mo, day)) };
  }
  const months = [
    "january", "february", "march", "april", "may", "june",
    "july", "august", "september", "october", "november", "december",
  ];
  m = t.match(/\b(january|february|march|april|may|june|july|august|september|october|november|december)\s+((?:19|20)\d{2})\b/i);
  if (m) {
    const mo = months.indexOf(m[1].toLowerCase());
    const y = Number(m[2]);
    return {
      period: `${m[1][0].toUpperCase()}${m[1].slice(1, 3).toLowerCase()} ${y}`,
      periodEnd: new Date(Date.UTC(y, mo + 1, 0)),
    };
  }
  m = t.match(/\b((?:19|20)\d{2})[\-.](0[1-9]|1[0-2])\b/);
  if (m) {
    const y = Number(m[1]);
    const mo = Number(m[2]) - 1;
    return { period: `${months[mo].slice(0, 3).replace(/^./, (c) => c.toUpperCase())} ${y}`, periodEnd: new Date(Date.UTC(y, mo + 1, 0)) };
  }
  return { period: null, periodEnd: null };
}

// ---------------------------------------------------------------------------
// Stats helpers
// ---------------------------------------------------------------------------

export function median(values: (number | null | undefined)[]): number | null {
  const v = values.filter((x): x is number => typeof x === "number" && Number.isFinite(x)).sort((a, b) => a - b);
  if (!v.length) return null;
  const mid = Math.floor(v.length / 2);
  return v.length % 2 ? v[mid] : (v[mid - 1] + v[mid]) / 2;
}

export function quarterKey(d: Date): string {
  return `${d.getUTCFullYear()} Q${Math.floor(d.getUTCMonth() / 3) + 1}`;
}

/** Ordered list of quarter keys from `start` through `end`. */
export function quarterKeys(start: Date, end: Date): string[] {
  const keys: string[] = [];
  let y = start.getUTCFullYear();
  let q = Math.floor(start.getUTCMonth() / 3) + 1;
  const endY = end.getUTCFullYear();
  const endQ = Math.floor(end.getUTCMonth() / 3) + 1;
  while (y < endY || (y === endY && q <= endQ)) {
    keys.push(`${y} Q${q}`);
    q++;
    if (q > 4) {
      q = 1;
      y++;
    }
  }
  return keys;
}

export function monthKey(d: Date): string {
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

export function formatMultiple(v: number | null | undefined, digits = 1) {
  if (v === null || v === undefined || !Number.isFinite(v)) return "—";
  return `${v.toFixed(digits)}x`;
}

/** Link that opens a file (preview) or folder in the Dropbox web app. */
export function dropboxWebUrl(path: string | null | undefined, kind: "file" | "folder" = "file"): string | null {
  if (!path) return null;
  const enc = (p: string) => p.split("/").map(encodeURIComponent).join("/");
  if (kind === "folder") return `https://www.dropbox.com/home${enc(path)}`;
  const idx = path.lastIndexOf("/");
  return `https://www.dropbox.com/home${enc(path.slice(0, idx))}?preview=${encodeURIComponent(path.slice(idx + 1))}`;
}
