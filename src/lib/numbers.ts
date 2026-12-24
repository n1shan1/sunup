import { count, duration, money, percent } from "./format";
import { ENOUGH, type NumberKey } from "./words";

/** One row of the database's "numbers" function. */
export type Row = { leads: number; replied: number; reply_minutes: number | null; booked: number; visits: number; decided: number; won: number; won_jobs: number; money_cents: number | null; first_day: string | null };
export type Shown = {
  key: NumberKey;
  /** Nothing if there are too few records to say. */
  value?: string;
  /** How the value came about. */
  how: string;
  /** Against the period before, in words. */
  change: string;
};

const points = (r: Row, part: "booked" | "won", all: "leads" | "decided") => (r[all] < ENOUGH ? undefined : Math.round((r[part] / r[all]) * 100));

/** Turns database rows into what the owner reads. "was" is missing if the business has no records that old. */
export function show(now: Row, was: Row | undefined, role: "owner" | "staff"): Shown[] {
  const compare = <T extends number>(a: T | undefined, b: T | undefined, text: (n: number) => string, more: string, less: string) =>
    !was ? "No earlier records" : a === undefined ? "" : b === undefined ? "Too few records before" : a === b ? `Same as before (${text(b)})` : `${a > b ? more : less} than before (${text(b)})`.replace("#", text(Math.abs(a - b)));
  const counted = (key: "leads" | "visits" | "won_jobs") => compare(now[key], was?.[key], (n) => n.toLocaleString("en-US"), "# more", "# fewer");
  const rate = (part: "booked" | "won", all: "leads" | "decided") => {
    const [a, b] = [points(now, part, all), was && points(was, part, all)];
    return compare(a, b, (n) => `${n}%`, "# higher", "# lower").replace(/^(\d+)% (higher|lower)/, (_, n: string, w: string) => `${count(Number(n), "point")} ${w}`);
  };
  const minutes = (r?: Row) => (r && r.replied >= ENOUGH && r.reply_minutes !== null ? Math.round(r.reply_minutes) : undefined);
  const list: Shown[] = [
    { key: "leads", value: now.leads.toLocaleString("en-US"), how: count(now.leads, "lead"), change: counted("leads") },
    { key: "reply", value: minutes(now) === undefined ? undefined : duration(minutes(now)!), how: `The middle of ${count(now.replied, "first reply", "first replies")}`, change: compare(minutes(now), minutes(was), duration, "# slower", "# faster") },
    { key: "visits", value: now.visits.toLocaleString("en-US"), how: count(now.visits, "visit"), change: counted("visits") },
    { key: "booking", value: now.leads < ENOUGH ? undefined : percent(now.booked, now.leads), how: `${now.booked} of ${count(now.leads, "lead")}`, change: rate("booked", "leads") },
    { key: "jobs", value: now.won_jobs.toLocaleString("en-US"), how: count(now.won_jobs, "job"), change: counted("won_jobs") },
    { key: "win", value: now.decided < ENOUGH ? undefined : percent(now.won, now.decided), how: `${now.won} of ${count(now.decided, "answered quote")}`, change: rate("won", "decided") },
  ];
  if (role === "owner" && now.money_cents !== null) list.push({ key: "money", value: money(now.money_cents), how: "Payments minus refunds", change: compare(now.money_cents, was?.money_cents ?? undefined, money, "# more", "# less") });
  return list;
}
