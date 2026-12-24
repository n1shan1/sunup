import type { Metadata } from "next";
import Link from "next/link";
import { LeadPath, LeadsByWeek } from "@/components/charts";
import { FilterBar } from "@/components/filter-bar";
import { NumberList } from "@/components/number-list";
import { DayRail } from "@/components/day-rail";
import { rangeName, readFilters, type Params } from "@/lib/filters";
import { clock, count, duration, longDay, near, span } from "@/lib/format";
import { show } from "@/lib/numbers";
import { attention, here, justArrived, numbersFor, pathFor, schedule, weeksFor, type Here, type Lead, type Need } from "@/lib/store";

export const metadata: Metadata = { title: "Today" };

export default async function Today({ searchParams }: { searchParams: Promise<Params> }) {
  const b = (await here())!;
  const f = readFilters(await searchParams, b.today);
  const [needs, fresh, plans, { now, was, earlier }, weeks, path] = await Promise.all([attention(), justArrived(b), schedule(b.today, b.today), numbersFor(f), weeksFor(f), pathFor(f)]);
  return (
    <>
      <header className="flex flex-wrap items-baseline justify-between gap-x-6">
        <h1>{longDay(b.today)}</h1>
        <p className="text-muted"><time>{clock(b.time_zone, b.now)}</time> at {b.name}</p>
      </header>
      <div className="mt-6 grid gap-x-14 gap-y-12 lg:mt-8 lg:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]">
        <Attention b={b} needs={needs} fresh={fresh} />
        <section aria-labelledby="day">
          <h2 id="day">Today</h2>
          <DayRail b={b} plans={plans.filter((p) => p.status !== "cancelled")} />
        </section>
      </div>
      <section aria-labelledby="numbers" className="mt-16">
        <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
          <div><h2 id="numbers">{rangeName(f)}</h2><p className="text-muted">{span(f.from, f.to)}, compared with {span(earlier.from, earlier.to)}</p></div>
          <FilterBar filters={f} today={b.today} />
        </div>
        <div className="results">
          <NumberList numbers={show(now, was, b.role)} filters={f} today={b.today} role={b.role} />
          <div className="mt-12 grid gap-x-14 gap-y-12 lg:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]">
            <section aria-labelledby="weeks"><h2 id="weeks">Leads by week and source</h2><div className="mt-4"><LeadsByWeek weeks={weeks} only={f.source} /></div></section>
            <section aria-labelledby="path"><h2 id="path">From lead to won job</h2><p className="mt-1 mb-4 text-muted">Leads from this period, and how far they have come.</p><LeadPath path={path} /></section>
          </div>
        </div>
      </section>
    </>
  );
}

function Attention({ b, needs, fresh }: { b: Here; needs: Need[]; fresh: Lead[] }) {
  const of = (kind: Need["kind"]) => needs.filter((n) => n.kind === kind);
  const [leads, quotes, jobs] = [of("lead"), of("quote"), of("job")];
  return (
    <section aria-labelledby="needs">
      <h2 id="needs">Needs attention</h2>
      {!needs.length && <p className="panel mt-4 p-5">Nothing waits for you. When a lead has no reply for {count(b.reply_target_minutes, "minute")}, it shows up here.</p>}
      <Group title={`${count(leads.length, "lead")} without a reply`} hint={`for more than ${count(b.reply_target_minutes, "minute")}`} show={leads.length}>
        {leads.map((n) => <Item key={n.record_id} href={`/leads/${n.record_id}`} name={n.name} service={n.service} urgent={n.urgency === "emergency"} late when={<>waiting {duration((b.now.getTime() - new Date(n.at!).getTime()) / 60_000)}</>} />)}
      </Group>
      {fresh.map((l) => {
        const left = b.reply_target_minutes - (b.now.getTime() - new Date(l.created_at).getTime()) / 60_000;
        return <p key={l.id} className="mt-3 text-muted"><Link href={`/leads/${l.id}`} className="link">{l.name}</Link> just wrote about: {l.service.toLowerCase()}. {duration(Math.max(1, left))} left to reply on time.</p>;
      })}
      <Group title={`${count(quotes.length, "quote")} without an answer`} hint="ended, or ending this week" show={quotes.length}>
        {quotes.map((n) => <Item key={n.record_id} href={`/leads/${n.lead_id}#quote`} name={n.name} service={n.service} late={n.overdue} when={`${n.overdue ? "ended" : "ends"} ${near(n.day, b.today)}`} />)}
      </Group>
      <Group title={`${count(jobs.length, "job")} without a technician`} show={jobs.length}>
        {jobs.map((n) => <Item key={n.record_id} href={`/jobs/${n.record_id}`} name={n.name} service={n.service} late={n.overdue} when={`${near(n.day, b.today)}, ${clock(b.time_zone, n.at!)}`} />)}
      </Group>
    </section>
  );
}

function Group({ title, hint, show, children }: { title: string; hint?: string; show: number; children: React.ReactNode }) {
  if (!show) return null;
  return <div className="mt-4 first-of-type:mt-4 not-first-of-type:mt-7"><h3 className="font-semibold">{title} {hint && <span className="font-normal text-muted">{hint}</span>}</h3><ul className="panel mt-2 divide-y divide-line overflow-hidden">{children}</ul></div>;
}
function Item({ href, name, service, urgent, late, when }: { href: string; name: string; service: string; urgent?: boolean; late: boolean; when: React.ReactNode }) {
  return (
    <li className="row flex min-h-16 items-center justify-between gap-4 px-4 py-2.5">
      <div className="min-w-0"><Link href={href} prefetch={false} className="whole font-semibold">{name}</Link><p className="text-muted">{service}{urgent && <>, <strong className="font-semibold text-ink">emergency</strong></>}</p></div>
      <p className={`num shrink-0 text-right ${late ? "font-semibold text-late" : "text-muted"}`}>{when}</p>
    </li>
  );
}
