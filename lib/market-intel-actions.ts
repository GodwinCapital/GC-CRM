"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { INDUSTRY_TAXONOMY } from "@/lib/taxonomy";
import { MARKET_METRICS } from "@/lib/market-intel";
import { fieldsOf, isRecordKind, RECORD_KINDS, type RecordKind } from "@/lib/market-intel-fields";
import { delegateFor } from "@/lib/market-intel-records";

export type ActionResult = { error?: string } | undefined;

async function requireUser() {
  const session = await auth();
  if (!session?.user) throw new Error("Not signed in.");
  return session.user;
}

function parseRecord(kind: RecordKind, formData: FormData): { data: Record<string, unknown>; error?: string } {
  const data: Record<string, unknown> = {};
  for (const f of fieldsOf(kind)) {
    const raw = formData.get(f.name);
    const s = typeof raw === "string" ? raw.trim() : "";
    let v: unknown = null;
    if (s !== "") {
      switch (f.type) {
        case "number":
        case "percent": {
          const n = Number(s.replace(/[$,%x\s]/gi, ""));
          if (!Number.isFinite(n)) return { data, error: `${f.label}: "${s}" is not a number.` };
          v = f.type === "percent" ? n / 100 : n;
          break;
        }
        case "date": {
          const d = new Date(`${s}T00:00:00Z`);
          if (Number.isNaN(d.getTime())) return { data, error: `${f.label}: invalid date.` };
          v = d;
          break;
        }
        case "select":
          if (f.name !== "documentId" && f.options?.length && !f.options.some((o) => o.value === s)) {
            return { data, error: `${f.label}: "${s}" is not an allowed value.` };
          }
          v = s;
          break;
        default:
          v = s;
      }
    }
    if (f.required && (v === null || v === undefined)) return { data, error: `${f.label} is required.` };
    data[f.name] = v;
  }

  if (RECORD_KINDS[kind].hasIndustry) {
    const p = data.primaryIndustry as string;
    if (!INDUSTRY_TAXONOMY[p]) return { data, error: "Pick a primary industry from the list." };
    const sec = data.secondaryIndustry as string | null;
    if (sec && !INDUSTRY_TAXONOMY[p].includes(sec)) return { data, error: `${sec} is not under ${p}.` };
  }
  if (kind === "datapoints") data.unit = MARKET_METRICS[String(data.metric)]?.unit ?? null;
  return { data };
}

function revalidateAll() {
  revalidatePath("/market-intel", "layout");
}

export async function saveRecordAction(kind: string, id: string | null, formData: FormData): Promise<ActionResult> {
  await requireUser();
  if (!isRecordKind(kind)) return { error: "Unknown record type." };
  const { data, error } = parseRecord(kind, formData);
  if (error) return { error };

  const d = delegateFor(kind);
  let savedId = id;
  try {
    if (id) await d.update({ where: { id }, data });
    else savedId = String((await d.create({ data })).id);
  } catch (e) {
    const msg = String(e);
    if (msg.includes("Unique constraint")) {
      return { error: kind === "marks" ? "A mark for this fund, company and date already exists." : "That record already exists." };
    }
    return { error: "Could not save: " + msg.slice(0, 200) };
  }
  revalidateAll();
  const next = formData.get("_next");
  redirect(typeof next === "string" && next.startsWith("/") ? next : `/market-intel/data/${kind}/${savedId}?saved=1`);
}

export async function deleteRecordAction(kind: string, id: string) {
  await requireUser();
  if (!isRecordKind(kind)) return;
  await delegateFor(kind).delete({ where: { id } });
  revalidateAll();
  redirect(`/market-intel/data/${kind}?deleted=1`);
}

// ---------------------------------------------------------------------------
// Report library documents
// ---------------------------------------------------------------------------

const CATEGORIES = ["MARKET_REPORT", "FUND_LP", "DEAL", "MACRO", "TEMPLATE", "OTHER"] as const;

function parseDocument(formData: FormData) {
  const s = (k: string) => {
    const v = formData.get(k);
    return typeof v === "string" && v.trim() ? v.trim() : null;
  };
  const primary = s("primaryIndustry");
  const secondary = s("secondaryIndustry");
  if (primary && !INDUSTRY_TAXONOMY[primary]) return { error: "Pick a primary industry from the list." };
  if (secondary && (!primary || !INDUSTRY_TAXONOMY[primary].includes(secondary))) return { error: `${secondary} is not under ${primary}.` };
  const category = s("category") ?? "OTHER";
  if (!(CATEGORIES as readonly string[]).includes(category)) return { error: "Unknown category." };
  const title = s("title");
  if (!title) return { error: "Title is required." };
  const url = s("sourceUrl");
  if (url && !/^https?:\/\//i.test(url)) return { error: "Source URL must start with http:// or https://" };
  const pe = s("periodEnd");
  const periodEnd = pe ? new Date(`${pe}T00:00:00Z`) : null;
  return {
    data: {
      title,
      category: category as (typeof CATEGORIES)[number],
      publisher: s("publisher"),
      primaryIndustry: primary,
      secondaryIndustry: secondary,
      period: s("period"),
      periodEnd: periodEnd && !Number.isNaN(periodEnd.getTime()) ? periodEnd : null,
      sourceUrl: url,
      summary: s("summary"),
      notes: s("notes"),
    },
  };
}

export async function saveDocumentAction(id: string | null, formData: FormData): Promise<ActionResult> {
  await requireUser();
  const parsed = parseDocument(formData);
  if ("error" in parsed) return { error: parsed.error };
  let docId = id;
  if (id) await prisma.researchDocument.update({ where: { id }, data: parsed.data });
  else docId = (await prisma.researchDocument.create({ data: parsed.data })).id;
  revalidateAll();
  redirect(`/market-intel/library/${docId}?saved=1`);
}

/** Removes a link-only document from the index. Dropbox-backed files are removed by deleting them in Dropbox. */
export async function deleteDocumentAction(id: string) {
  await requireUser();
  const doc = await prisma.researchDocument.findUnique({ where: { id } });
  if (!doc) redirect("/market-intel/library");
  if (doc.dropboxFileId) redirect(`/market-intel/library/${id}?error=${encodeURIComponent("This file lives in Dropbox; remove it there and re-sync.")}`);
  await prisma.researchDocument.delete({ where: { id } });
  revalidateAll();
  redirect("/market-intel/library?deleted=1");
}
