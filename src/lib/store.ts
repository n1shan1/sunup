import "server-only";
import { cache } from "react";
import { before, type Filters } from "./filters";
import { addDays, dayIn, daysBetween } from "./format";
import type { Row } from "./numbers";
import { businessNow, myBusiness, session, type Business } from "./session";
import type { JobStatus, LeadStatus, NumberKey, Source } from "./words";

// Types for the views. The generated ones say that every column of a view may be empty.
export type Lead = { id: string; name: string; phone: string; source: Source; service: string; urgency: string; status: LeadStatus; created_at: string; day: string; first_reply_at: string | null; reply_minutes: number | null; booked: boolean };
export type Need = { kind: "lead" | "quote" | "job"; record_id: string; lead_id: string; name: string; service: string; urgency: string; at: string | null; day: string; overdue: boolean };
export type Plan = { kind: "visit" | "job"; id: string; lead_id: string; name: string; address: string | null; service: string; at: string; day: string; status: string; technician: string | null };
export type Fact = { id: string; name: string; service: string; source: Source; lead_id: string; day: string | null };

/** The signed-in business with its own idea of now, for every page behind the start page. */
export const here = cache(async () => {
  const b = await myBusiness();
  if (!b) return null;
  const now = businessNow(b);
  return { ...b, now, today: dayIn(b.time_zone, now) };
});
export type Here = Business & { now: Date; today: string };

export async function attention(): Promise<Need[]> {
  const { data } = await (await session()).from("attention").select().order("overdue", { ascending: false }).order("at", { nullsFirst: false }).order("day").overrideTypes<Need[], { merge: false }>().throwOnError();
  // Water coming in goes first, however long the others have waited.
  return data.sort((a, b) => Number(b.kind === "lead" && b.urgency === "emergency") - Number(a.kind === "lead" && a.urgency === "emergency"));
}

/** Leads without a reply that are still inside the target time. */
export async function justArrived(b: Here): Promise<Lead[]> {
  const { data } = await (await session()).from("lead_fact").select().eq("status", "new").is("first_reply_at", null).gte("created_at", new Date(b.now.getTime() - b.reply_target_minutes * 60_000).toISOString()).order("created_at").overrideTypes<Lead[], { merge: false }>().throwOnError();
  return data;
}

export async function schedule(from: string, to: string): Promise<Plan[]> {
  const { data } = await (await session()).from("schedule").select().gte("day", from).lte("day", to).order("at").overrideTypes<Plan[], { merge: false }>().throwOnError();
  return data;
}

/** The numbers for the chosen days, and for as many days before. The second is missing if the records don't go back that far. */
export async function numbersFor(f: Filters): Promise<{ now: Row; was?: Row; earlier: { from: string; to: string } }> {
  const db = await session(), earlier = before(f);
  const [now, was] = await Promise.all([f, earlier].map(async ({ from, to }) => (await db.rpc("numbers", { p_from: from, p_to: to, p_source: f.source }).single().throwOnError()).data as Row));
  return { now, was: was.first_day && was.first_day <= earlier.from ? was : undefined, earlier };
}

export type Week = { from: string; to: string; whole: boolean; leads: Partial<Record<Source, number>> };
/** Every week of the chosen days, also the empty ones. The first and last may be cut off by the filter. */
export async function weeksFor(f: Filters): Promise<Week[]> {
  const { data } = await (await session()).rpc("leads_by_week", { p_from: f.from, p_to: f.to, p_source: f.source }).throwOnError();
  const monday = addDays(f.from, -((new Date(`${f.from}T00:00:00Z`).getUTCDay() + 6) % 7));
  return Array.from({ length: Math.floor(daysBetween(monday, f.to) / 7) + 1 }, (_, i) => {
    const from = addDays(monday, i * 7), to = addDays(from, 6);
    return { from: from < f.from ? f.from : from, to: to > f.to ? f.to : to, whole: from >= f.from && to <= f.to, leads: Object.fromEntries(data.filter((r) => r.week === from).map((r) => [r.source, r.leads])) };
  });
}
export const pathFor = async (f: Filters) => (await (await session()).rpc("lead_path", { p_from: f.from, p_to: f.to, p_source: f.source }).single().throwOnError()).data;

export const PAGE = 50;
export async function leadsFor(f: Filters, status: LeadStatus | "waiting" | undefined, page: number): Promise<{ leads: Lead[]; count: number }> {
  let query = (await session()).from("lead_fact").select("*", { count: "exact" }).gte("day", f.from).lte("day", f.to);
  if (f.source) query = query.eq("source", f.source);
  if (status === "waiting") query = query.eq("status", "new").is("first_reply_at", null);
  else if (status) query = query.eq("status", status);
  const { data, count, error } = await query.order("created_at", { ascending: false }).range((page - 1) * PAGE, page * PAGE - 1).overrideTypes<Lead[], { merge: false }>();
  if (error && error.code !== "PGRST103") throw error; // That code means: there is no such page.
  return { leads: data ?? [], count: count ?? 0 };
}

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
/** Nothing, if the record is missing or belongs to someone else. */
export async function leadById(id: string, owner: boolean) {
  if (!UUID.test(id)) return;
  const db = await session();
  const { data: lead } = await db.from("lead").select(`id, source, service, urgency, status, created_at,
    customer(name, phone, email, address, contact_consent),
    message(id, direction, channel, body, sent_at, delivery_status),
    appointment(id, starts_at, status, created_at),
    quote(id, status, valid_until, created_at, decided_at, job(id, status, scheduled_at, technician(name)))`)
    .eq("id", id).order("sent_at", { referencedTable: "message" }).order("created_at", { referencedTable: "appointment", ascending: false }).order("created_at", { referencedTable: "quote", ascending: false }).maybeSingle().throwOnError();
  if (!lead) return;
  const quoteIds = lead.quote.map((q) => q.id);
  const [{ data: activity }, money] = await Promise.all([
    db.from("activity").select("id, action, actor, detail, created_at").eq("lead_id", id).order("id", { ascending: false }).limit(30).throwOnError(),
    owner && quoteIds.length ? moneyFor(quoteIds) : undefined,
  ]);
  return { ...lead, activity, money };
}

