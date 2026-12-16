import { prisma } from "@/lib/prisma";
import { RangeKey, RANGE_OPTIONS, rangeStart } from "@/lib/market-intel";
import { RECORD_KINDS, fieldsOf, deriveComp, deriveMark, type RecordKind } from "@/lib/market-intel-fields";

// Loosely-typed delegate so one code path serves all four record tables.
type Delegate = {
  findMany(args: object): Promise<Record<string, unknown>[]>;
  findUnique(args: object): Promise<Record<string, unknown> | null>;
  count(args: object): Promise<number>;
  create(args: object): Promise<Record<string, unknown>>;
  update(args: object): Promise<Record<string, unknown>>;
  delete(args: object): Promise<Record<string, unknown>>;
};

export function delegateFor(kind: RecordKind): Delegate {
  const map = {
    comps: prisma.compTransaction,
    marks: prisma.fundPositionMark,
    datapoints: prisma.marketDataPoint,
    macro: prisma.macroObservation,
  };
  return map[kind] as unknown as Delegate;
}

export type RecordSearchParams = {
  q?: string;
  primary?: string;
  secondary?: string;
  range?: string;
  sort?: string;
  dir?: string;
  dealType?: string;
  sourceKind?: string;
  manager?: string;
  fundName?: string;
  metric?: string;
  series?: string;
  page?: string;
};

const TEXT_SEARCH: Record<RecordKind, string[]> = {
  comps: ["targetName", "acquirer", "sourceName", "citation", "notes"],
  marks: ["companyName", "fundName", "manager", "citation", "notes"],
  datapoints: ["sourceName", "citation", "notes"],
  macro: ["source"],
};

export function buildRecordWhere(kind: RecordKind, p: RecordSearchParams) {
  const spec = RECORD_KINDS[kind];
  const and: Record<string, unknown>[] = [];
  if (p.q) and.push({ OR: TEXT_SEARCH[kind].map((f) => ({ [f]: { contains: p.q, mode: "insensitive" } })) });
  if (spec.hasIndustry && p.primary) and.push({ primaryIndustry: p.primary });
  if (spec.hasIndustry && p.secondary) and.push({ secondaryIndustry: p.secondary });
  for (const f of spec.filters as readonly string[]) {
    const v = p[f as keyof RecordSearchParams];
    if (v) and.push({ [f]: v });
  }
  if (p.range && RANGE_OPTIONS.some((r) => r.key === p.range)) {
    and.push({ [spec.dateField]: { gte: rangeStart(p.range as RangeKey) } });
  }
  return and.length ? { AND: and } : {};
}

export const PAGE_SIZE = 100;

export async function listRecords(kind: RecordKind, p: RecordSearchParams) {
  const spec = RECORD_KINDS[kind];
  const where = buildRecordWhere(kind, p);
  const sortable = new Set(fieldsOf(kind).map((f) => f.name));
  const sort = p.sort && sortable.has(p.sort) ? p.sort : spec.dateField;
  const dir = p.dir === "asc" ? "asc" : "desc";
  const page = Math.max(1, Number(p.page) || 1);
  const d = delegateFor(kind);
  const [rows, total] = await Promise.all([
    d.findMany({
      where,
      // Prisma allows a nulls-last order only on optional columns; required spec fields are NOT NULL in the schema.
      orderBy: [{ [sort]: fieldsOf(kind).find((f) => f.name === sort)?.required ? dir : { sort: dir, nulls: "last" } }, { id: "asc" }],
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
    }),
    d.count({ where }),
  ]);
  return { rows: rows.map((r) => deriveRow(kind, r)), total, page, sort, dir };
}

export function deriveRow(kind: RecordKind, r: Record<string, unknown>) {
  if (kind === "comps") return deriveComp(r);
  if (kind === "marks") return deriveMark(r);
  return r;
}

export async function filterOptions(kind: RecordKind) {
  if (kind !== "marks") return {};
  const [managers, funds] = await Promise.all([
    prisma.fundPositionMark.findMany({ distinct: ["manager"], select: { manager: true }, orderBy: { manager: "asc" } }),
    prisma.fundPositionMark.findMany({ distinct: ["fundName"], select: { fundName: true }, orderBy: { fundName: "asc" } }),
  ]);
  return { manager: managers.map((m) => m.manager), fundName: funds.map((f) => f.fundName) };
}

export async function documentOptions() {
  const docs = await prisma.researchDocument.findMany({
    where: { category: "MARKET_REPORT" },
    select: { id: true, title: true, publisher: true },
    orderBy: [{ periodEnd: { sort: "desc", nulls: "last" } }, { title: "asc" }],
    take: 1000,
  });
  return docs.map((d) => ({ value: d.id, label: `${d.publisher ? d.publisher + " · " : ""}${d.title}` }));
}
