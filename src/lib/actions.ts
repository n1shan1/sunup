"use server";

import { revalidatePath } from "next/cache";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { admin } from "./admin";
import { myBusiness, session } from "./session";
import { startVisitor } from "./visitor";
import { JOB_STATUSES, ROLES, isKey, refusal } from "./words";

export type Result = { error?: string; done?: string; at?: number };
const text = (form: FormData, name: string) => String(form.get(name) ?? "").trim();
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** Only pages of this app. Anything else could send people to a stranger's site. */
const APP = /^\/(today|leads|jobs|settings|numbers)(\/[\w-]+)?(\?[^#\\]*)?$/;

type Db = Awaited<ReturnType<typeof session>>;
/** Runs one database function as the visitor. It checks who is asking, and says no with a short code. */
async function change(call: (db: Db) => PromiseLike<{ error: { message: string } | null }>, done: string): Promise<Result> {
  const { error } = await call(await session());
  if (error) {
    const known = refusal(error.message);
    if (!known) console.error("A change failed", error.message);
    revalidatePath("/", "layout"); // The page may be out of date, which is often why.
    return { error: known ?? "That wasn’t saved. Try again in a moment.", at: Date.now() };
  }
  revalidatePath("/", "layout");
  return { done, at: Date.now() };
}

export async function startDemo(_: Result, form: FormData): Promise<Result> {
  const db = await session();
  if (!(await myBusiness())) {
    const problem = await startVisitor(db, await headers());
    if (problem) return { error: problem };
    const { error } = await db.rpc("start_demo");
    if (error) {
      console.error("Couldn’t fill a demo", error.message);
      return { error: "The demo didn’t start. Try again in a minute." };
    }
  }
  const request = text(form, "request"), next = text(form, "next");
  if (UUID.test(request)) {
    const { data: lead } = await db.rpc("claim_request", { p_submission: request });
    if (lead) redirect(`/leads/${lead}`);
  }
  redirect(APP.test(next) ? next : "/today");
}

/** Deletes the visitor's demo with everything in it, and starts a new one. */
export async function startOver(): Promise<Result> {
  const db = await session();
  const { data } = await db.auth.getUser();
  if (data.user?.is_anonymous) {
    const { error } = await admin().auth.admin.deleteUser(data.user.id);
    if (error) return { error: "The demo wasn’t reset. Try again in a minute." };
  }
  const jar = await cookies();
  for (const { name } of jar.getAll()) if (name.includes("auth-token")) jar.delete(name);
  redirect("/");
}

export const reply = async (lead: string, _: Result, form: FormData) => change((db) => db.rpc("reply_to_lead", { p_lead: lead, p_body: text(form, "body") }), "Reply saved.");
export const logCall = async (lead: string) => change((db) => db.rpc("log_call", { p_lead: lead }), "Call saved.");
export const closeLead = async (lead: string) => change((db) => db.rpc("close_lead", { p_lead: lead }), "Lead closed.");
export async function bookVisit(lead: string, _: Result, form: FormData): Promise<Result> {
  const [day, time] = [text(form, "day"), text(form, "time")];
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || !/^\d{2}:\d{2}$/.test(time)) return { error: "Choose a day and a time.", at: Date.now() };
  return change((db) => db.rpc("book_visit", { p_lead: lead, p_local: `${day} ${time}` }), "Visit booked.");
}
export async function winQuote(quote: string, _: Result, form: FormData): Promise<Result> {
  const day = text(form, "day");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return { error: "Choose a day for the job.", at: Date.now() };
  return change((db) => db.rpc("decide_quote", { p_quote: quote, p_won: true, p_job_day: day }), "Quote won. The job is on the schedule and needs a technician.");
}
export const loseQuote = async (quote: string) => change((db) => db.rpc("decide_quote", { p_quote: quote, p_won: false }), "Quote marked as lost.");
export const extendQuote = async (quote: string) => change((db) => db.rpc("extend_quote", { p_quote: quote, p_days: 14 }), "Quote extended by 14 days.");
export async function assignJob(job: string, _: Result, form: FormData): Promise<Result> {
  const technician = text(form, "technician");
  // Without a technician, the database takes the job away from whoever had it.
  return change((db) => db.rpc("assign_job", { p_job: job, p_technician: (UUID.test(technician) ? technician : null) as string }), UUID.test(technician) ? "Technician assigned." : "Nobody is assigned now.");
}
export async function moveJob(job: string, status: string): Promise<Result> {
  if (!isKey(JOB_STATUSES, status)) return { error: "Choose a status from the list." };
  return change((db) => db.rpc("move_job", { p_job: job, p_status: status }), status === "cancelled" ? "Job cancelled." : `Job is now "${JOB_STATUSES[status].toLowerCase()}".`);
}
export async function saveSettings(_: Result, form: FormData): Promise<Result> {
  const name = text(form, "name"), minutes = Number(text(form, "minutes"));
  if (!name || name.length > 80) return { error: "Enter a name of up to 80 characters.", at: Date.now() };
  if (!Number.isInteger(minutes) || minutes < 5 || minutes > 240) return { error: "Choose between 5 and 240 minutes.", at: Date.now() };
  return change((db) => db.rpc("save_settings", { p_name: name, p_reply_target: minutes, p_time_zone: text(form, "zone") }), "Settings saved.");
}
export async function switchRole(form: FormData) {
  const role = text(form, "role");
  if (!isKey(ROLES, role)) return;
  await (await session()).rpc("switch_role", { p_role: role }).throwOnError();
  revalidatePath("/", "layout");
}
