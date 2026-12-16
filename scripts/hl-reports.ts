/**
 * Houlihan Lokey market report ingestion.
 *
 *   npm run market:hl            # download + file + index (last 5 years)
 *   npm run market:hl -- --dry   # list what it would do, change nothing
 *   npm run market:hl -- --discover   # list HL "Market Update" series not yet mapped in lib/hl-coverage.ts
 *
 * For each series in lib/hl-coverage.ts it reads the series page on hl.com,
 * collects the current and past-issue report links (PDFs), keeps those dated
 * within the last 5 years, and for each one:
 *   1. uploads the PDF to Dropbox at
 *      /Active Opps/Database/01 - Market Reports/Houlihan Lokey/<Primary>/[<Secondary>/]<Period> - <Title>.pdf
 *      (add-only: an existing file is left untouched and skipped)
 *   2. indexes it in research_documents with the hl.com source URL.
 *
 * Requires DATABASE_URL and the DROPBOX_* variables (see README). hl.com sits
 * behind bot protection (Incapsula). If it answers with a challenge page
 * instead of content, the script stops and says so; it does not try to get
 * around it. In that case download the reports in a browser, drop them into
 * the Dropbox folders above, and run a sync from the Report library page.
 */
import { PrismaClient } from "@prisma/client";
import { HL_BASE, HL_INSIGHTS, HL_SERIES, hlSeriesUrl } from "../lib/hl-coverage";
import { parsePeriod } from "../lib/market-intel";
import { DATABASE_ROOT, dropboxConfigured, ensureFolder, uploadNewFile } from "../lib/dropbox";

const prisma = new PrismaClient();
const DRY = process.argv.includes("--dry");
const DISCOVER = process.argv.includes("--discover");
const YEARS = 5;
const UA = "GodwinCapital-MarketIntel/1.0 (research library)";

class BlockedError extends Error {}

async function get(url: string): Promise<Response> {
  const res = await fetch(url, { headers: { "User-Agent": UA, Accept: "text/html,application/pdf" }, redirect: "follow" });
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  return res;
}

async function getHtml(url: string): Promise<string> {
  const html = await (await get(url)).text();
  if (/_Incapsula_Resource|Request unsuccessful\. Incapsula/i.test(html) && html.length < 5000) {
    throw new BlockedError(
      `hl.com returned a bot-protection challenge for ${url}. Download the reports in a browser and drop them in Dropbox instead.`
    );
  }
  return html;
}

function absolute(href: string) {
  return href.startsWith("http") ? href : new URL(href, HL_BASE).toString();
}

function stripTags(s: string) {
  return s.replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&").replace(/&#39;|&rsquo;/g, "'").replace(/\s+/g, " ").trim();
}

type Issue = { url: string; label: string; period: string | null; periodEnd: Date | null };

/** Collects PDF links and links to dated issue pages from a series page. */
function extractIssues(html: string): { pdfs: Issue[]; pages: string[] } {
  const pdfs: Issue[] = [];
  const pages = new Set<string>();
  const re = /<a\b[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html))) {
    const href = absolute(m[1]);
    const label = stripTags(m[2]);
    if (/\.pdf(\?|$)/i.test(href) || /-\/media\//i.test(href)) {
      const p = parsePeriod(`${label} ${decodeURIComponent(href)}`);
      pdfs.push({ url: href, label: label || decodeURIComponent(href.split("/").pop() ?? "report"), ...p });
    } else if (/hl\.com\/insights\/[^?#]+/i.test(href) && /market[- ]update|market[- ]highlights|past issue/i.test(href + label)) {
      pages.add(href.split("#")[0]);
    }
  }
  return { pdfs, pages: [...pages] };
}

