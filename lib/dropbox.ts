// Minimal Dropbox API client for the Market Intel database.
//
// What it touches: only the folder in DROPBOX_DATABASE_PATH
// (default "/Active Opps/Database"). The sync only reads (list_folder). The one
// write, uploadNewFile, uses mode "add" with autorename off, so it can create
// a new file under the Database folder but can never overwrite, rename or
// delete anything.
//
// Auth (set in the environment):
//   DROPBOX_REFRESH_TOKEN + DROPBOX_APP_KEY + DROPBOX_APP_SECRET  (preferred, long-lived)
//   or DROPBOX_ACCESS_TOKEN                                       (short-lived, for testing)
//   DROPBOX_ROOT_NAMESPACE_ID  team root namespace, so paths like
//                              "/Active Opps/..." resolve in the team space

import { prisma } from "@/lib/prisma";
import { classifyDropboxPath } from "@/lib/market-intel";

export const DATABASE_ROOT = process.env.DROPBOX_DATABASE_PATH || "/Active Opps/Database";

export function dropboxConfigured() {
  return Boolean(
    process.env.DROPBOX_ACCESS_TOKEN ||
      (process.env.DROPBOX_REFRESH_TOKEN && process.env.DROPBOX_APP_KEY && process.env.DROPBOX_APP_SECRET)
  );
}

let cachedToken: { token: string; expiresAt: number } | null = null;

async function accessToken(): Promise<string> {
  if (process.env.DROPBOX_REFRESH_TOKEN && process.env.DROPBOX_APP_KEY && process.env.DROPBOX_APP_SECRET) {
    if (cachedToken && cachedToken.expiresAt > Date.now() + 60_000) return cachedToken.token;
    const res = await fetch("https://api.dropboxapi.com/oauth2/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "refresh_token",
        refresh_token: process.env.DROPBOX_REFRESH_TOKEN,
        client_id: process.env.DROPBOX_APP_KEY,
        client_secret: process.env.DROPBOX_APP_SECRET,
      }),
    });
    if (!res.ok) throw new Error(`Dropbox token refresh failed: ${res.status} ${await res.text()}`);
    const json = (await res.json()) as { access_token: string; expires_in: number };
    cachedToken = { token: json.access_token, expiresAt: Date.now() + json.expires_in * 1000 };
    return json.access_token;
  }
  if (process.env.DROPBOX_ACCESS_TOKEN) return process.env.DROPBOX_ACCESS_TOKEN;
  throw new Error("Dropbox is not configured. Set DROPBOX_REFRESH_TOKEN/APP_KEY/APP_SECRET or DROPBOX_ACCESS_TOKEN.");
}

function pathRootHeader(): Record<string, string> {
  const ns = process.env.DROPBOX_ROOT_NAMESPACE_ID;
  return ns ? { "Dropbox-API-Path-Root": JSON.stringify({ ".tag": "root", root: ns }) } : {};
}

async function rpc<T>(endpoint: string, body: unknown): Promise<T> {
  const res = await fetch(`https://api.dropboxapi.com/2/${endpoint}`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${await accessToken()}`,
      "Content-Type": "application/json",
      ...pathRootHeader(),
    },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`Dropbox ${endpoint} failed: ${res.status} ${await res.text()}`);
  return (await res.json()) as T;
}

type DbxEntry = {
  ".tag": "file" | "folder" | "deleted";
  id?: string;
  name: string;
  path_display?: string;
  size?: number;
  server_modified?: string;
};

type ListResult = { entries: DbxEntry[]; cursor: string; has_more: boolean };

export async function listDatabaseFiles(): Promise<DbxEntry[]> {
  const files: DbxEntry[] = [];
  let page = await rpc<ListResult>("files/list_folder", {
    path: DATABASE_ROOT,
    recursive: true,
    include_deleted: false,
    limit: 2000,
  });
  for (;;) {
    files.push(...page.entries.filter((e) => e[".tag"] === "file"));
    if (!page.has_more) break;
    page = await rpc<ListResult>("files/list_folder/continue", { cursor: page.cursor });
  }
  return files;
}

/** Create a folder if it is missing. Never touches existing folders. */
export async function ensureFolder(path: string): Promise<void> {
  try {
    await rpc("files/create_folder_v2", { path, autorename: false });
  } catch (e) {
    if (!String(e).includes("path/conflict")) throw e;
  }
}

/**
 * Upload a NEW file under the Database folder. Refuses paths outside it.
 * mode "add" + autorename false: if a file already exists at the path the call
 * fails with a conflict and nothing is changed.
 */
export async function uploadNewFile(path: string, bytes: Uint8Array): Promise<{ id: string; path_display: string } | "exists"> {
  if (!path.toLowerCase().startsWith(DATABASE_ROOT.toLowerCase() + "/")) {
    throw new Error(`Refusing to write outside ${DATABASE_ROOT}: ${path}`);
  }
  const res = await fetch("https://content.dropboxapi.com/2/files/upload", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${await accessToken()}`,
      "Content-Type": "application/octet-stream",
      "Dropbox-API-Arg": JSON.stringify({ path, mode: "add", autorename: false, mute: true }).replace(
        /[\u007f-￿]/g,
        (c) => "\\u" + c.charCodeAt(0).toString(16).padStart(4, "0")
      ),
      ...pathRootHeader(),
    },
    body: Buffer.from(bytes),
  });
  if (res.status === 409) {
    const t = await res.text();
    if (t.includes("conflict")) return "exists";
    throw new Error(`Dropbox upload failed: 409 ${t}`);
  }
  if (!res.ok) throw new Error(`Dropbox upload failed: ${res.status} ${await res.text()}`);
  return (await res.json()) as { id: string; path_display: string };
}

