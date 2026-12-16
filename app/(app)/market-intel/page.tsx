import Link from "next/link";
import { Card, PageHeader, LinkButton } from "@/components/ui";
import { RangeToggle, fmtX, th, thR, td, tdR } from "@/components/market-intel-ui";
import { getOverview } from "@/lib/market-intel-data";
import { parseRange, slugify } from "@/lib/market-intel";
import { formatDate } from "@/lib/format";
import { Upload, FolderOpen } from "lucide-react";

export default async function MarketIntelPage({ searchParams }: { searchParams: Promise<{ range?: string }> }) {
  const { range: r } = await searchParams;
  const range = parseRange(r);
  const { industries, totals, lastSync } = await getOverview(range);

  return (
    <div>
      <PageHeader
        title="Market Intel"
        description="Industry comps database: our priced deals, CRM pipeline, LP look-through marks, bank market reports and macro, on one industry taxonomy."
        actions={
          <>
            <LinkButton href="/market-intel/library" variant="secondary">
              <FolderOpen size={16} /> Report library
            </LinkButton>
            <LinkButton href="/market-intel/import">
              <Upload size={16} /> Load data
            </LinkButton>
          </>
        }
      />

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <RangeToggle basePath="/market-intel" range={range} />
        <p className="text-xs text-slate-500">
          Dropbox last synced: {lastSync?.finishedAt ? formatDate(lastSync.finishedAt) : "never"}
          {lastSync?.error ? " (last run failed)" : ""}
        </p>
      </div>

      <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-5">
        {[
          ["Priced comps", totals.comps],
          ["CRM deals", totals.crmDeals],
          ["LP marks", totals.marks],
          ["Documents filed", totals.documents],
          ["Untagged documents", totals.untaggedDocuments],
        ].map(([label, v]) => (
          <Card key={label as string} className="p-4">
            <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500">{label}</p>
            <p className="mt-1 text-xl font-semibold text-slate-900 dark:text-white">{v}</p>
          </Card>
        ))}
      </div>

      <Card className="overflow-x-auto p-0">
        <table className="min-w-full divide-y divide-slate-200 dark:divide-slate-800">
          <thead>
            <tr>
              <th className={th}>Industry</th>
              <th className={thR}>Median EV/EBITDA (deals)</th>
              <th className={thR}>Median LP mark</th>
              <th className={thR}>Median leverage</th>
              <th className={thR}>Comps</th>
              <th className={thR}>CRM deals</th>
              <th className={thR}>LP marks</th>
              <th className={thR}>Report data pts</th>
              <th className={thR}>Reports filed</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
            {industries.map((i) => (
              <tr key={i.name} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                <td className={td}>
                  <Link href={`/market-intel/${slugify(i.name)}?range=${range}`} className="font-medium text-emerald-700 hover:underline dark:text-emerald-400">
                    {i.name}
                  </Link>
                  <span className="ml-2 text-xs text-slate-400">{i.secondaryCount} sub-sectors</span>
                </td>
                <td className={tdR}>{fmtX(i.medianEvEbitda)}</td>
                <td className={tdR}>{fmtX(i.medianMark)}</td>
                <td className={tdR}>{fmtX(i.medianLeverage)}</td>
                <td className={tdR}>{i.comps}</td>
                <td className={tdR}>{i.crmDeals}</td>
                <td className={tdR}>{i.marks}</td>
                <td className={tdR}>{i.dataPoints}</td>
                <td className={tdR}>{i.reports}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
      <p className="mt-3 text-xs text-slate-500">
        Medians cover the selected window only. &ldquo;—&rdquo; means no data in the window, not zero. Report
        counts are all-time.
      </p>
    </div>
  );
}
