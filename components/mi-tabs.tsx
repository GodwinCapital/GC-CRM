"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { clsx } from "clsx";

const TABS = [
  { href: "/market-intel", label: "Industries", exact: true },
  { href: "/market-intel/data/comps", label: "Priced Deals & Comps" },
  { href: "/market-intel/data/marks", label: "LP Marks" },
  { href: "/market-intel/data/datapoints", label: "Report Data" },
  { href: "/market-intel/data/macro", label: "Macro" },
  { href: "/market-intel/library", label: "Report Library" },
  { href: "/market-intel/compare", label: "Compare" },
  { href: "/market-intel/benchmark", label: "Benchmark a Deal" },
  { href: "/market-intel/import", label: "Bulk Import" },
];

export function MiTabs() {
  const pathname = usePathname();
  const isIndustry = /^\/market-intel\/(?!data|library|compare|benchmark|import)[^/]+$/.test(pathname);
  return (
    <div className="mb-6 -mt-2 flex gap-1 overflow-x-auto border-b border-slate-200 dark:border-slate-800">
      {TABS.map((t) => {
        const active = t.exact ? pathname === t.href || isIndustry : pathname.startsWith(t.href);
        return (
          <Link
            key={t.href}
            href={t.href}
            className={clsx(
              "-mb-px whitespace-nowrap border-b-2 px-3 py-2 text-sm font-medium transition",
              active
                ? "border-emerald-500 text-emerald-700 dark:text-emerald-400"
                : "border-transparent text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
            )}
          >
            {t.label}
          </Link>
        );
      })}
    </div>
  );
}