function safeName(s: string) {
  return s.replace(/[\\/:*?"<>|]/g, "-").replace(/\s+/g, " ").trim().slice(0, 150);
}

async function discover() {
  const found = new Map<string, string>();
  for (let page = 1; page <= 40; page++) {
    const html = await getHtml(`${HL_INSIGHTS}?page=${page}`);
    const re = /<a\b[^>]*href="([^"]*\/insights\/([^"/?#]+)\/?)"[^>]*>([\s\S]*?)<\/a>/gi;
    let m: RegExpExecArray | null;
    let any = false;
    while ((m = re.exec(html))) {
      const title = stripTags(m[3]);
      if (/market update|market highlights|industry update/i.test(title)) {
        found.set(m[2], title);
        any = true;
      }
    }
    if (!any && page > 5) break;
  }
  const mapped = new Set(HL_SERIES.map((s) => s.slug));
  console.log("HL series not yet in lib/hl-coverage.ts:");
  for (const [slug, title] of found) if (!mapped.has(slug)) console.log(`  ${slug}  —  ${title}`);
}

async function main() {
  if (DISCOVER) return discover();
  if (!DRY && !dropboxConfigured()) throw new Error("Set DROPBOX_* variables first (see README).");

  const cutoff = new Date();
  cutoff.setFullYear(cutoff.getFullYear() - YEARS);
  let filed = 0;
  let skipped = 0;
  const undated: string[] = [];

  for (const series of HL_SERIES) {
    console.log(`\n# ${series.title}`);
    const html = await getHtml(hlSeriesUrl(series.slug));
    const first = extractIssues(html);
    const issues = [...first.pdfs];
    for (const p of first.pages.slice(0, 40)) {
      try {
        issues.push(...extractIssues(await getHtml(p)).pdfs);
      } catch (e) {
        if (e instanceof BlockedError) throw e;
        console.warn(`  could not read ${p}: ${e}`);
      }
    }
    const unique = [...new Map(issues.map((i) => [i.url, i])).values()];

    for (const issue of unique) {
      if (!issue.periodEnd) {
        undated.push(issue.url);
        continue;
      }
      if (issue.periodEnd < cutoff) continue;

      for (const [primary, secondary] of series.maps) {
        const folder = `${DATABASE_ROOT}/01 - Market Reports/Houlihan Lokey/${primary}${secondary ? `/${secondary}` : ""}`;
        const name = safeName(`${issue.period} - ${series.title}`) + ".pdf";
        const path = `${folder}/${name}`;
        const exists = await prisma.researchDocument.findFirst({ where: { sourceUrl: issue.url, primaryIndustry: primary, secondaryIndustry: secondary } });
        if (exists) {
          skipped++;
          continue;
        }
        console.log(`  ${DRY ? "[dry] " : ""}${issue.period}  ->  ${path}`);
        if (DRY) continue;

        await ensureFolder(folder);
        const bytes = new Uint8Array(await (await get(issue.url)).arrayBuffer());
        const up = await uploadNewFile(path, bytes);
        if (up === "exists") {
          console.log("    already in Dropbox, left as is");
        }
        await prisma.researchDocument.create({
          data: {
            category: "MARKET_REPORT",
            publisher: "Houlihan Lokey",
            title: `${issue.period} - ${series.title}`,
            primaryIndustry: primary,
            secondaryIndustry: secondary,
            period: issue.period,
            periodEnd: issue.periodEnd,
            sourceUrl: issue.url,
            dropboxPath: up === "exists" ? path : up.path_display,
            dropboxFileId: up === "exists" ? null : up.id,
            fileSize: bytes.byteLength,
          },
        });
        filed++;
      }
    }
  }

  console.log(`\nFiled ${filed}, skipped ${skipped} already indexed.`);
  if (undated.length) {
    console.log(`\n${undated.length} report links had no readable period in the link text or URL; not filed:`);
    undated.forEach((u) => console.log(`  ${u}`));
  }
}

main()
  .catch((e) => {
    console.error(e instanceof BlockedError ? `\nSTOPPED: ${e.message}` : e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
