"use client";

import { useState, useTransition } from "react";
import { AlertCircle } from "lucide-react";
import { Button, Field, inputClass, selectClass, textareaClass } from "@/components/ui";
import { IndustrySelects } from "@/components/industry-selects";

type Action = (formData: FormData) => Promise<{ error?: string } | undefined>;

const CATEGORIES: [string, string][] = [
  ["MARKET_REPORT", "Market Report"],
  ["FUND_LP", "Fund / LP"],
  ["DEAL", "Deal"],
  ["MACRO", "Macro"],
  ["TEMPLATE", "Template"],
  ["OTHER", "Other"],
];

export type DocValues = {
  title?: string | null;
  category?: string | null;
  publisher?: string | null;
  primaryIndustry?: string | null;
  secondaryIndustry?: string | null;
  period?: string | null;
  periodEnd?: Date | string | null;
  sourceUrl?: string | null;
  summary?: string | null;
  notes?: string | null;
};

export function DocumentForm({ action, initial, submitLabel = "Save", fromDropbox }: { action: Action; initial?: DocValues; submitLabel?: string; fromDropbox?: boolean }) {
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const pe = initial?.periodEnd ? new Date(initial.periodEnd).toISOString().slice(0, 10) : "";

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        setError(null);
        startTransition(async () => {
          const r = await action(fd);
          if (r?.error) setError(r.error);
        });
      }}
      className="space-y-4"
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Field label="Title *" htmlFor="title" className="sm:col-span-2">
          <input id="title" name="title" defaultValue={initial?.title ?? ""} className={inputClass} required />
        </Field>
        <Field label="Category" htmlFor="category">
          <select id="category" name="category" defaultValue={initial?.category ?? "MARKET_REPORT"} className={selectClass}>
            {CATEGORIES.map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Publisher" htmlFor="publisher">
          <input id="publisher" name="publisher" defaultValue={initial?.publisher ?? ""} placeholder="Houlihan Lokey, Harris Williams…" className={inputClass} />
        </Field>
        <IndustrySelects primary={initial?.primaryIndustry} secondary={initial?.secondaryIndustry} />
        <Field label="Period label" htmlFor="period">
          <input id="period" name="period" defaultValue={initial?.period ?? ""} placeholder="Q3 2026" className={inputClass} />
        </Field>
        <Field label="Period end" htmlFor="periodEnd">
          <input id="periodEnd" name="periodEnd" type="date" defaultValue={pe} className={inputClass} />
        </Field>
        <Field label="Source URL" htmlFor="sourceUrl">
          <input id="sourceUrl" name="sourceUrl" defaultValue={initial?.sourceUrl ?? ""} placeholder="https://" className={inputClass} />
        </Field>
      </div>
      <Field label="Key takeaways" htmlFor="summary">
        <textarea id="summary" name="summary" defaultValue={initial?.summary ?? ""} className={textareaClass} placeholder="What the report says about valuations, activity, leverage. Cite pages." />
      </Field>
      <Field label="Notes" htmlFor="notes">
        <textarea id="notes" name="notes" defaultValue={initial?.notes ?? ""} className={textareaClass} />
      </Field>
      {fromDropbox && (
        <p className="text-xs text-slate-500">
          This file is synced from Dropbox. Title, category, publisher, industry and period are re-read from its folder and name on each sync if the file moves or changes;
          takeaways, notes and source URL are kept.
        </p>
      )}
      {error && (
        <div className="flex items-center gap-2 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-600 dark:bg-red-950 dark:text-red-400">
          <AlertCircle size={16} /> {error}
        </div>
      )}
      <Button type="submit" disabled={pending}>
        {pending ? "Saving…" : submitLabel}
      </Button>
    </form>
  );
}
