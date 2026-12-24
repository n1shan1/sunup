import { count, percent, shortDay, span } from "@/lib/format";
import type { Week } from "@/lib/store";
import { SOURCES, type Source } from "@/lib/words";

/** One small chart for each source. All share one scale, so their heights can be compared. */
export function LeadsByWeek({ weeks, only }: { weeks: Week[]; only?: Source }) {
  const sources = only ? [only] : (Object.keys(SOURCES) as Source[]);
  const top = Math.max(2, ...weeks.flatMap((w) => sources.map((s) => w.leads[s] ?? 0)));
  const cut = weeks.some((w) => !w.whole);
  return (
    <figure>
      <div className={`grid gap-x-8 gap-y-7 ${only ? "" : "sm:grid-cols-2"}`} aria-hidden="true">
        {sources.map((s) => (
          <div key={s}>
            <p className="flex justify-between"><span className="font-semibold">{SOURCES[s]}</span><span className="text-muted">{weeks.reduce((n, w) => n + (w.leads[s] ?? 0), 0)}</span></p>
            <div className="mt-2 grid grid-cols-[1.25rem_1fr] text-sm text-muted">
              <span className="-mt-2">{top}</span>
              <div className="flex h-20 items-end gap-0.5 border-t border-b border-line">
                {weeks.map((w) => {
                  const n = w.leads[s] ?? 0;
                  return <div key={w.from} className="tip relative flex h-full flex-1 items-end justify-center" data-tip={`${span(w.from, w.to)}: ${count(n, "lead")}`}><i className={`block w-full max-w-6 rounded-t-sm ${w.whole ? "bg-accent" : "bg-accent-half"}`} style={{ height: `${(n / top) * 100}%` }} /></div>;
                })}
              </div>
              <span />
              <p className="mt-1 flex justify-between"><span>{shortDay(weeks[0].from)}</span>{weeks.length > 1 && <span>{shortDay(weeks.at(-1)!.from)}</span>}</p>
            </div>
          </div>
        ))}
      </div>
      <figcaption className="mt-4 text-sm text-muted">Weeks start on Monday.{cut && " Lighter bars are weeks that the chosen period cuts short."}</figcaption>
      <details className="mt-1 text-sm">
        <summary className="inline-flex min-h-11 cursor-pointer items-center text-accent underline underline-offset-4">Show as a table</summary>
        <div className="overflow-x-auto" tabIndex={0} role="group" aria-label="Leads by week and source">
          <table className="plain w-full">
            <thead><tr><th scope="col">Week</th>{sources.map((s) => <th key={s} scope="col" className="text-right">{SOURCES[s]}</th>)}</tr></thead>
            <tbody>{weeks.map((w) => <tr key={w.from}><th scope="row">{span(w.from, w.to)}</th>{sources.map((s) => <td key={s} className="text-right">{w.leads[s] ?? 0}</td>)}</tr>)}</tbody>
          </table>
        </div>
      </details>
    </figure>
  );
}

/** How far the leads of the period have come. Each bar is part of the first one. */
export function LeadPath({ path }: { path: { leads: number; replied: number; booked: number; quoted: number; won: number } }) {
  const steps = [["Came in", path.leads], ["Got a reply", path.replied], ["Booked a visit", path.booked], ["Got a quote", path.quoted], ["Became a job", path.won]] as const;
  return (
    <ol className="grid gap-4">
      {steps.map(([name, n], i) => (
        <li key={name}>
          <p className="flex justify-between gap-4"><span>{name}</span><span><strong className="font-semibold">{n}</strong>{i > 0 && path.leads > 0 && <span className="text-muted"> ({percent(n, path.leads)})</span>}</span></p>
          <div className="mt-1 h-3 bg-track" aria-hidden="true"><i className="block h-full rounded-r-sm bg-accent" style={{ width: path.leads ? `${(n / path.leads) * 100}%` : 0 }} /></div>
        </li>
      ))}
    </ol>
  );
}
