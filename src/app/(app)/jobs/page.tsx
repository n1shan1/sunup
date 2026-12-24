import type { Metadata } from "next";
import Link from "next/link";
import type { Params } from "@/lib/filters";
import { addDays, clock, count, longDay, near } from "@/lib/format";
import { here, schedule, type Plan } from "@/lib/store";
import { JOB_STATUSES, word } from "@/lib/words";

export const metadata: Metadata = { title: "Jobs" };

export default async function Jobs({ searchParams }: { searchParams: Promise<Params> }) {
  const b = (await here())!, past = (await searchParams).show === "past";
  const all = (await (past ? schedule(addDays(b.today, -90), addDays(b.today, -1)) : schedule(b.today, addDays(b.today, 90)))).filter((p) => p.kind === "job");
  if (past) all.reverse();
  const days = Map.groupBy(all, (p) => p.day);
  const free = all.filter((p) => !p.technician && p.status === "scheduled").length;
  return (
    <>
      <h1>Jobs</h1>
      <nav aria-label="Which jobs" className="mt-5 flex gap-2">
        {[["/jobs", "From today", !past], ["/jobs?show=past", "Last 90 days", past]].map(([href, name, on]) => <Link key={String(href)} href={String(href)} aria-current={on ? "page" : undefined} className="button-quiet aria-[current]:border-accent aria-[current]:bg-accent-soft">{name}</Link>)}
      </nav>
      <p className="mt-6 text-muted">{count(all.length, "job")}{free > 0 && <>, <span className="font-semibold text-ink">{free} without a technician</span></>}</p>
      {!all.length && <p className="panel mt-3 p-5">No jobs here. When you mark a quote as won, its job shows up on this page.</p>}
      {[...days].map(([day, jobs]) => (
        <section key={day} className="mt-6">
          <h2 className="text-base">{["today", "tomorrow", "yesterday"].includes(near(day, b.today)) ? `${near(day, b.today)[0].toUpperCase()}${near(day, b.today).slice(1)}, ${longDay(day)}` : longDay(day)}</h2>
          <ul className="panel mt-2 divide-y divide-line overflow-hidden">{jobs.map((j) => <JobRow key={j.id} job={j} zone={b.time_zone} today={b.today} />)}</ul>
        </section>
      ))}
    </>
  );
}

function JobRow({ job: j, zone, today }: { job: Plan; zone: string; today: string }) {
  return (
    <li className="row grid grid-cols-[4.75rem_1fr_auto] items-baseline gap-x-3 px-4 py-3 md:grid-cols-[4.75rem_1.2fr_1.2fr_1fr_7rem]">
      <time dateTime={j.at}>{clock(zone, j.at)}</time>
      <Link href={`/jobs/${j.id}`} prefetch={false} className="whole font-semibold">{j.name}</Link>
      <span className="text-right md:order-last">{word(JOB_STATUSES, j.status)}</span>
      <span className="col-span-2 col-start-2 md:col-span-1 md:col-start-auto">{j.service}</span>
      <span className={`col-span-2 col-start-2 md:col-span-1 md:col-start-auto ${j.technician ? "text-muted" : j.status !== "scheduled" ? "text-muted" : j.day <= today ? "font-semibold text-late" : "font-semibold"}`}>{j.technician ?? "No technician"}</span>
    </li>
  );
}
