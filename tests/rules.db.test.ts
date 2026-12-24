import { createClient } from "@supabase/supabase-js";
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Database } from "@/lib/database.types";
import { HOUSE_FORM, admin, cleanUp, owner, type Db } from "./helpers";

type Demo = Awaited<ReturnType<typeof owner>>;
let a: Demo, other: Demo;
beforeAll(async () => { [a, other] = await Promise.all([owner("demo"), owner("demo")]); }, 30_000);
afterAll(cleanUp);

const refused = async (call: PromiseLike<{ error: { message: string } | null }>) => (await call).error?.message;
const needs = async (db: Db) => (await db.from("attention").select().throwOnError()).data;
const find = async (db: Db, name: string) => (await db.from("lead_fact").select().eq("name", name).single().throwOnError()).data;
const quoteOf = async (db: Db, name: string) => (await db.from("quote").select("id, lead_id, status, valid_until").eq("lead_id", (await find(db, name)).id!).single().throwOnError()).data;
const jobOf = async (db: Db, name: string) => (await db.from("schedule").select().eq("name", name).eq("kind", "job").single().throwOnError()).data;
const range = { p_from: "2020-01-01", p_to: "2099-01-01" };
const numbers = async (db: Db) => (await db.rpc("numbers", range).single().throwOnError()).data;
const request = (form: string, over: Record<string, unknown> = {}) => ({ p_form: form, p_submission: randomUUID(), p_source: "website_form", p_name: "Wanda Test", p_phone: "+16145550166", p_service: "Leak repair", p_urgency: "soon", ...over });

