// Houlihan Lokey publishes its sector research as "Market Update" series under
// https://hl.com/insights/<series-slug>/ . Each series page carries the latest
// issue plus a "Past Issues" list. The CRM's primary/secondary industries are
// HL's own coverage taxonomy, so each secondary maps to one series where HL
// publishes one.
//
// VERIFIED: only the slugs below marked `verified: true` were confirmed to
// exist (via web search results pointing at hl.com, Dec 2026). hl.com sits
// behind bot protection, so the rest could not be checked from the build
// environment. `scripts/hl-reports.ts` discovers the remaining series from the
// hl.com/insights listing when run from a machine that can load hl.com, and
// prints any secondary it still cannot map. Do not add a slug here unless you
// have opened the page.

export const HL_BASE = "https://hl.com";
export const HL_INSIGHTS = `${HL_BASE}/insights/`;

// HL industry coverage pages. VERIFIED: loaded in a browser from hl.com/industries/
// on 2026-12-16; slugs match the CRM primary industries one for one.
export const HL_INDUSTRY_PAGES: Record<string, string> = {
  "Business Services": `${HL_BASE}/industries/business-services/`,
  Consumer: `${HL_BASE}/industries/consumer/`,
  Energy: `${HL_BASE}/industries/energy/`,
  "Financial Services": `${HL_BASE}/industries/financial-services/`,
  FinTech: `${HL_BASE}/industries/fintech/`,
  Healthcare: `${HL_BASE}/industries/healthcare/`,
  Industrials: `${HL_BASE}/industries/industrials/`,
  Infrastructure: `${HL_BASE}/industries/infrastructure/`,
  "Real Estate, Lodging, and Leisure": `${HL_BASE}/industries/real-estate-lodging-and-leisure/`,
  Technology: `${HL_BASE}/industries/technology/`,
};

export type HlSeries = {
  slug: string;
  title: string;
  verified: boolean;
  // taxonomy coverage: [primary, secondary | null]
  maps: [string, string | null][];
};

export const HL_SERIES: HlSeries[] = [
  {
    slug: "engineering-industrial-and-infrastructure-services-market-updates",
    title: "Engineering, Industrial, and Infrastructure Services Market Updates",
    verified: true,
    maps: [
      ["Business Services", "Engineering and Infrastructure"],
      ["Infrastructure", null],
    ],
  },
  {
    slug: "specialty-consulting-risk-market-highlights",
    title: "Specialty Consulting & Risk Market Highlights",
    verified: true,
    maps: [["Business Services", "Specialty Consulting and Risk Services"]],
  },
  {
    slug: "financial-information-data-analytics-market-updates",
    title: "Financial Information, Data & Analytics Market Updates",
    verified: true,
    maps: [["FinTech", "Financial Information and Analytics"]],
  },
  {
    slug: "asset-and-wealth-management-market-updates",
    title: "Asset and Wealth Management Market Update",
    verified: true,
    maps: [["Financial Services", "Asset and Wealth Management"]],
  },
  {
    slug: "human-capital-management-market-updates",
    title: "Human Capital Management Market Updates",
    verified: true,
    maps: [
      ["Technology", "Human Capital Management"],
      ["Business Services", "HCM Services"],
    ],
  },
];

export function hlSeriesFor(primary: string, secondary: string | null): HlSeries[] {
  return HL_SERIES.filter((s) =>
    s.maps.some(([p, sec]) => p === primary && (secondary === null || sec === null || sec === secondary))
  );
}

export function hlSeriesUrl(slug: string) {
  return `${HL_INSIGHTS}${slug}/`;
}
