import type { Metadata } from "next";
import Link from "next/link";
import { FilterBar } from "@/components/filter-bar";
import { rangeName, readFilters, withFilters, type Params } from "@/lib/filters";
import { clock, count, dayOf, duration, money, span } from "@/lib/format";
import { show } from "@/lib/numbers";
import { here, numbersFor, recordsFor, type Counted } from "@/lib/store";
import { ENOUGH, NUMBERS, SOURCES, isKey, type NumberKey } from "@/lib/words";
import NotFound from "../../not-found";

type Props = { params: Promise<{ key: string }>; searchParams: Promise<Params> };
const RECORDS: Record<NumberKey, [one: string, many: string]> = { leads: ["lead", "leads"], reply: ["lead", "leads"], visits: ["visit", "visits"], booking: ["lead", "leads"], jobs: ["won quote", "won quotes"], win: ["quote", "quotes"], money: ["payment or refund", "payments and refunds"] };
const LONG = 100;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { key } = await params;
  return isKey(NUMBERS, key) ? { title: NUMBERS[key].name } : { title: "Not found" };
}

export default async function NumberPage({ params, searchParams }: Props) {
  const { key } = await params;
  if (!isKey(NUMBERS, key)) return <NotFound />;
  const b = (await here())!, query = await searchParams, f = readFilters(query, b.today);
  const back = <p><Link href={withFilters("/today", f, b.today)} className="link inline-flex min-h-11 items-center">All numbers</Link></p>;
  if (key === "money" && b.role === "staff") return <>{back}<h1>{NUMBERS.money.name}</h1><p className="mt-3">Only the owner sees amounts.</p></>;

  const [{ now, was, earlier }, records] = await Promise.all([numbersFor(f), recordsFor(key, f)]);
  const n = show(now, was, b.role).find((x) => x.key === key)!;
  const counted = records.filter((r) => r.counts), left = records.filter((r) => !r.counts);
  return (
    <>
      {back}
      <h1>{NUMBERS[key].name}</h1>
      <p className="mt-1 max-w-[65ch] text-muted">{NUMBERS[key].rule} Records belong to {NUMBERS[key].counts}, in the time zone of the business.</p>
      <div className="mt-6"><FilterBar filters={f} today={b.today} /></div>
      <div className="results">
        <div className="mt-8 flex flex-wrap items-baseline gap-x-5 gap-y-1">
          <p className={n.value === undefined ? "text-2xl font-bold" : "num text-5xl font-bold tracking-tight"}>{n.value ?? "Not enough data"}</p>
          <p className="num text-muted">{n.how}{n.value === undefined ? `. It takes ${ENOUGH} to say something useful.` : <>, {rangeName(f).toLowerCase()}<br />{n.change}{was && `, ${span(earlier.from, earlier.to)}`}</>}</p>
        </div>
        <Records title={`${count(counted.length, ...RECORDS[key])} counted`} records={counted} name={key} zone={b.time_zone} />
        {left.length > 0 && <Records title={`${count(left.length, ...RECORDS[key])} not counted`} records={left} name={key} zone={b.time_zone} />}
      </div>
    </>
  );
}

function Records({ title, records, name, zone }: { title: string; records: Counted[]; name: NumberKey; zone: string }) {
  return (
    <section className="mt-10">
      <h2>{title}</h2>
      {!records.length && <p className="panel mt-3 p-5">No records in this period. Choose a longer one.</p>}
      {records.length > 0 && (
        <ul className="panel mt-3 divide-y divide-line overflow-hidden">
          {records.slice(0, LONG).map((r) => (
            <li key={r.id} className="row grid grid-cols-[1fr_auto] gap-x-4 px-4 py-2.5 md:grid-cols-[1.2fr_1.2fr_1fr_1fr] md:items-baseline">
              <Link href={`/leads/${r.lead_id}`} prefetch={false} className="whole font-semibold">{r.name}</Link>
              <span className="num text-right md:order-last">{r.counts ? value(name, r, zone) : r.why}</span>
              <span className="col-span-2 md:col-span-1">{r.service}</span>
              <span className="text-muted">{SOURCES[r.source]}{r.at && `, ${dayOf(zone, r.at)}, ${clock(zone, r.at)}`}</span>
            </li>
          ))}
        </ul>
      )}
      {records.length > LONG && <p className="mt-3 text-muted">The latest {LONG} are listed. All {records.length} are counted.</p>}
    </section>
  );
}

function value(name: NumberKey, r: Counted, zone: string): string {
  if (name === "reply") return duration(r.value ?? 0);
  if (name === "money") return `${r.note === "Refund" ? "Refund, " : ""}${money(r.value ?? 0)}`;
  if (name === "visits") return `for ${dayOf(zone, r.note!)}`;
  return r.note ?? "";
}