describe("demo data", () => {
  it("opens at 7 am with four leads waiting, one just in, three quotes and two jobs", async () => {
    const list = await needs(a.db);
    expect(list.filter((n) => n.kind === "lead").map((n) => n.name).sort()).toEqual(["Andre Whitlock", "Dorothy Vance", "Hector Ruiz", "Maeve Collins"]);
    expect(list.filter((n) => n.kind === "quote").map((n) => [n.name, n.overdue]).sort()).toEqual([["Bettina Crowe", true], ["Neil Stratton", false], ["Samuel Adeyemi", false]]);
    expect(list.filter((n) => n.kind === "job").map((n) => [n.name, n.overdue]).sort()).toEqual([["Ruth Abernathy", true], ["Yusuf Demir", false]]);
    expect(list.filter((n) => n.kind === "lead").every((n) => n.overdue)).toBe(true);
    const now = new Date(Date.now() + a.business.clock_ahead_seconds! * 1000);
    expect(new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", hour: "numeric" }).format(now)).toBe("7 AM");
  });
  it("is the same for every visitor", async () => expect(await numbers(a.db)).toEqual(await numbers(other.db)));
  it("has about 90 days, enough for every rate, and nothing from the future", async () => {
    const { data: leads } = await a.db.from("lead_fact").select().throwOnError();
    expect(leads.length).toBeGreaterThan(200);
    const now = Date.now() + a.business.clock_ahead_seconds! * 1000;
    for (const l of leads) {
      expect(new Date(l.created_at!).getTime(), l.name!).toBeLessThanOrEqual(now);
      if (l.first_reply_at) { expect(l.reply_minutes!).toBeGreaterThan(0); expect(new Date(l.first_reply_at).getTime()).toBeLessThanOrEqual(now); }
      expect(l.phone).toMatch(/^\+1(?!614)\d{3}55501\d\d$/); // The website suggests 614 numbers to its visitors.
    }
    const { data: payments } = await a.db.from("payment").select("quote_id, amount_cents, kind, status, settled_at").throwOnError();
    for (const p of payments) if (p.settled_at) expect(new Date(p.settled_at).getTime()).toBeLessThanOrEqual(now);
    expect(new Set(payments.map((p) => `${p.kind} ${p.status}`))).toEqual(new Set(["payment succeeded", "payment failed", "refund succeeded", ...payments.filter((p) => p.status === "pending").map(() => "payment pending")]));
  });
  it("adds up: quotes equal their lines, and nobody pays more than the quote", async () => {
    const [{ data: totals }, { data: lines }, { data: payments }] = await Promise.all([a.db.from("quote_total").select().throwOnError(), a.db.from("quote_line").select().throwOnError(), a.db.from("payment").select().throwOnError()]);
    for (const q of totals) {
      expect(lines.filter((l) => l.quote_id === q.id).reduce((n, l) => n + l.quantity * l.unit_price_cents, 0)).toBe(q.total_cents);
      const paid = payments.filter((p) => p.quote_id === q.id && p.status === "succeeded").reduce((n, p) => n + (p.kind === "refund" ? -1 : 1) * p.amount_cents, 0);
      expect(paid).toBeGreaterThanOrEqual(0);
      expect(paid).toBeLessThanOrEqual(q.total_cents!);
    }
  });
});

describe("staff", () => {
  let s: Demo;
  beforeAll(async () => { s = await owner("demo"); await s.db.rpc("switch_role", { p_role: "staff" }).throwOnError(); }, 30_000);
  it("get no money from any table, view or function, even when they ask the database directly", async () => {
    for (const table of ["payment", "quote_line", "quote_total", "payment_fact"] as const) expect((await s.db.from(table as "payment").select()).data, table).toEqual([]);
    expect(await refused(s.db.from("quote").select("total_cents"))).toMatch(/permission denied/);
    expect(await refused(s.db.from("quote").select())).toMatch(/permission denied/);
    expect(await numbers(s.db)).toMatchObject({ money_cents: null, leads: expect.any(Number) });
    const { data: activity } = await s.db.from("activity").select("detail").throwOnError();
    expect(JSON.stringify(activity)).not.toMatch(/cents|total|\$/);
  });
  it("can't answer a quote or change settings", async () => {
    const quote = await quoteOf(s.db, "Neil Stratton");
    expect(await refused(s.db.rpc("decide_quote", { p_quote: quote.id, p_won: false }))).toBe("owner_only");
    expect(await refused(s.db.rpc("extend_quote", { p_quote: quote.id, p_days: 5 }))).toBe("owner_only");
    expect(await refused(s.db.rpc("save_settings", { p_name: "X", p_reply_target: 30, p_time_zone: "UTC" }))).toBe("owner_only");
  });
  it("can reply and assign jobs, and it is written down as theirs", async () => {
    const lead = await find(s.db, "Dorothy Vance"), job = await jobOf(s.db, "Ruth Abernathy");
    await s.db.rpc("reply_to_lead", { p_lead: lead.id!, p_body: "On our way." }).throwOnError();
    const { data: [technician] } = await s.db.from("technician").select().limit(1).throwOnError();
    await s.db.rpc("assign_job", { p_job: job.id!, p_technician: technician.id }).throwOnError();
    const { data } = await s.db.from("activity").select("action, actor").order("id").throwOnError();
    expect(data).toEqual([{ action: "replied", actor: "staff" }, { action: "assigned", actor: "staff" }]);
  });
  it("see money again as the owner", async () => {
    await s.db.rpc("switch_role", { p_role: "owner" }).throwOnError();
    expect((await numbers(s.db)).money_cents).toBeGreaterThan(0);
  });
});

describe("other people", () => {
  it("can't see or change another visitor's records", async () => {
    const lead = await find(a.db, "Hector Ruiz"), quote = await quoteOf(a.db, "Neil Stratton"), job = await jobOf(a.db, "Ruth Abernathy");
    expect((await other.db.from("lead_fact").select().eq("id", lead.id!)).data).toEqual([]);
    expect((await other.db.from("business").select()).data).toHaveLength(1);
    expect(await refused(other.db.rpc("reply_to_lead", { p_lead: lead.id!, p_body: "Hi" }))).toBe("not_found");
    expect(await refused(other.db.rpc("decide_quote", { p_quote: quote.id, p_won: false }))).toBe("not_found");
    expect(await refused(other.db.rpc("move_job", { p_job: job.id!, p_status: "cancelled" }))).toBe("not_found");
    const { data: [mine] } = await a.db.from("technician").select().limit(1).throwOnError();
    expect(await refused(other.db.rpc("assign_job", { p_job: (await jobOf(other.db, "Ruth Abernathy")).id!, p_technician: mine.id }))).toBe("not_found");
  });
  it("can't write to a table directly", async () => {
    expect(await refused(a.db.from("lead").update({ status: "won" }).eq("status", "new"))).toMatch(/permission denied/);
    expect(await refused(a.db.from("member").update({ role: "owner" }).eq("user_id", a.userId))).toMatch(/permission denied/);
    expect(await refused(a.db.from("payment").delete().neq("status", "x"))).toMatch(/permission denied/);
  });
  it("without a session can't do anything", async () => {
    const nobody = createClient<Database>(process.env.SUPABASE_URL!, process.env.SUPABASE_PUBLISHABLE_KEY!, { auth: { persistSession: false } });
    for (const table of ["business", "lead", "lead_fact", "payment", "attention", "quote_total"] as const) expect(await refused(nobody.from(table as "lead").select()), table).toMatch(/permission denied/);
    expect(await refused(nobody.rpc("start_demo"))).toMatch(/permission denied/);
    expect(await refused(nobody.rpc("receive_enquiry", request(HOUSE_FORM)))).toMatch(/permission denied/);
    expect(await refused(a.db.rpc("receive_enquiry", request(HOUSE_FORM)))).toMatch(/permission denied/);
    expect(await refused(a.db.rpc("allow_use", { p_client: "x", p_limit: 1 }))).toMatch(/permission denied/);
    expect(await refused(a.db.rpc("clear_old_demos"))).toMatch(/permission denied/);
  });
});

describe("actions", () => {
  let o: Demo, today: string;
  beforeAll(async () => {
    o = await owner("demo");
    today = new Intl.DateTimeFormat("sv-SE", { timeZone: "America/New_York" }).format(new Date());
  }, 30_000);
  const day = (n: number) => new Date(new Date(`${today}T00:00:00Z`).getTime() + n * 86_400_000).toISOString().slice(0, 10);

  it("a reply or a call takes a lead off the list", async () => {
    const [one, two] = [await find(o.db, "Dorothy Vance"), await find(o.db, "Hector Ruiz")];
    await o.db.rpc("reply_to_lead", { p_lead: one.id!, p_body: " We are on our way. " }).throwOnError();
    await o.db.rpc("log_call", { p_lead: two.id! }).throwOnError();
    expect((await needs(o.db)).filter((n) => n.kind === "lead").map((n) => n.name).sort()).toEqual(["Andre Whitlock", "Maeve Collins"]);
    expect(await find(o.db, "Dorothy Vance")).toMatchObject({ status: "contacted", reply_minutes: expect.closeTo(41, -0.5) });
    expect(await refused(o.db.rpc("reply_to_lead", { p_lead: one.id!, p_body: "   " }))).toBe("bad_text");
  });
  it("a visit is booked in the business's time zone, once, and not in the past", async () => {
    const lead = await find(o.db, "Maeve Collins");
    expect(await refused(o.db.rpc("book_visit", { p_lead: lead.id!, p_local: `${day(-1)} 09:00` }))).toBe("in_the_past");
    const before = await numbers(o.db);
    await o.db.rpc("book_visit", { p_lead: lead.id!, p_local: `${day(2)} 09:00` }).throwOnError();
    const { data } = await o.db.from("appointment").select("starts_at").eq("lead_id", lead.id!).single().throwOnError();
    expect(new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", hour: "numeric" }).format(new Date(data.starts_at))).toBe("9 AM");
    expect(await refused(o.db.rpc("book_visit", { p_lead: lead.id!, p_local: `${day(3)} 09:00` }))).toBe("already_booked");
    const after = await numbers(o.db);
    expect([after.visits - before.visits, after.booked - before.booked]).toEqual([1, 1]);
  });
  it("closing a lead cancels its visit, but waits for an open quote", async () => {
    const lead = await find(o.db, "Maeve Collins");
    await o.db.rpc("close_lead", { p_lead: lead.id! }).throwOnError();
    expect(await find(o.db, "Maeve Collins")).toMatchObject({ status: "lost", booked: false });
    expect(await refused(o.db.rpc("close_lead", { p_lead: (await find(o.db, "Samuel Adeyemi")).id! }))).toBe("open_quote");
  });
  it("two clicks at once win a quote once, and its job needs a technician", async () => {
    const quote = await quoteOf(o.db, "Neil Stratton"), before = await numbers(o.db);
    const results = await Promise.all([1, 2, 3].map(() => refused(o.db.rpc("decide_quote", { p_quote: quote.id, p_won: true, p_job_day: day(5) }))));
    expect(results.sort()).toEqual(["decided", "decided", undefined]);
    const after = await numbers(o.db);
    expect([after.won - before.won, after.won_jobs - before.won_jobs, after.decided - before.decided]).toEqual([1, 1, 1]);
    expect((await needs(o.db)).filter((n) => n.name === "Neil Stratton").map((n) => n.kind)).toEqual(["job"]);
  });
  it("cancelling the job takes away the won job, not the win", async () => {
    const job = await jobOf(o.db, "Neil Stratton"), before = await numbers(o.db);
    await o.db.rpc("move_job", { p_job: job.id!, p_status: "cancelled" }).throwOnError();
    const after = await numbers(o.db);
    expect([after.won - before.won, after.won_jobs - before.won_jobs]).toEqual([0, -1]);
    expect(await refused(o.db.rpc("move_job", { p_job: job.id!, p_status: "on_the_way" }))).toBe("closed");
  });
  it("an ended quote is extended from today", async () => {
    const quote = await quoteOf(o.db, "Bettina Crowe");
    expect(await refused(o.db.rpc("decide_quote", { p_quote: quote.id, p_won: true, p_job_day: day(-2) }))).toBe("in_the_past");
    await o.db.rpc("extend_quote", { p_quote: quote.id, p_days: 14 }).throwOnError();
    expect((await quoteOf(o.db, "Bettina Crowe")).valid_until).toBe(day(14));
    expect(await refused(o.db.rpc("extend_quote", { p_quote: quote.id, p_days: 365 }))).toBe("bad_days");
  });
  it("a job moves one step at a time, with a technician", async () => {
    const job = await jobOf(o.db, "Ruth Abernathy"), move = (status: string) => refused(o.db.rpc("move_job", { p_job: job.id!, p_status: status }));
    expect(await move("on_the_way")).toBe("nobody_assigned");
    const { data: [technician] } = await o.db.from("technician").select().limit(1).throwOnError();
    await o.db.rpc("assign_job", { p_job: job.id!, p_technician: technician.id }).throwOnError();
    expect(await move("completed")).toBe("wrong_step");
    expect([await move("on_the_way"), await move("in_progress"), await move("completed")]).toEqual([undefined, undefined, undefined]);
    expect(await move("scheduled")).toBe("closed");
  });
  it("the reply target and the time zone change what counts", async () => {
    await o.db.rpc("save_settings", { p_name: " Harrow & Pike ", p_reply_target: 5, p_time_zone: "America/Los_Angeles" }).throwOnError();
    expect((await needs(o.db)).filter((n) => n.kind === "lead").map((n) => n.name).sort()).toEqual(["Andre Whitlock", "Priya Raman"]);
    expect((await o.db.from("business").select().single().throwOnError()).data).toMatchObject({ name: "Harrow & Pike", time_zone: "America/Los_Angeles" });
    expect(await refused(o.db.rpc("save_settings", { p_name: "X", p_reply_target: 5, p_time_zone: "Mars/Base" }))).toBe("bad_zone");
  });
});

describe("requests from the website", () => {
  it("become one lead, however often they are sent", async () => {
    const o = await owner("empty"), sent = request(o.business.form_id);
    const { data: first } = await admin.rpc("receive_enquiry", sent).single().throwOnError();
    const all = await Promise.all([1, 2, 3].map(async () => (await admin.rpc("receive_enquiry", sent).single().throwOnError()).data));
    expect(first.outcome).toBe("created");
    expect(all.map((r) => r.outcome)).toEqual(Array(3).fill("already_received"));
    const { data: again } = await admin.rpc("receive_enquiry", request(o.business.form_id, { p_name: "Someone Else", p_urgency: "emergency" })).single().throwOnError();
    expect(again).toEqual({ outcome: "joined", lead_id: first.lead_id });
    expect((await o.db.from("lead_fact").select().throwOnError()).data).toMatchObject([{ name: "Wanda Test", urgency: "emergency" }]);
    expect((await o.db.from("activity").select("action, actor, detail").order("id").throwOnError()).data).toEqual([
      { action: "created", actor: "customer", detail: { name: "Wanda Test", service: "Leak repair" } }, { action: "enquired_again", actor: "customer", detail: { name: "Wanda Test", service: "Leak repair" } }]);
  });
  it("wait at the house until their sender opens a demo, and then belong to that demo only", async () => {
    const [mine, stranger] = await Promise.all([owner("empty"), owner("empty")]), sent = request(HOUSE_FORM, { p_phone: `+1614${2_000_000 + Math.floor(Math.random() * 7e6)}`, p_note: "Three slates in the yard." });
    await admin.rpc("receive_enquiry", sent).single().throwOnError();
    const { data: lead } = await mine.db.rpc("claim_request", { p_submission: sent.p_submission }).throwOnError();
    expect((await mine.db.from("message").select("body, lead_id").throwOnError()).data).toEqual([{ body: "Three slates in the yard.", lead_id: lead }]);
    expect((await mine.db.rpc("claim_request", { p_submission: sent.p_submission }).throwOnError()).data).toBe(lead);
    expect((await stranger.db.rpc("claim_request", { p_submission: sent.p_submission }).throwOnError()).data).toBeNull();
    const { data: house } = await admin.from("business").select("id").is("owner_id", null).single().throwOnError();
    expect((await admin.from("customer").select().eq("business_id", house.id).eq("phone", sent.p_phone).throwOnError()).data).toEqual([]);
  });
  it("stop at the day's limit", async () => {
    const o = await owner("empty");
    for (const [i, want] of ["created", "joined", "day_limit"].entries()) expect((await admin.rpc("receive_enquiry", { ...request(o.business.form_id), p_day_limit: 2 }).single().throwOnError()).data.outcome, String(i)).toBe(want);
  });
  it("and old ones are deleted", async () => {
    const { data: house } = await admin.from("business").select("id").is("owner_id", null).single().throwOnError();
    const phones = ["+16145550170", "+16145550171"];
    await admin.from("customer").delete().eq("business_id", house.id).in("phone", phones).throwOnError();
    await admin.from("customer").insert(phones.map((phone, i) => ({ business_id: house.id, name: "Old", phone, created_at: new Date(Date.now() - (i ? 1 : 23) * 3_600_000).toISOString() }))).throwOnError();
    await admin.rpc("clear_old_demos").throwOnError();
    expect((await admin.from("customer").select("phone").eq("business_id", house.id).in("phone", phones).throwOnError()).data).toEqual([{ phone: phones[1] }]);
    await admin.from("customer").delete().eq("business_id", house.id).in("phone", phones).throwOnError();
  });
});
