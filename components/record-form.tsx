"use client";

import { useState, useTransition } from "react";
import { clsx } from "clsx";
import { AlertCircle } from "lucide-react";
import { INDUSTRY_TAXONOMY, PRIMARY_INDUSTRIES } from "@/lib/taxonomy";
import { Button, Field, inputClass, selectClass, textareaClass } from "@/components/ui";
import { inputValue, type FieldSpec } from "@/lib/market-intel-fields";

type Action = (formData: FormData) => Promise<{ error?: string } | undefined>;

const UNIT_SUFFIX: Record<string, string> = { x: "x", $M: "$M", bps: "bps", yrs: "yrs", "%": "%" };

/**
 * Generic add/edit form driven by a field spec. Submits through a server
 * action without resetting the form, so a validation error keeps what was typed.
 */
export function RecordForm({
  fields,
  action,
  initial,
  submitLabel = "Save",
  next,
  extraOptions,
}: {
  fields: FieldSpec[];
  action: Action;
  initial?: Record<string, unknown>;
  submitLabel?: string;
  next?: string;
  extraOptions?: Record<string, { value: string; label: string }[]>;
}) {
  const [primary, setPrimary] = useState(String(initial?.primaryIndustry ?? ""));
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const groups = [...new Set(fields.map((f) => f.group))];

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    setError(null);
    startTransition(async () => {
      const res = await action(fd);
      if (res?.error) setError(res.error);
    });
  }

  function control(f: FieldSpec) {
    const id = `f-${f.name}`;
    const dv = inputValue(f, initial?.[f.name]);
    switch (f.type) {
      case "primary":
        return (
          <select id={id} name={f.name} value={primary} onChange={(e) => setPrimary(e.target.value)} className={selectClass} required={f.required}>
            <option value="">—</option>
            {PRIMARY_INDUSTRIES.map((p) => (
              <option key={p}>{p}</option>
            ))}
          </select>
        );
      case "secondary":
        return (
          <select id={id} name={f.name} key={primary} defaultValue={dv} className={selectClass} disabled={!primary}>
            <option value="">— (whole industry)</option>
            {(INDUSTRY_TAXONOMY[primary] ?? []).map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        );
      case "select": {
        const options = extraOptions?.[f.name] ?? f.options ?? [];
        return (
          <select id={id} name={f.name} defaultValue={dv} className={selectClass} required={f.required}>
            <option value="">—</option>
            {options.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        );
      }
      case "textarea":
        return <textarea id={id} name={f.name} defaultValue={dv} className={textareaClass} />;
      case "date":
        return <input id={id} name={f.name} type="date" defaultValue={dv} className={inputClass} required={f.required} />;
      case "number":
      case "percent":
        return (
          <div className="relative">
            <input id={id} name={f.name} inputMode="decimal" defaultValue={dv} className={clsx(inputClass, f.unit && "pr-12")} required={f.required} />
            {f.unit && (
              <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-xs text-slate-400">{UNIT_SUFFIX[f.unit]}</span>
            )}
          </div>
        );
      default:
        return <input id={id} name={f.name} defaultValue={dv} className={inputClass} required={f.required} />;
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-6">
      {next && <input type="hidden" name="_next" value={next} />}
      {groups.map((g) => (
        <fieldset key={g}>
          <legend className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-500">{g}</legend>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {fields
              .filter((f) => f.group === g)
              .map((f) => (
                <Field
                  key={f.name}
                  label={`${f.label}${f.required ? " *" : ""}`}
                  htmlFor={`f-${f.name}`}
                  className={f.wide ? "sm:col-span-2 lg:col-span-3" : undefined}
                >
                  {control(f)}
                  {f.hint && <p className="mt-1 text-xs text-slate-400">{f.hint}</p>}
                </Field>
              ))}
          </div>
        </fieldset>
      ))}
      {error && (
        <div className="flex items-center gap-2 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-600 dark:bg-red-950 dark:text-red-400">
          <AlertCircle size={16} /> {error}
        </div>
      )}
      <div className="flex items-center gap-3">
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : submitLabel}
        </Button>
        <p className="text-xs text-slate-400">Percent fields take percentage points (12 = 12%). $ in millions.</p>
      </div>
    </form>
  );
}
