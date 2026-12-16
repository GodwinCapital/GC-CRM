import Link from "next/link";
import type { DocumentCategory, Prisma } from "@prisma/client";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { Card, PageHeader, Button, LinkButton, EmptyState, selectClass, inputClass } from "@/components/ui";
import { th, td } from "@/components/market-intel-ui";
import { CATEGORY_LABELS, dropboxWebUrl, slugify } from "@/lib/market-intel";
import { PRIMARY_INDUSTRIES } from "@/lib/taxonomy";
import { DATABASE_ROOT, dropboxConfigured } from "@/lib/dropbox";
import { formatDate } from "@/lib/format";
import { AlertCircle, CheckCircle2, ExternalLink, Plus, RefreshCw } from "lucide-react";

export default async function LibraryPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const session = await auth();
  const isAdmin = session?.user.role === "ADMIN";
  const q = await searchParams;

  const where: Prisma.ResearchDocumentWhereInput = {};
  if (q.industry === "untagged") where.primaryIndustry = null;
  else if (q.industry) where.primaryIndustry = q.industry;
  if (q.category) where.category = q.category as DocumentCategory;
  if (q.publisher) where.publisher = q.publisher;
  if (q.q) where.title = { contains: q.q, mode: "insensitive" };

  const [docs, publishers, lastSync] = await Promise.all([
    prisma.researchDocument.findMany({
      where,
      orderBy: [{ periodEnd: { sort: "desc", nulls: "last" } }, { title: "asc" }],
      take: 500,
    }),
    prisma.researchDocument.findMany({ where: { publisher: { not: null } }, distinct: ["publisher"], select: { publisher: true } }),
    prisma.dropboxSyncRun.findFirst({ orderBy: { startedAt: "desc" } }),
  ]);

  return (
    <div>
      <PageHeader
        title="Report library"
        description={`Everything in Dropbox ${DATABASE_ROOT}, indexed by industry, publisher and period.`}
        actions={
          <>
            <LinkButton href="/market-intel/library/new" variant="secondary">
              <Plus size={16} /> Add report link
            </LinkButton>
            {isAdmin && (
              <form action="/api/market-intel/sync" method="post">
                <Button type="submit" variant="secondary" disabled={!dropboxConfigured()}>
                  <RefreshCw size={16} /> Sync from Dropbox
                </Button>
              </form>
            )}
          </>
        }
      />

      {q.error && (
        <div className="mb-4 flex items-center gap-2 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-600 dark:bg-red-950 dark:text-red-400">
          <AlertCircle size={16} /> {q.error}
        </div>
      )}
      {q.deleted && (
        <div className="mb-4 flex items-center gap-2 rounded-lg bg-emerald-50 px-4 py-3 text-sm text-emerald-700 dark:bg-emerald-950 dark:text-emerald-400">
          <CheckCircle2 size={16} /> Removed.
        </div>
      )}
      {q.synced && (
        <div className="mb-4 flex items-center gap-2 rounded-lg bg-emerald-50 px-4 py-3 text-sm text-emerald-700 dark:bg-emerald-950 dark:text-emerald-400">
          <CheckCircle2 size={16} /> Sync done: {q.created} new, {q.updated} updated, {q.removed} removed from index.
        </div>
      )}
      {!dropboxConfigured() && (
        <div className="mb-4 rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-700 dark:bg-amber-950/40 dark:text-amber-400">
          Dropbox is not connected on this server yet. Set the DROPBOX_* variables (see README) to enable sync.
        </div>
      )}

      <Card className="mb-4">
        <form className="grid gap-3 md:grid-cols-5">
          <input name="q" defaultValue={q.q} placeholder="Search titles" className={inputClass} />
          <select name="industry" defaultValue={q.industry ?? ""} className={selectClass}>
            <option value="">All industries</option>
            {PRIMARY_INDUSTRIES.map((p) => (
              <option key={p}>{p}</option>
            ))}
            <option value="untagged">Untagged</option>
          </select>
          <select name="category" defaultValue={q.category ?? ""} className={selectClass}>
            <option value="">All categories</option>
            {Object.entries(CATEGORY_LABELS).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
          <select name="publisher" defaultValue={q.publisher ?? ""} className={selectClass}>
            <option value="">All publishers</option>
            {publishers.map((p) => (
              <option key={p.publisher!}>{p.publisher}</option>
            ))}
          </select>
          <Button type="submit">Filter</Button>
        </form>
        <p className="mt-2 text-xs text-slate-500">
          Last sync: {lastSync?.finishedAt ? `${formatDate(lastSync.finishedAt)} · ${lastSync.filesSeen} files` : "never"}
          {lastSync?.error ? ` · failed: ${lastSync.error.slice(0, 160)}` : ""}
        </p>
      </Card>

      {docs.length === 0 ? (
        <EmptyState
          title="No documents indexed"
          description="Drop files into the Dropbox Database folder (by bank and industry) and press Sync."
        />
      ) : (
        <Card className="overflow-x-auto p-0">
          <table className="min-w-full divide-y divide-slate-200 dark:divide-slate-800">
            <thead>
              <tr>
                <th className={th}>Title</th>
                <th className={th}>Publisher</th>
                <th className={th}>Category</th>
                <th className={th}>Industry</th>
                <th className={th}>Period</th>
                <th className={th}>Added</th>
                <th className={th}></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
              {docs.map((d) => {
                const href = dropboxWebUrl(d.dropboxPath) ?? d.sourceUrl;
                return (
                  <tr key={d.id}>
                    <td className={`${td} max-w-[420px] truncate`} title={d.dropboxPath ?? ""}>
                      <Link href={`/market-intel/library/${d.id}`} className="font-medium text-emerald-700 hover:underline dark:text-emerald-400">
                        {d.title}
                      </Link>
                      {d.summary && <span className="block truncate text-xs text-slate-400">{d.summary}</span>}
                    </td>
                    <td className={td}>{d.publisher ?? "—"}</td>
                    <td className={td}>{CATEGORY_LABELS[d.category]}</td>
                    <td className={td}>
                      {d.primaryIndustry ? (
                        <Link href={`/market-intel/${slugify(d.primaryIndustry)}${d.secondaryIndustry ? `?sub=${slugify(d.secondaryIndustry)}` : ""}`} className="hover:underline">
                          {d.primaryIndustry}
                          {d.secondaryIndustry ? ` / ${d.secondaryIndustry}` : ""}
                        </Link>
                      ) : (
                        <span className="text-amber-600">untagged</span>
                      )}
                    </td>
                    <td className={td}>{d.period ?? <span className="text-slate-400">not in file name</span>}</td>
                    <td className={td}>{formatDate(d.fileModifiedAt ?? d.createdAt)}</td>
                    <td className={td}>
                      {href && (
                        <a href={href} target="_blank" rel="noreferrer" className="text-emerald-700 hover:underline dark:text-emerald-400">
                          Open <ExternalLink size={12} className="inline" />
                        </a>
                      )}
                      {d.sourceUrl && d.dropboxPath && (
                        <a href={d.sourceUrl} target="_blank" rel="noreferrer" className="ml-3 text-xs text-slate-500 hover:underline">
                          source
                        </a>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Card>
      )}
    </div>
  );
}
