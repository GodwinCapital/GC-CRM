import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { dropboxConfigured, syncDropboxDatabase } from "@/lib/dropbox";

// POST from the Market Intel page (admin), or GET from a scheduler with
// "Authorization: Bearer $CRON_SECRET" so new files dropped in the Dropbox
// Database folder are picked up without anyone clicking.

async function run() {
  if (!dropboxConfigured()) throw new Error("Dropbox is not configured on the server (see README).");
  return syncDropboxDatabase();
}

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user || session.user.role !== "ADMIN") {
    return NextResponse.json({ error: "Only admins can sync." }, { status: 403 });
  }
  const back = (q: Record<string, string>) =>
    NextResponse.redirect(new URL(`/market-intel/library?${new URLSearchParams(q)}`, req.url), 303);
  try {
    const r = await run();
    return back({ synced: "1", created: String(r.created), updated: String(r.updated), removed: String(r.removed) });
  } catch (e) {
    return back({ error: e instanceof Error ? e.message : "Sync failed." });
  }
}

export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    const r = await run();
    return NextResponse.json(r);
  } catch (e) {
    return NextResponse.json({ error: String(e) }, { status: 500 });
  }
}
