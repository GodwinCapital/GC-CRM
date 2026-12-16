import Link from "next/link";
import { notFound } from "next/navigation";
import { clsx } from "clsx";
import { Card, PageHeader, LinkButton, EmptyState } from "@/components/ui";
import { MiFilterBar, type FilterDef } from "@/components/mi-filter-bar";
import { th, td } from "@/components/market-intel-ui";
import { RECORD_KINDS, fieldOf, formatFieldValue, isRecordKind, type FieldSpec, type RecordKind } from "@/lib/market-intel-fields";
import { PAGE_SIZE, buildRecordWhere, delegateFor, deriveRow, filterOptions, listRecords, type RecordSearchParams } from "@/lib/market-intel-records";
import { median } from "@/lib/market-intel";
import { Download, Plus, ArrowUp, ArrowDown, CheckCircle2 } from "lucide-react";

function filterDefs(kind: RecordKind, extra: Record<string, string[]>): FilterDef[] {
  return (RECORD_KINDS[kind].filters as readonly string[]).map((key) => {
    const f = fieldOf(kind, key);
    const options = f?.options?.length ? f.options : (extra[key] ?? []).map((v) => ({ value: v, label: v }));
    return { key, label: `All ${(f?.label ?? key).toLowerCase()}s`, options };
  });
}

export default async function RecordListPage({
  params,
  searchParams,
}: {
  params: Promise<{ kind: string }>;
  searchParams: Promise<RecordSearchParams & { deleted?: string }>;
}) {
  const { kind } = await params;
  if (!isRecordKind(kind)) notFound();
  const sp = await searchParams;
  const spec = RECORD_KINDS[kind];
  const [{ rows, total, page, sort, dir }, extra, all] = await Promise.all([
    listRecords(kind, sp),
    filterOptions(kind),
    delegateFor(kind).findMany({ where: buildRecordWhere(kind, sp), take: 5000 }),
  ]);
  const cols = (spec.listColumns as readonly string[]).map((c) => fieldOf(kind, c)!).filter(Boolean);
  const derivedAll = all.map((r) => deriveRow(kind, r));
  const isNumeric = (f: FieldSpec) => (f.type === "number" || f.type === "percent") && !(f.name === "value");
  const qs = (over: Record<string, string>) => {
    const next = new URLSearchParams(Object.entries(sp).filter(([, v]) => !!v) as [string, string][]);
    for (const [k, v] of Object.entries(over)) next.set(k, v);
    return `?${next}`;
  };
  const exportQs = new URLSearchParams(Object.entries(sp).filter(([k, v]) => !!v && k !== "page") as [string, string][]).toString();
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <div>
      <PageHeader
        title={spec.label}
        description={spec.description}
        actions={
          <>
            <a
              href={`/api/market-intel/export/${kind}?${exportQs}`}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <Download size={16} /> Export CSV
            </a>
            <LinkButton href={`/market-intel/data/${kind}/new`}>
              <Plus size={16} /> Add {spec.singular.toLowerCase()}
            </LinkButton>
          </>
        }
      />
      {sp.deleted && (
        <div className="mb-4 flex items-center gap-2 rounded-lg bg-emerald-50 px-4 py-3 text-sm text-emerald-700 dark:bg-emerald-950 dark:text-emerald-400">
          <CheckCircle2 size={16} /> Deleted.
        </div>
      )}
      <MiFilterBar industry={spec.hasIndustry} filters={filterDefs(kind, extra as Record<string, string[]>)} />

      {rows.length === 0 ? (
        <EmptyState title="Nothing here yet" description={`Add a ${spec.singular.toLowerCase()} or use Bulk Import.`} />
      ) : (
        <Card className="overflow-x-auto p-0">
          <table className="min-w-full divide-y divide-slate-200 dark:divide-slate-800">
            <thead>
              <tr>
                {cols.map((c) => {
                  const active = sort === c.name;
                  const nextDir = active && dir === "desc" ? "asc" : "desc";
                  return (
                    <th key={c.name} className={clsx(th, isNumeric(c) && "text-right")}>
                      <Link href={qs({ sort: c.name, dir: nextDir })} className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white">
                        {c.label}
                        {active && (dir === "desc" ? <ArrowDown size={11} /> : <ArrowUp size={11} />)}
                      </Link>
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
              {rows.map((r) => (
                <tr key={String(r.id)} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                  {cols.map((c, i) => {
                    const text = formatFieldValue(c, r[c.name], r);
                    const linkCell = c.name === spec.titleField || (i === 0 && spec.titleField === c.name);
                    return (
                      <td key={c.name} className={clsx(td, (isNumeric(c) || c.name === "value") && "text-right tabular-nums", c.name === "citation" && "max-w-[240px] truncate")}>
                        {linkCell ? (
                          <Link href={`/market-intel/data/${kind}/${r.id}`} className="font-medium text-emerald-700 hover:underline dark:text-emerald-400">
                            {text}
                          </Link>
                        ) : (
                          text
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
            {(kind === "comps" || kind === "marks") && (
              <tfoot className="border-t-2 border-slate-200 dark:border-slate-700">
                <tr>
                  {cols.map((c, i) => (
                    <td key={c.name} className={clsx(td, "font-semibold", isNumeric(c) && "text-right tabular-nums")}>
                      {i === 0
                        ? `Median (${total})`
                        : isNumeric(c)
                          ? formatFieldValue(c, median(derivedAll.map((r) => r[c.name] as number | null)))
                          : ""}
                    </td>
                  ))}
                </tr>
              </tfoot>
            )}
          </table>
        </Card>
      )}
      <div className="mt-3 flex items-center justify-between text-xs text-slate-500">
        <span>
          {total} record{total === 1 ? "" : "s"}
          {(kind === "comps" || kind === "marks") && " · median row covers every record matching the filters; blanks are excluded, not zeroed"}
        </span>
        {pages > 1 && (
          <span className="flex gap-3">
            {page > 1 && <Link href={qs({ page: String(page - 1) })}>← Prev</Link>}
            Page {page} of {pages}
            {page < pages && <Link href={qs({ page: String(page + 1) })}>Next →</Link>}
          </span>
        )}
      </div>
    </div>
  );
}
