import { clsx } from "clsx";
import { fmtBench, MIN_PEERS, type BenchRow } from "@/lib/benchmark";
import { th, thR, td, tdR } from "@/components/market-intel-ui";

/** Range bar: peer min–max line, 25th–75th box, median tick, subject dot. */
function RangeBar({ r }: { r: BenchRow }) {
  if (r.min == null || r.max == null || r.p25 == null || r.p75 == null || r.median == null || r.peers < MIN_PEERS) {
    return <span className="text-xs text-slate-400">too few peers</span>;
  }
  const lo = Math.min(r.min, r.subject ?? r.min);
  const hi = Math.max(r.max, r.subject ?? r.max);
  const span = hi - lo || 1;
  const pct = (v: number) => ((v - lo) / span) * 100;
  return (
    <div className="relative h-4 w-48">
      <div className="absolute top-1/2 h-px -translate-y-1/2 bg-slate-300 dark:bg-slate-600" style={{ left: `${pct(r.min)}%`, width: `${pct(r.max) - pct(r.min)}%` }} />
      <div className="absolute top-1/2 h-2.5 -translate-y-1/2 rounded-sm bg-slate-300 dark:bg-slate-600" style={{ left: `${pct(r.p25)}%`, width: `${Math.max(pct(r.p75) - pct(r.p25), 1)}%` }} />
      <div className="absolute top-0 h-4 w-0.5 bg-slate-700 dark:bg-slate-200" style={{ left: `${pct(r.median)}%` }} />
      {r.subject != null && (
        <div
          className="absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-emerald-500 dark:border-slate-900"
          style={{ left: `${pct(r.subject)}%` }}
        />
      )}
    </div>
  );
}

export function BenchmarkTable({ rows, subjectLabel = "This deal" }: { rows: BenchRow[]; subjectLabel?: string }) {
  return (
    <div className="overflow-x-auto">
      <table className="min-w-full divide-y divide-slate-200 dark:divide-slate-800">
        <thead>
          <tr>
            <th className={th}>Metric</th>
            <th className={thR}>{subjectLabel}</th>
            <th className={thR}>Peers</th>
            <th className={thR}>25th</th>
            <th className={thR}>Median</th>
            <th className={thR}>75th</th>
            <th className={th}>Position</th>
            <th className={thR}>Percentile</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
          {rows.map((r) => (
            <tr key={r.key}>
              <td className={td}>{r.label}</td>
              <td className={clsx(tdR, "font-semibold text-slate-900 dark:text-white")}>{fmtBench(r.subject, r.unit)}</td>
              <td className={tdR}>{r.peers}</td>
              <td className={tdR}>{fmtBench(r.p25, r.unit)}</td>
              <td className={tdR}>{fmtBench(r.median, r.unit)}</td>
              <td className={tdR}>{fmtBench(r.p75, r.unit)}</td>
              <td className={td}>
                <RangeBar r={r} />
              </td>
              <td className={tdR}>
                {r.rank == null ? (
                  <span className="text-slate-400">{r.subject == null ? "no value" : "n/a"}</span>
                ) : (
                  <span>
                    {Math.round(r.rank * 100)}th <span className="text-xs text-slate-400">(higher = {r.higherIs})</span>
                  </span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-2 text-xs text-slate-500">
        Bar: line = peer min to max, box = 25th to 75th, tick = median, green dot = {subjectLabel.toLowerCase()}. A percentile is shown only when at
        least {MIN_PEERS} peers carry that metric.
      </p>
    </div>
  );
}
