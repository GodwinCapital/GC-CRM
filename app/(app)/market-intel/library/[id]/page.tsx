import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { Card, PageHeader, LinkButton, EmptyState } from "@/components/ui";
import { DocumentForm } from "@/components/document-form";
import { ConfirmDeleteButton } from "@/components/confirm-delete";
import { SectionTitle, th, td, tdR } from "@/components/market-intel-ui";
import { saveDocumentAction, deleteDocumentAction } from "@/lib/market-intel-actions";
import { CATEGORY_LABELS, dropboxWebUrl, metricLabel, slugify, MARKET_METRICS } from "@/lib/market-intel";
import { formatDate } from "@/lib/format";
import { AlertCircle, CheckCircle2, ExternalLink, Plus } from "lucide-react";

function fmtVal(metric: string, v: number) {
  const u = MARKET_METRICS[metric]?.unit;
  if (u === "x") return `${v.toFixed(1)}x`;
  if (u === "%") return `${v}%`;
  if (u === "bps") return `${Math.round(v)} bps`;
  if (u === "$B") return `$${v}B`;
  if (u === "$M") return `$${v}M`;
  return String(v);
}

export default async function DocumentPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ saved?: string; error?: string }>;
}) {
  const { id } = await params;
  const sp = await searchParams;
  const doc = await prisma.researchDocument.findUnique({
    where: { id },
    include: { dataPoints: { orderBy: [{ metric: "asc" }, { asOf: "desc" }] } },
  });
  if (!doc) notFound();

  // "Log a figure" deep-link prefilled from this report
  const prefill = new URLSearchParams({
    documentId: doc.id,
    sourceKind: "MARKET_REPORT",
    sourceName: [doc.publisher, doc.title].filter(Boolean).join(" · "),
    next: `/market-intel/library/${doc.id}?saved=1`,
  });
  if (doc.primaryIndustry) prefill.set("primaryIndustry", doc.primaryIndustry);
  if (doc.secondaryIndustry) prefill.set("secondaryIndustry", doc.secondaryIndustry);
  if (doc.periodEnd) prefill.set("asOf", doc.periodEnd.toISOString().slice(0, 10));
  const dropboxUrl = dropboxWebUrl(doc.dropboxPath);

  return (
    <div>
      <div className="mb-2 text-xs text-slate-500">
        <Link href="/market-intel/library" className="hover:underline">
          Report Library
        </Link>{" "}
        / {doc.title}
      </div>
      <PageHeader
        title={doc.title}
        description={[doc.publisher, CATEGORY_LABELS[doc.category], doc.period, doc.primaryIndustry && `${doc.primaryIndustry}${doc.secondaryIndustry ? ` / ${doc.secondaryIndustry}` : ""}`]
          .filter(Boolean)
          .join(" · ")}
        actions={
          <>
            {dropboxUrl && (
              <a href={dropboxUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800">
                Open in Dropbox <ExternalLink size={14} />
              </a>
            )}
            {doc.sourceUrl && (
              <a href={doc.sourceUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800">
                Source <ExternalLink size={14} />
              </a>
            )}
            {doc.primaryIndustry && (
              <LinkButton href={`/market-intel/${slugify(doc.primaryIndustry)}${doc.secondaryIndustry ? `?sub=${slugify(doc.secondaryIndustry)}` : ""}`} variant="secondary">
                Industry view
              </LinkButton>
            )}
            {!doc.dropboxFileId && <ConfirmDeleteButton action={deleteDocumentAction.bind(null, doc.id)} label="Remove" message="Remove this report link from the library?" />}
          </>
        }
      />
      {sp.saved && (
        <div className="mb-4 flex items-center gap-2 rounded-lg bg-emerald-50 px-4 py-3 text-sm text-emerald-700 dark:bg-emerald-950 dark:text-emerald-400">
          <CheckCircle2 size={16} /> Saved.
        </div>
      )}
      {sp.error && (
        <div className="mb-4 flex items-center gap-2 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-600 dark:bg-red-950 dark:text-red-400">
          <AlertCircle size={16} /> {sp.error}
        </div>
      )}

      <div className="grid gap-6 xl:grid-cols-5">
        <Card className="xl:col-span-3">
          <SectionTitle
            note={
              <Link href={`/market-intel/data/datapoints/new?${prefill}`} className="inline-flex items-center gap-1 font-medium text-emerald-700 hover:underline dark:text-emerald-400">
                <Plus size={13} /> Log a figure from this report
              </Link>
            }
          >
            Figures extracted ({doc.dataPoints.length})
          </SectionTitle>
          {doc.dataPoints.length === 0 ? (
            <EmptyState title="No figures logged from this report" description="Log median multiples, deal counts or leverage with the page they came from." />
          ) : (
            <table className="min-w-full divide-y divide-slate-200 dark:divide-slate-800">
              <thead>
                <tr>
                  <th className={th}>Metric</th>
                  <th className={th}>Segment</th>
                  <th className={th}>As of</th>
                  <th className={th.replace("text-left", "text-right")}>Value</th>
                  <th className={th}>Citation</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                {doc.dataPoints.map((d) => (
                  <tr key={d.id}>
                    <td className={td}>
                      <Link href={`/market-intel/data/datapoints/${d.id}`} className="text-emerald-700 hover:underline dark:text-emerald-400">
                        {metricLabel(d.metric)}
                      </Link>
                    </td>
                    <td className={td}>{d.secondaryIndustry ?? d.primaryIndustry}</td>
                    <td className={td}>{formatDate(d.asOf)}</td>
                    <td className={tdR}>{fmtVal(d.metric, d.value)}</td>
                    <td className={td}>{d.citation ?? <span className="text-amber-600">no page</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>
        <Card className="xl:col-span-2">
          <SectionTitle note={doc.dropboxPath ? `Dropbox: ${doc.dropboxPath}` : "Link only"}>Details</SectionTitle>
          <DocumentForm action={saveDocumentAction.bind(null, doc.id)} initial={doc} submitLabel="Save" fromDropbox={!!doc.dropboxFileId} />
        </Card>
      </div>
    </div>
  );
}
