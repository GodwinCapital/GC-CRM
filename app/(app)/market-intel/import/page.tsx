import { auth } from "@/auth";
import { Card, PageHeader, Button, selectClass } from "@/components/ui";
import { IMPORT_KINDS, type ImportKind } from "@/lib/market-intel-import";
import { MACRO_SERIES, MARKET_METRICS } from "@/lib/market-intel";
import { PRIMARY_INDUSTRIES } from "@/lib/taxonomy";
import { CheckCircle2, AlertCircle, Download } from "lucide-react";

export default async function MarketIntelImportPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const session = await auth();
  const isAdmin = session?.user.role === "ADMIN";
  const q = await searchParams;
  const kinds = Object.entries(IMPORT_KINDS) as [ImportKind, (typeof IMPORT_KINDS)[ImportKind]][];

  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader
        title="Load market data"
        description="Upload a filled-in template (.xlsx or .csv). Industries must match the CRM taxonomy; rows that do not are skipped and listed, never re-mapped by guess."
      />

      {q.error && (
        <div className="mb-4 flex items-center gap-2 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-600 dark:bg-red-950 dark:text-red-400">
          <AlertCircle size={16} /> {q.error}
        </div>
      )}
      {q.created !== undefined && !q.error && (
        <div className="mb-4 rounded-lg bg-emerald-50 px-4 py-3 text-sm text-emerald-700 dark:bg-emerald-950 dark:text-emerald-400">
          <p className="flex items-center gap-2">
            <CheckCircle2 size={16} /> {IMPORT_KINDS[q.kind as ImportKind]?.label}: {q.created} created, {q.updated} updated, {q.skipped} skipped.
          </p>
          {q.skippedDetail && <p className="mt-2 text-xs text-slate-600 dark:text-slate-300">{q.skippedDetail}</p>}
        </div>
      )}

      <Card className="mb-6">
        <h2 className="mb-3 text-sm font-semibold text-slate-900 dark:text-white">Upload</h2>
        {isAdmin ? (
          <form action="/api/market-intel/import" method="post" encType="multipart/form-data" className="space-y-4">
            <select name="kind" defaultValue={q.kind ?? "comps"} className={selectClass}>
              {kinds.map(([k, spec]) => (
                <option key={k} value={k}>
                  {spec.label}
                </option>
              ))}
            </select>
            <input
              type="file"
              name="file"
              accept=".xlsx,.xls,.csv"
              required
              className="block w-full text-sm text-slate-600 file:mr-4 file:rounded-lg file:border-0 file:bg-emerald-500 file:px-3 file:py-2 file:text-sm file:font-medium file:text-slate-950 hover:file:bg-emerald-400 dark:text-slate-300"
            />
            <Button type="submit">Import</Button>
          </form>
        ) : (
          <p className="text-sm text-slate-500">Only admins can import. Templates below are available to everyone.</p>
        )}
      </Card>

      <div className="space-y-4">
        {kinds.map(([k, spec]) => (
          <Card key={k}>
            <div className="mb-2 flex items-start justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">{spec.label}</h3>
                <p className="mt-1 text-sm text-slate-500">{spec.description}</p>
              </div>
              <a
                href={`/api/market-intel/template/${k}`}
                className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <Download size={14} /> Template
              </a>
            </div>
            <p className="text-xs text-slate-500">
              Columns:{" "}
              {spec.columns.map((c, i) => (
                <span key={c.header}>
                  {i > 0 && ", "}
                  <span className={c.required ? "font-semibold text-slate-700 dark:text-slate-200" : ""}>{c.header}</span>
                </span>
              ))}{" "}
              (bold = required)
            </p>
          </Card>
        ))}
      </div>

      <Card className="mt-6">
        <h3 className="mb-2 text-sm font-semibold text-slate-900 dark:text-white">Reference</h3>
        <p className="text-xs text-slate-500">
          <strong>Conventions:</strong> $ in millions. Percent columns take 12%, 0.12 or 12. Multiples as plain numbers
          (11.5 = 11.5x). Dates as 2026-09-30, 9/30/2026 or Q3 2026 (quarter end). Always fill Citation with the
          document and page the figure came from.
        </p>
        <p className="mt-2 text-xs text-slate-500">
          <strong>Primary industries:</strong> {PRIMARY_INDUSTRIES.join(", ")}.
        </p>
        <p className="mt-2 text-xs text-slate-500">
          <strong>Report metrics:</strong> {Object.keys(MARKET_METRICS).join(", ")}.
        </p>
        <p className="mt-2 text-xs text-slate-500">
          <strong>Macro series:</strong> {Object.keys(MACRO_SERIES).join(", ")}.
        </p>
        <p className="mt-2 text-xs text-slate-500">
          <strong>Deal types:</strong> Equity Co-Invest, Minority Equity, Control Buyout, Debt. <strong>Source kinds:</strong>{" "}
          Market Report, LP Statement, Direct Deal, Co-Invest, Bank Process, Public Comps, Macro, Other.
        </p>
      </Card>
    </div>
  );
}