/** Amounts. The database gives staff no rows here, whatever the app asks for. */
export async function moneyFor(quoteIds: string[]) {
  const db = await session();
  const [{ data: totals }, { data: lines }, { data: payments }] = await Promise.all([
    db.from("quote_total").select().in("id", quoteIds).throwOnError(),
    db.from("quote_line").select("quote_id, description, quantity, unit_price_cents").in("quote_id", quoteIds).order("id").throwOnError(),
    db.from("payment").select("id, quote_id, kind, amount_cents, status, settled_at").in("quote_id", quoteIds).order("settled_at", { nullsFirst: false }).throwOnError(),
  ]);
  return { total: Object.fromEntries(totals.map((t) => [t.id, t.total_cents])) as Record<string, number>, lines, payments };
}

export async function jobById(id: string, owner: boolean) {
  if (!UUID.test(id)) return;
  const db = await session();
  const { data: job } = await db.from("job").select("id, status, scheduled_at, technician_id, quote(id, lead_id, lead(service, customer(name, phone, address), message(body, direction, sent_at)))").eq("id", id).order("sent_at", { referencedTable: "quote.lead.message" }).maybeSingle().throwOnError();
  if (!job) return;
  const [{ data: technicians }, { data: activity }, money] = await Promise.all([
    db.from("technician").select("id, name").order("name").throwOnError(),
    db.from("activity").select("id, action, actor, detail, created_at").eq("record_id", id).order("id", { ascending: false }).throwOnError(),
    owner ? moneyFor([job.quote.id]) : undefined,
  ]);
  return { ...job, status: job.status as JobStatus, technicians, activity, money };
}

export type Counted = Fact & { at: string; counts: boolean; why?: string; value?: number; note?: string };
/** The records behind a number, with the ones it leaves out and why. */
export async function recordsFor(key: NumberKey, f: Filters): Promise<Counted[]> {
  const db = await session();
  const from = <T>(view: "lead_fact" | "visit_fact" | "decision_fact" | "payment_fact", at: string) => {
    let query = db.from(view as "lead_fact").select().gte("day", f.from).lte("day", f.to);
    if (f.source) query = query.eq("source", f.source);
    return query.order(at as "created_at", { ascending: false }).overrideTypes<T[], { merge: false }>().throwOnError();
  };
  if (key === "leads" || key === "reply" || key === "booking") {
    const { data } = await from<Lead>("lead_fact", "created_at");
    return data.map((l) => ({
      ...l, lead_id: l.id, at: l.created_at, counts: key !== "reply" || !!l.first_reply_at, why: "No reply yet",
      value: key === "reply" ? l.reply_minutes ?? undefined : undefined, note: key === "booking" ? (l.booked ? "Got a visit" : "No visit") : undefined,
    }));
  }
  if (key === "visits") {
    const { data } = await from<Fact & { created_at: string; counts: boolean; starts_at: string }>("visit_fact", "created_at");
    return data.map((v) => ({ ...v, at: v.created_at, why: "Cancelled", note: v.starts_at }));
  }
  if (key === "win" || key === "jobs") {
    const { data } = await from<Fact & { decided_at: string; won: boolean; won_job: boolean }>("decision_fact", "decided_at");
    return data.filter((d) => key === "win" || d.won).map((d) => ({ ...d, at: d.decided_at, counts: key === "win" || d.won_job, why: "The job was cancelled", note: key === "win" ? (d.won ? "Won" : "Lost") : undefined }));
  }
  const { data } = await from<Fact & { settled_at: string; counts: boolean; signed_cents: number; kind: string }>("payment_fact", "settled_at");
  let open = db.from("payment_fact").select().is("day", null);
  if (f.source) open = open.eq("source", f.source);
  const { data: unsettled } = await open.overrideTypes<(Fact & { signed_cents: number; status: string })[], { merge: false }>().throwOnError();
  return [
    ...data.map((p) => ({ ...p, at: p.settled_at, value: p.signed_cents, note: p.kind === "refund" ? "Refund" : "Payment" })),
    // These never moved money, so they have no day. They are listed to show that they were left out.
    ...unsettled.map((p) => ({ ...p, at: "", counts: false, why: p.status === "failed" ? "The payment failed" : "Still on its way", value: p.signed_cents })),
  ];
}
