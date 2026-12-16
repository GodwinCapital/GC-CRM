import { NextRequest, NextResponse } from "next/server";
import Papa from "papaparse";
import { auth } from "@/auth";
import { RECORD_KINDS, fieldsOf, isRecordKind } from "@/lib/market-intel-fields";
import { buildRecordWhere, delegateFor, deriveRow } from "@/lib/market-intel-records";

// Exports every record matching the list filters. Values are raw (percents as
// decimals, $ in millions) so the file drops straight into a model.
export async function GET(req: NextRequest, { params }: { params: Promise<{ kind: string }> }) {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { kind } = await params;
  if (!isRecordKind(kind)) return NextResponse.json({ error: "Unknown dataset" }, { status: 404 });

  const sp = Object.fromEntries(req.nextUrl.searchParams.entries());
  const spec = RECORD_KINDS[kind];
  const rows = await delegateFor(kind).findMany({
    where: buildRecordWhere(kind, sp),
    orderBy: { [spec.dateField]: "desc" },
  });
  const fields = fieldsOf(kind).filter((f) => f.name !== "documentId");
  const out = rows.map((raw) => {
    const r = deriveRow(kind, raw);
    const o: Record<string, string | number> = {};
    for (const f of fields) {
      const v = r[f.name];
      const header = f.unit && f.unit !== "%" ? `${f.label} (${f.unit})` : f.type === "percent" ? `${f.label} (decimal)` : f.label;
      o[header] = v == null ? "" : v instanceof Date ? v.toISOString().slice(0, 10) : (v as string | number);
    }
    return o;
  });
  const csv = Papa.unparse(out.length ? out : [{}]);
  const stamp = new Date().toISOString().slice(0, 10);
  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="market-intel-${kind}-${stamp}.csv"`,
    },
  });
}
