"use client";

import { useState } from "react";
import { INDUSTRY_TAXONOMY, PRIMARY_INDUSTRIES } from "@/lib/taxonomy";
import { Field, selectClass } from "@/components/ui";

export function IndustrySelects({ primary: p0, secondary: s0, required }: { primary?: string | null; secondary?: string | null; required?: boolean }) {
  const [primary, setPrimary] = useState(p0 ?? "");
  return (
    <>
      <Field label={`Primary industry${required ? " *" : ""}`} htmlFor="primaryIndustry">
        <select id="primaryIndustry" name="primaryIndustry" value={primary} onChange={(e) => setPrimary(e.target.value)} className={selectClass} required={required}>
          <option value="">—</option>
          {PRIMARY_INDUSTRIES.map((p) => (
            <option key={p}>{p}</option>
          ))}
        </select>
      </Field>
      <Field label="Secondary industry" htmlFor="secondaryIndustry">
        <select id="secondaryIndustry" name="secondaryIndustry" key={primary} defaultValue={primary === p0 ? (s0 ?? "") : ""} className={selectClass} disabled={!primary}>
          <option value="">— (whole industry)</option>
          {(INDUSTRY_TAXONOMY[primary] ?? []).map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
      </Field>
    </>
  );
}
