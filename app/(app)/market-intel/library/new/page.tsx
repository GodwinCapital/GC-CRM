import { Card, PageHeader } from "@/components/ui";
import { DocumentForm } from "@/components/document-form";
import { saveDocumentAction } from "@/lib/market-intel-actions";

export default function NewDocumentPage() {
  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader
        title="Add a report link"
        description="For a report you have as a web link only. Files belong in the Dropbox Database folder and appear here on sync."
      />
      <Card>
        <DocumentForm action={saveDocumentAction.bind(null, null)} submitLabel="Add report" />
      </Card>
    </div>
  );
}
