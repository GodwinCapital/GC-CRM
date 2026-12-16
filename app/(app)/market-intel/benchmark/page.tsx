import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { Card, PageHeader, Button, Field, inputClass, selectClass, EmptyState } from "@/components/ui";
import { IndustrySelects } from "@/components/industry-selects";
import { BenchmarkTable } from "@/components/benchmark-table";
import { SectionTitle } from "@/components/market-intel-ui";
import { benchmark, type Subject } from "@/lib/benchmark";
import { RANGE_OPTIONS, parseRange, slugify } from "@/lib/market-intel";
import { INDUSTRY_TAXONOMY } from "@/lib/taxonomy";
import { dealDisplayName } from "@/lib/format";

type SP = Record<string, string | undefined>;

const INPUTS: { name: string; label: string; unit: string; pct?: boolean }[] = [
  { name: "enterpriseValue", label: "Enterprise value", unit: "$M" },
  { name: "revenue", label: "LTM revenue", unit: "$M" },
  { name: "ebitda", label: "LTM adj. EBITDA", unit: "$M" },
  { name: "evEbitda", label: "EV / EBITDA (blank = EV / EBITDA)", unit: "x" },
  { name: "revenueGrowth", label: "Revenue growth", unit: "%", pct: true },
  { name: "totalLeverage", label: "Total leverage", unit: "x" },
  { name: "seniorLeverage", label: "Senior leverage", unit: "x" },
  { name: "equityContribution", label: "Equity contribution", unit: "%", pct: true },
  { name: "debtSpreadBps", label: "Spread over SOFR", unit: "bps" },
  { name: "targetGrossIrr", label: "Underwritten gross IRR", unit: "%", pct: true },
  { name: "targetGrossMoic", label: "Underwritten gross MOIC", unit: "x" },
];

const n = (v: string | undefined) => {
  if (v == null || v.trim() === "") return null;
  const x = Number(v.replace(/[$,%x\s]/gi, ""));
  return Number.isFinite(x) ? x : null;
};

export default async function BenchmarkPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const deals = await prisma.deal.findMany({
    select: { id: true, projectName: true, companyName: true, primaryIndustry: true },
    orderBy: { dateReceived: "desc" },
  });
  const deal = sp.deal ? await prisma.deal.findUnique({ where: { id: sp.deal } }) : null;

  // Inputs: explicit query values win; a picked CRM deal fills the rest.
  const vals: SP = { ...sp };
  if (deal) {
    vals.primaryIndustry ??= deal.primaryIndustry ?? undefined;
    vals.secondaryIndustry ??= deal.secondaryIndustry ?? undefined;
    if (vals.enterpriseValue == null && deal.enterpriseValue != null) vals.enterpriseValue = String(deal.enterpriseValue);
    if (vals.revenue == null && deal.revenue != null) vals.revenue = String(deal.revenue);
    if (vals.ebitda == null && deal.ebitda != null) vals.ebitda = String(deal.ebitda);
  }
  const range = parseRange(sp.range ?? "3Y");
  const primary = vals.primaryIndustry && INDUSTRY_TAXONOMY[vals.primaryIndustry] ? vals.primaryIndustry : null;
  const secondary = primary && vals.secondaryIndustry && INDUSTRY_TAXONOMY[primary].includes(vals.secondaryIndustry) ? vals.secondaryIndustry : null;

  const subject: Subject = {};
  for (const i of INPUTS) {
    const v = n(vals[i.name]);
    (subject as Record<string, number | null>)[i.name] = v == null ? null : i.pct ? v / 100 : v;
  }
  const ratio = (a: number | null | undefined, b: number | null | undefined) => (a != null && b != null && b > 0 ? a / b : null);
  subject.evEbitda ??= ratio(subject.enterpriseValue, subject.ebitda);
  subject.evRevenue = ratio(subject.enterpriseValue, n(vals.revenue));
  subject.ebitdaMargin = ratio(subject.ebitda, n(vals.revenue));

  const result = primary
    ? await benchmark({ primary, secondary, range, subject, excludeKey: deal ? `crm-${deal.id}` : undefined })
    : null;

  return (
    <div>
      <PageHeader
        title="Benchmark a deal"
        description="Pick a CRM deal or type in terms, and see where they sit against logged comps and pipeline deals in the same industry."
      />
      <Card className="mb-4">
        <form className="flex flex-wrap items-end gap-3">
          <Field label="Load a CRM deal" htmlFor="deal" className="min-w-[280px] flex-1">
            <select id="deal" name="deal" defaultValue={sp.deal ?? ""} className={selectClass}>
              <option value="">—</option>
              {deals.map((d) => (
                <option key={d.id} value={d.id}>
                  {dealDisplayName(d)}
                  {d.primaryIndustry ? ` · ${d.primaryIndustry}` : ""}
                </option>
              ))}
            </select>
          </Field>
          <input type="hidden" name="range" value={range} />
          <Button type="submit" variant="secondary">
            Load deal
          </Button>
        </form>
      </Card>
      <Card className="mb-6">
        <form className="space-y-5">
          {deal && <input type="hidden" name="deal" value={deal.id} />}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <IndustrySelects primary={primary} secondary={secondary} required />
            <Field label="Peer window" htmlFor="range">
              <select id="range" name="range" defaultValue={range} className={selectClass}>
                {RANGE_OPTIONS.map((r) => (
                  <option key={r.key} value={r.key}>
                    Last {r.label}
                  </option>
                ))}
              </select>
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-4 md:grid-cols-4 xl:grid-cols-6">
            {INPUTS.map((i) => (
              <Field key={i.name} label={`${i.label} (${i.unit})`} htmlFor={i.name}>
                <input id={i.name} name={i.name} defaultValue={vals[i.name] ?? ""} inputMode="decimal" className={inputClass} />
              </Field>
            ))}
          </div>
          <div className="flex items-center gap-3">
            <Button type="submit">Benchmark</Button>
            <p className="text-xs text-slate-500">
              Loading a CRM deal fills industry, EV, revenue and EBITDA from the deal record; add its terms here to rank them too. Percent fields take points (12 = 12%).
            </p>
          </div>
        </form>
      </Card>

      {!result ? (
        <EmptyState title="Pick an industry to benchmark against" />
      ) : (
        <Card>
          <SectionTitle
            note={
              <>
                {result.peerCount} peers · {secondary ?? primary} · last {range} ·{" "}
                <Link href={`/market-intel/${slugify(primary!)}?range=${range}${secondary ? `&sub=${slugify(secondary)}` : ""}`} className="underline">
                  industry view
                </Link>
              </>
            }
          >
            {deal ? dealDisplayName(deal) : "Your terms"} vs market
          </SectionTitle>
          <BenchmarkTable rows={result.rows} subjectLabel={deal ? "This deal" : "Your terms"} />
        </Card>
      )}
    </div>
  );
}
