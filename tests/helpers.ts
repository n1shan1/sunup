import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database.types";

export type Db = SupabaseClient<Database>;
const client = (key: "SUPABASE_SECRET_KEY" | "SUPABASE_PUBLISHABLE_KEY"): Db => createClient<Database>(process.env.SUPABASE_URL!, process.env[key]!, { auth: { persistSession: false } });
export const admin = client("SUPABASE_SECRET_KEY");
export const HOUSE_FORM = "00000000-0000-4000-8000-000000000008";

const users: string[] = [];
/** A signed-in owner. "empty" has a business without records, "demo" has the 90 days. */
export async function owner(kind: "empty" | "demo") {
  const db = client("SUPABASE_PUBLISHABLE_KEY");
  const { data, error } = await db.auth.signInAnonymously();
  if (error) throw error;
  const userId = data.user!.id;
  users.push(userId);
  if (kind === "demo") await db.rpc("start_demo").throwOnError();
  else {
    const { data: b } = await admin.from("business").insert({ owner_id: userId, name: "Test Roofing", phone: "+16145550142", time_zone: "America/New_York", services: ["Leak repair", "Roof replacement"] }).select("id").single().throwOnError();
    await admin.from("member").insert({ user_id: userId, business_id: b.id, role: "owner" }).throwOnError();
  }
  const { data: business } = await db.from("business").select().single().throwOnError();
  return { db, business, userId };
}
export const cleanUp = async () => { await Promise.all(users.splice(0).map((id) => admin.auth.admin.deleteUser(id))); };

/** A date and time in New York, such as "2026-03-10 23:59", as a moment. */
export function ny(text: string): string {
  const guess = new Date(`${text.replace(" ", "T")}${text.length === 16 ? ":00" : ""}Z`);
  const offset = (d: Date) => new Date(`${new Intl.DateTimeFormat("sv-SE", { timeZone: "America/New_York", dateStyle: "short", timeStyle: "medium" }).format(d).replace(" ", "T")}Z`).getTime() - d.getTime();
  const first = new Date(guess.getTime() - offset(guess));
  return new Date(guess.getTime() - offset(first)).toISOString();
}

let phone = 0;
/** Writes records exactly as given, with every time in New York time. */
export function writer(business: string) {
  return async function lead(o: {
    at: string; source?: string; status?: string; reply?: string | null; failedReply?: string; service?: string;
    visit?: { booked: string; starts: string; status?: string };
    quote?: { sent: string; total: number; status?: string; decided?: string; until?: string };
    job?: { at: string; status?: string; technician?: string };
    money?: { at: string | null; cents: number; kind?: string; status?: string }[];
  }) {
    phone += 1;
    const { data: c } = await admin.from("customer").insert({ business_id: business, name: `Customer ${phone}`, phone: `+1614${String(2000000 + phone + Math.floor(Math.random() * 5e6)).slice(0, 7)}`, created_at: ny(o.at) }).select("id").single().throwOnError();
    const { data: l } = await admin.from("lead").insert({ business_id: business, customer_id: c.id, source: o.source ?? "website_form", service: o.service ?? "Leak repair", urgency: "soon", status: o.status ?? "new", created_at: ny(o.at) }).select("id").single().throwOnError();
    const base = { business_id: business, lead_id: l.id };
    if (o.failedReply) await admin.from("message").insert({ ...base, direction: "outbound", channel: "text", body: "Hello", sent_at: ny(o.failedReply), delivery_status: "failed" }).throwOnError();
    if (o.reply) await admin.from("message").insert({ ...base, direction: "outbound", channel: "text", body: "Hello", sent_at: ny(o.reply) }).throwOnError();
    if (o.visit) await admin.from("appointment").insert({ ...base, starts_at: ny(o.visit.starts), ends_at: new Date(new Date(ny(o.visit.starts)).getTime() + 3_600_000).toISOString(), status: o.visit.status ?? "done", created_at: ny(o.visit.booked) }).throwOnError();
    let quote: string | undefined, job: string | undefined;
    if (o.quote) {
      const { data } = await admin.from("quote").insert({ ...base, status: o.quote.status ?? "sent", total_cents: o.quote.total, valid_until: o.quote.until ?? "2099-01-01", created_at: ny(o.quote.sent), decided_at: o.quote.decided ? ny(o.quote.decided) : null }).select("id").single().throwOnError();
      quote = data.id;
    }
    if (o.job) {
      const { data } = await admin.from("job").insert({ business_id: business, quote_id: quote!, scheduled_at: ny(o.job.at), status: o.job.status ?? "scheduled", technician_id: o.job.technician ?? null }).select("id").single().throwOnError();
      job = data.id;
    }
    for (const m of o.money ?? []) await admin.from("payment").insert({ business_id: business, quote_id: quote!, kind: m.kind ?? "payment", amount_cents: m.cents, status: m.status ?? "succeeded", settled_at: m.at ? ny(m.at) : null }).throwOnError();
    return { lead: l.id, quote, job };
  };
}
