"use client";

import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { useCallback, useTransition } from "react";
import { INDUSTRY_TAXONOMY, PRIMARY_INDUSTRIES } from "@/lib/taxonomy";
import { RANGE_OPTIONS } from "@/lib/market-intel";
import { inputClass, selectClass } from "@/components/ui";

export type FilterDef = { key: string; label: string; options: { value: string; label: string }[] };

export function MiFilterBar({ industry = true, filters = [], placeholder = "Search…" }: { industry?: boolean; filters?: FilterDef[]; placeholder?: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();
  const [pending, startTransition] = useTransition();
  const primary = sp.get("primary") ?? "";

  const set = useCallback(
    (updates: Record<string, string>) => {
      const next = new URLSearchParams(sp.toString());
      for (const [k, v] of Object.entries(updates)) {
        if (v) next.set(k, v);
        else next.delete(k);
      }
      next.delete("page");
      startTransition(() => router.push(`${pathname}?${next.toString()}`));
    },
    [router, pathname, sp]
  );

  return (
    <div className={`mb-4 flex flex-wrap items-center gap-2 ${pending ? "opacity-70" : ""}`}>
      <input defaultValue={sp.get("q") ?? ""} onChange={(e) => set({ q: e.target.value })} placeholder={placeholder} className={`${inputClass} w-56`} />
      {industry && (
        <>
          <select value={primary} onChange={(e) => set({ primary: e.target.value, secondary: "" })} className={`${selectClass} w-auto`}>
            <option value="">All industries</option>
            {PRIMARY_INDUSTRIES.map((p) => (
              <option key={p}>{p}</option>
            ))}
          </select>
          {primary && (
            <select value={sp.get("secondary") ?? ""} onChange={(e) => set({ secondary: e.target.value })} className={`${selectClass} w-auto max-w-[260px]`}>
              <option value="">All sub-sectors</option>
              {INDUSTRY_TAXONOMY[primary]?.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          )}
        </>
      )}
      {filters.map((f) => (
        <select key={f.key} value={sp.get(f.key) ?? ""} onChange={(e) => set({ [f.key]: e.target.value })} className={`${selectClass} w-auto max-w-[240px]`}>
          <option value="">{f.label}</option>
          {f.options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      ))}
      <select value={sp.get("range") ?? ""} onChange={(e) => set({ range: e.target.value })} className={`${selectClass} w-auto`}>
        <option value="">All dates</option>
        {RANGE_OPTIONS.map((r) => (
          <option key={r.key} value={r.key}>
            Last {r.label}
          </option>
        ))}
      </select>
      {[...sp.keys()].some((k) => k !== "sort" && k !== "dir") && (
        <button onClick={() => startTransition(() => router.push(pathname))} className="text-xs text-slate-500 underline hover:text-slate-800 dark:hover:text-slate-200">
          Clear
        </button>
      )}
    </div>
  );
}
