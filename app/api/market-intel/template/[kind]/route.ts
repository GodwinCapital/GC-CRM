import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { isImportKind, templateCsv } from "@/lib/market-intel-import";

export async function GET(_req: Request, { params }: { params: Promise<{ kind: string }> }) {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { kind } = await params;
  if (!isImportKind(kind)) return NextResponse.json({ error: "Unknown template" }, { status: 404 });
  return new NextResponse(templateCsv(kind), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="market-intel-${kind}-template.csv"`,
    },
  });
}
