import { notFound } from "next/navigation";
import { Card, PageHeader } from "@/components/ui";
import { RecordForm } from "@/components/record-form";
import { saveRecordAction } from "@/lib/market-intel-actions";
import { RECORD_KINDS, fieldsOf, isRecordKind } from "@/lib/market-intel-fields";
import { documentOptions } from "@/lib/market-intel-records";

export default async function NewRecordPage({
  params,
  searchParams,
}: {
  params: Promise<{ kind: string }>;
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const { kind } = await params;
  if (!isRecordKind(kind)) notFound();
  const sp = await searchParams;
  const spec = RECORD_KINDS[kind];
  const fields = fieldsOf(kind);
  // Prefill from the query string (e.g. from an industry page or a report)
  const initial: Record<string, unknown> = {};
  for (const f of fields) if (sp[f.name]) initial[f.name] = f.type === "date" ? new Date(sp[f.name]!) : sp[f.name];
  const extra = kind === "datapoints" ? { documentId: await documentOptions() } : undefined;

  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader title={`Add ${spec.singular.toLowerCase()}`} description={spec.description} />
      <Card>
        <RecordForm
          fields={fields}
          action={saveRecordAction.bind(null, kind, null)}
          initial={initial}
          submitLabel={`Add ${spec.singular.toLowerCase()}`}
          next={sp.next && sp.next.startsWith("/") ? sp.next : undefined}
          extraOptions={extra}
        />
      </Card>
    </div>
  );
}