/**
 * Index every file under the Database folder into research_documents.
 * New files are created, changed ones updated, and index rows for files that
 * are no longer in Dropbox are removed from the index (the Dropbox side is
 * never modified). Manually-entered fields (summary, notes, sourceUrl) are
 * left alone on update.
 */
export async function syncDropboxDatabase() {
  const run = await prisma.dropboxSyncRun.create({ data: {} });
  let created = 0;
  let updated = 0;
  let removed = 0;
  try {
    const files = await listDatabaseFiles();
    const seen = new Set<string>();
    const rootLen = DATABASE_ROOT.length + 1;

    for (const f of files) {
      if (!f.id || !f.path_display) continue;
      if (f.name.startsWith(".") || f.name.startsWith("~$")) continue;
      seen.add(f.id);
      const rel = f.path_display.slice(rootLen);
      const c = classifyDropboxPath(rel);
      const existing =
        (await prisma.researchDocument.findUnique({ where: { dropboxFileId: f.id } })) ??
        (await prisma.researchDocument.findFirst({
          where: { dropboxFileId: null, dropboxPath: { equals: f.path_display, mode: "insensitive" } },
        }));
      const data = {
        category: c.category,
        publisher: c.publisher,
        title: c.title,
        primaryIndustry: c.primaryIndustry,
        secondaryIndustry: c.secondaryIndustry,
        period: c.period,
        periodEnd: c.periodEnd,
        dropboxPath: f.path_display,
        fileSize: f.size ?? null,
        fileModifiedAt: f.server_modified ? new Date(f.server_modified) : null,
      };
      if (!existing) {
        await prisma.researchDocument.create({ data: { ...data, dropboxFileId: f.id } });
        created++;
      } else if (
        existing.dropboxPath !== data.dropboxPath ||
        existing.dropboxFileId !== f.id ||
        existing.fileModifiedAt?.getTime() !== data.fileModifiedAt?.getTime()
      ) {
        await prisma.researchDocument.update({ where: { id: existing.id }, data: { ...data, dropboxFileId: f.id } });
        updated++;
      } else if (!existing.dropboxFileId) {
        await prisma.researchDocument.update({ where: { id: existing.id }, data: { dropboxFileId: f.id } });
      }
    }

    const stale = await prisma.researchDocument.findMany({
      where: { dropboxFileId: { not: null } },
      select: { id: true, dropboxFileId: true },
    });
    const staleIds = stale.filter((d) => !seen.has(d.dropboxFileId!)).map((d) => d.id);
    if (staleIds.length) {
      removed = (await prisma.researchDocument.deleteMany({ where: { id: { in: staleIds } } })).count;
    }

    return prisma.dropboxSyncRun.update({
      where: { id: run.id },
      data: { finishedAt: new Date(), filesSeen: seen.size, created, updated, removed },
    });
  } catch (e) {
    await prisma.dropboxSyncRun.update({
      where: { id: run.id },
      data: { finishedAt: new Date(), created, updated, removed, error: String(e).slice(0, 2000) },
    });
    throw e;
  }
}
