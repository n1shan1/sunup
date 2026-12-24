/** Dates here are texts such as "2026-12-24", a day in the business's time zone. */
const parse = (day: string) => new Date(`${day}T00:00:00Z`);
export const addDays = (day: string, days: number) => new Date(parse(day).getTime() + days * 86_400_000).toISOString().slice(0, 10);
export const daysBetween = (from: string, to: string) => Math.round((parse(to).getTime() - parse(from).getTime()) / 86_400_000);
export const isDay = (text: unknown): text is string => typeof text === "string" && /^\d{4}-\d{2}-\d{2}$/.test(text) && !Number.isNaN(parse(text).getTime()) && parse(text).toISOString().startsWith(text);

const as = (options: Intl.DateTimeFormatOptions) => { const f = new Intl.DateTimeFormat("en-US", { timeZone: "UTC", ...options }); return (day: string) => f.format(parse(day)); };
export const shortDay = as({ month: "short", day: "numeric" });
export const longDay = as({ weekday: "long", month: "long", day: "numeric" });
export const weekday = as({ weekday: "short" });

export const dayIn = (zone: string, at: Date | string) => new Intl.DateTimeFormat("sv-SE", { timeZone: zone }).format(new Date(at));
/** "7:41 am" */
export const clock = (zone: string, at: Date | string) => new Intl.DateTimeFormat("en-US", { timeZone: zone, hour: "numeric", minute: "2-digit" }).format(new Date(at)).replace(/\s([AP]M)$/, (_, m: string) => ` ${m.toLowerCase()}`);
/** "Dec 24" */
export const dayOf = (zone: string, at: Date | string) => shortDay(dayIn(zone, at));

/** "Dec 1 to 24", "Nov 25 to Dec 24", or "Dec 24" */
export function span(from: string, to: string): string {
  if (from === to) return shortDay(from);
  return `${shortDay(from)} to ${from.slice(0, 7) === to.slice(0, 7) ? Number(to.slice(8)) : shortDay(to)}`;
}
/** "today", "tomorrow", "yesterday", or "Dec 28" */
export function near(day: string, today: string): string {
  return { "-1": "yesterday", 0: "today", 1: "tomorrow" }[daysBetween(today, day)] ?? shortDay(day);
}

/** "6 min", "2 h 5 min", "3 days 4 h" */
export function duration(minutes: number): string {
  const m = Math.max(0, Math.round(minutes));
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60), days = Math.floor(h / 24);
  if (days) return `${days} ${days === 1 ? "day" : "days"}${h % 24 ? ` ${h % 24} h` : ""}`;
  return `${h} h${m % 60 ? ` ${m % 60} min` : ""}`;
}

const whole = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
const exact = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
export const money = (cents: number) => (cents % 100 ? exact : whole).format(cents / 100);
export const count = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString("en-US")} ${n === 1 ? one : many}`;
export const percent = (part: number, all: number) => `${Math.round((part / all) * 100)}%`;
