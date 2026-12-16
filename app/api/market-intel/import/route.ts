import { NextRequest, NextResponse } from "next/server";
import * as XLSX from "xlsx";
import { auth } from "@/auth";
import { importRows, isImportKind } from "@/lib/market-intel-import";

type Cell = string | number | boolean | Date | null;

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user || session.user.role !== "ADMIN") {
    return NextResponse.json({ error: "Only admins can import data." }, { status: 403 });
  }
  const back = (q: Record<string, string>) =>
    NextResponse.redirect(new URL(`/market-intel/import?${new URLSearchParams(q)}`, req.url), 303);

  const form = await req.formData();
  const kind = String(form.get("kind") ?? "");
  const file = form.get("file");
  if (!isImportKind(kind)) return back({ error: "Pick a dataset to import." });
  if (!(file instanceof File)) return back({ kind, error: "No file uploaded." });

  try {
    const buffer = Buffer.from(await file.arrayBuffer());
    const wb = XLSX.read(buffer, { type: "buffer", cellDates: true });
    let lastError: unknown = null;
    for (const name of wb.SheetNames) {
      const rows = XLSX.utils.sheet_to_json<Cell[]>(wb.Sheets[name], { header: 1, defval: null, raw: true });
      try {
        const r = await importRows(kind, rows);
        return back({
          kind,
          created: String(r.created),
          updated: String(r.updated),
          skipped: String(r.skipped.length),
          skippedDetail: r.skipped
            .slice(0, 25)
            .map((s) => `Row ${s.row}: ${s.reason}`)
            .join(" | "),
        });
      } catch (e) {
        lastError = e;
      }
    }
    return back({ kind, error: lastError instanceof Error ? lastError.message : "Nothing imported." });
  } catch (e) {
    return back({ kind, error: e instanceof Error ? e.message : "Import failed." });
  }
}
