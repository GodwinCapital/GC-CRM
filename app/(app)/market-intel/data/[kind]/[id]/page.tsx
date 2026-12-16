import Link from "next/link";
import { notFound } from "next/navigation";
import { Card, PageHeader, LinkButton } from "@/components/ui";
import { RecordForm } from "@/components/record-form";
import { ConfirmDeleteButton } from "@/components/confirm-delete";
import { BenchmarkTable } from "@/components/benchmark-table";
import { RangeToggle, SectionTitle } from "@/components/market-intel-ui";
import { saveRecordAction, deleteRecordAction } from "@/lib/market-intel-actions";
import { RECORD_KINDS, fieldsOf, formatFieldValue, isRecordKind } from "@/lib/market-intel-fields";
import { delegateFor, deriveRow, documentOptions } from "@/lib/market-intel-records";
import { benchmark, type Subject } from "@/lib/benchmark";
import { parseRange, slugify, dropboxWebUrl } from "@/lib/market-intel";
import { prisma } from "@/lib/prisma";
import { formatDate } from "@/lib/format";
import { CheckCircle2, ExternalLink, Gauge } from "lucide-react";

export default async function RecordDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ kind: string; id: string }>;
  searchParams: Promise<{ saved?: string; range?: string }>;
}) {
  const { kind, id } = await params;
  if (!isRecordKind(kind)) notFound();
  const sp = await searchParams;
  const spec = RECORD_KINDS[kind];
  const raw = await delegateFor(kind).findUnique({ where: { id } });
  if (!raw) notFound();
  const rec = deriveRow(kind, raw);
  const fields = fieldsOf(kind);
  const titleField = fields.find((f) => f.name === spec.titleField)!;
  const title = formatFieldValue(titleField, rec[spec.titleField], rec);
  const range = parseRange(sp.range ?? "3Y");
  const primary = rec.primaryIndustry as string | undefined;
  const secondary = (rec.secondaryIndustry as string | null) ?? null;

  const bench =
    kind === "comps" && primary
      ? await benchmark({ primary, secondary, range, subject: rec as Subject, excludeKey: `comp-${id}` })
      : null;
  const doc =
    kind === "datapoints" && rec.documentId
      ? await prisma.researchDocument.findUnique({ where: { id: String(rec.documentId) } })
      : null;
  const extra = kind === "datapoints" ? { documentId: await documentOptions() } : undefined;

  // Key facts: the non-empty number/percent fields, grouped as in the form
  const facts = fields.filter((f) => (f.type === "number" || f.type === "percent") && rec[f.name] != null);
  const dateField = fields.find((f) => f.name === spec.dateField)!;

  return (
    <div>
      <div className="mb-2 text-xs text-slate-500">
        <Link href={`/market-intel/data/${kind}`} className="hover:underline">
          {spec.label}
        </Link>{" "}
        / {title}
      </div>
      <PageHeader
        title={title}
        description={[
          formatFieldValue(dateField, rec[spec.dateField]),
          primary && `${primary}${secondary ? ` / ${secondary}` : ""}`,
          kind === "comps" && rec.acquirer ? `Buyer/sponsor: ${rec.acquirer}` : null,
          kind === "marks" ? `${rec.fundName} · ${rec.manager}` : null,
        ]
          .filter(Boolean)
          .join(" · ")}
        actions={
          <>
            {primary && (
              <LinkButton href={`/market-intel/${slugify(primary)}${secondary ? `?sub=${slugify(secondary)}` : ""}`} variant="secondary">
                Industry view
              </LinkButton>
            )}
            <ConfirmDeleteButton action={deleteRecordAction.bind(null, kind, id)} />
          </>
        }
      />
      {sp.saved && (
        <div className="mb-4 flex items-center gap-2 rounded-lg bg-emerald-50 px-4 py-3 text-sm text-emerald-700 dark:bg-emerald-950 dark:text-emerald-400">
          <CheckCircle2 size={16} /> Saved.
        </div>
      )}

      {facts.length > 0 && (
        <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-6">
          {facts.map((f) => (
            <div key={f.name} className="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900/60">
              <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500">{f.label}</p>
              <p className="mt-1 text-lg font-semibold tabular-nums text-slate-900 dark:text-white">{formatFieldValue(f, rec[f.name], rec)}</p>
              {raw[f.name] == null && <p className="text-[10px] text-slate-400">derived</p>}
            </div>
          ))}
        </div>
      )}

      {bench && (
        <Card className="mb-6">
          <SectionTitle note={`${bench.peerCount} peer${bench.peerCount === 1 ? "" : "s"} in ${secondary ?? primary} (comps + CRM deals), last ${range}`}>
            <span className="inline-flex items-center gap-2">
              <Gauge size={16} /> Benchmark vs market
            </span>
          </SectionTitle>
          <div className="mb-3">
            <RangeToggle basePath={`/market-intel/data/comps/${id}`} range={range} />
          </div>
          <BenchmarkTable rows={bench.rows} subjectLabel="This comp" />
        </Card>
      )}

      {doc && (
        <Card className="mb-6">
          <p className="text-sm">
            From report:{" "}
            <Link href={`/market-intel/library/${doc.id}`} className="text-emerald-700 hover:underline dark:text-emerald-400">
              {doc.title}
            </Link>
            {doc.dropboxPath && (
              <a href={dropboxWebUrl(doc.dropboxPath)!} target="_blank" rel="noreferrer" className="ml-3 text-xs text-slate-500 hover:underline">
                Open in Dropbox <ExternalLink size={11} className="inline" />
              </a>
            )}
          </p>
        </Card>
      )}

      <Card>
        <SectionTitle note={`Created ${formatDate(raw.createdAt as Date)}${raw.updatedAt ? ` · updated ${formatDate(raw.updatedAt as Date)}` : ""}`}>Edit</SectionTitle>
        <RecordForm fields={fields} action={saveRecordAction.bind(null, kind, id)} initial={raw} submitLabel="Save changes" extraOptions={extra} />
      </Card>
    </div>
  );
}
