import Link from "next/link";
import { clock } from "@/lib/format";
import type { Here, Plan } from "@/lib/store";
import { JOB_STATUSES, VISIT_STATUSES, word } from "@/lib/words";

/** The day from top to bottom. The space between two entries grows with the time between them. */
export function DayRail({ b, plans }: { b: Here; plans: Plan[] }) {
  if (!plans.length) return <p className="mt-4 text-muted">No visits and no jobs today. Book a visit from any <Link href="/leads" className="link">lead</Link>.</p>;
  const at = (p: Plan) => new Date(p.at).getTime();
  const next = plans.findIndex((p) => at(p) > b.now.getTime());
  const split = next < 0 ? plans.length : next;
  const gap = (from: number, to: number) => ({ paddingTop: `${Math.min(3.5, Math.max(0.75, ((to - from) / 3_600_000) * 0.9))}rem` });
  const now = (
    <li key="now" className="relative flex items-center gap-3 pt-3 text-accent" aria-label={`Now, ${clock(b.time_zone, b.now)}`}>
      <span className="num w-18 shrink-0 text-right font-semibold">{clock(b.time_zone, b.now)}</span><i className="z-[1] size-3 shrink-0 rounded-full bg-accent ring-4 ring-page" /><span className="h-0.5 flex-1 bg-accent" />
    </li>
  );
  return (
    <ol className="relative mt-3 before:absolute before:top-5 before:bottom-6 before:left-[5.56rem] before:w-px before:bg-line">
      {plans.map((p, i) => {
        const from = i === split ? b.now.getTime() : i ? at(plans[i - 1]) : at(p);
        return [i === split && now, (
          <li key={p.id} style={gap(from, at(p))}>
            <div className="row flex gap-3 rounded-lg py-1.5">
              <time dateTime={p.at} className="w-18 shrink-0 text-right">{clock(b.time_zone, p.at)}</time>
              <i className={`z-[1] mt-1.5 size-3 shrink-0 border-2 border-accent ring-4 ring-page ${p.kind === "visit" ? "rounded-full bg-page" : "rounded-[3px] bg-accent"}`} />
              <div className="min-w-0">
                <Link href={p.kind === "visit" ? `/leads/${p.lead_id}` : `/jobs/${p.id}`} prefetch={false} className="whole font-semibold">{p.name}</Link>
                <p>{p.kind === "visit" ? "Visit" : "Job"}: {p.service.toLowerCase()}</p>
                <p className="text-muted">{p.kind === "job" ? (p.technician ? `${p.technician}${p.status === "scheduled" ? "" : `, ${word(JOB_STATUSES, p.status).toLowerCase()}`}` : <span className="font-semibold text-late">No technician</span>) : p.status === "booked" ? p.address?.split(",").slice(0, 2).join(",") : word(VISIT_STATUSES, p.status)}</p>
              </div>
            </div>
          </li>
        )];
      })}
      {split === plans.length && now}
    </ol>
  );
}
