import type { Metadata } from "next";
import Link from "next/link";
import { FilterBar } from "@/components/filter-bar";
import { rangeName, readFilters, withFilters, type Params } from "@/lib/filters";
import { count, dayOf, duration } from "@/lib/format";
import { PAGE, here, leadsFor } from "@/lib/store";
import { LEAD_STATUSES, SOURCES, isKey } from "@/lib/words";

export const metadata: Metadata = { title: "Leads" };
const STATUS = { "": "All", waiting: "Without a reply", ...LEAD_STATUSES };

export default async function Leads({ searchParams }: { searchParams: Promise<Params> }) {
  const b = (await here())!, params = await searchParams, f = readFilters(params, b.today);
  const status = params.status === "waiting" || isKey(LEAD_STATUSES, params.status) ? params.status : undefined;
  const page = Math.max(1, Math.min(1000, Math.floor(Number(params.page)) || 1));
  const { leads, count: all } = await leadsFor(f, status, page);
  const to = (n: number) => withFilters("/leads", f, b.today, { status, page: n > 1 ? String(n) : undefined });
  return (
    <>
      <h1>Leads</h1>
      <div className="mt-5"><FilterBar filters={f} today={b.today} more={{ name: "status", label: "Status", value: status ?? "", options: STATUS }} /></div>
      <div className="results">
        <p className="mt-6 text-muted" role="status">{count(all, "lead")}, {rangeName(f).toLowerCase()}</p>
        {leads.length ? (
          <ul className="panel mt-2 divide-y divide-line overflow-hidden">
            {leads.map((l) => {
              const waits = !l.first_reply_at && l.status === "new", minutes = (b.now.getTime() - new Date(l.created_at).getTime()) / 60_000;
              return (
                <li key={l.id} className="row grid grid-cols-[1fr_auto] gap-x-4 px-4 py-3 md:grid-cols-[1.3fr_1.2fr_1fr_1fr_8rem] md:items-baseline">
                  <Link href={`/leads/${l.id}`} prefetch={false} className="whole font-semibold">{l.name}</Link>
                  <span className="text-right md:order-last">{LEAD_STATUSES[l.status]}</span>
                  <span className="col-span-2 md:col-span-1">{l.service}</span>
                  <span className="text-muted">{SOURCES[l.source]}, {dayOf(b.time_zone, l.created_at)}</span>
                  <span className={`num text-right md:text-left ${waits && minutes > b.reply_target_minutes ? "font-semibold text-late" : "text-muted"}`}>{waits ? `waiting ${duration(minutes)}` : l.reply_minutes === null ? "no reply" : `replied in ${duration(l.reply_minutes)}`}</span>
                </li>
              );
            })}
          </ul>
        ) : <p className="panel mt-2 p-5">{page > 1 ? "There is no such page." : "No lead matches these choices."} <Link href="/leads" className="link">Show this month&rsquo;s leads</Link></p>}
        {all > PAGE && (
          <nav aria-label="Pages" className="mt-4 flex items-center gap-3">
            {page > 1 && <Link href={to(page - 1)} className="button-quiet">Newer</Link>}
            <span className="num text-muted">Page {page} of {Math.ceil(all / PAGE)}</span>
            {page * PAGE < all && <Link href={to(page + 1)} className="button-quiet">Older</Link>}
          </nav>
        )}
      </div>
    </>
  );
}
