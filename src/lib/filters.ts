import { addDays, daysBetween, isDay, span } from "./format";
import { SOURCES, isKey, type Source } from "./words";

export const RANGES = { month: "This month", "30d": "Last 30 days", "90d": "Last 90 days", custom: "Choose dates" } as const;
export type Range = keyof typeof RANGES;
export type Filters = { range: Range; from: string; to: string; source?: Source };
export type Params = Record<string, string | string[] | undefined>;

/** In the first week, a month has too few days to say anything. The last 30 days are shown instead. */
export const usualRange = (today: string): Range => (Number(today.slice(8)) < 8 ? "30d" : "month");

/** Reads the filters from the address. Anything that makes no sense falls back to the usual range. */
export function readFilters(params: Params, today: string): Filters {
  const source = isKey(SOURCES, params.source) ? params.source : undefined;
  let range = isKey(RANGES, params.range) ? params.range : usualRange(today);
  if (range === "custom") {
    const [a, b] = [params.from, params.to];
    if (isDay(a) && isDay(b)) {
      const [from, last] = a <= b ? [a, b] : [b, a];
      const to = last > today ? today : last;
      if (from <= to && daysBetween(from, to) < 366) return { range, from, to, source };
    }
    range = usualRange(today);
  }
  const from = range === "month" ? `${today.slice(0, 8)}01` : addDays(today, range === "30d" ? -29 : -89);
  return { range, from, to: today, source };
}

/** The same number of days, right before. */
export function before({ from, to }: Pick<Filters, "from" | "to">) {
  const end = addDays(from, -1);
  return { from: addDays(end, -daysBetween(from, to)), to: end };
}

/** The address of a page with these filters. What is usual is left out. */
export function withFilters(path: string, f: Filters, today: string, extra: Record<string, string | undefined> = {}): string {
  const query = new URLSearchParams();
  if (f.range !== usualRange(today)) query.set("range", f.range);
  if (f.range === "custom") { query.set("from", f.from); query.set("to", f.to); }
  if (f.source) query.set("source", f.source);
  for (const [key, value] of Object.entries(extra)) if (value) query.set(key, value);
  return query.size ? `${path}?${query}` : path;
}
export const rangeName = (f: Filters) => (f.range === "custom" ? span(f.from, f.to) : RANGES[f.range]);
