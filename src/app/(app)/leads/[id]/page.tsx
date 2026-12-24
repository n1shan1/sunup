import type { Metadata } from "next";
import Link from "next/link";
import { Amounts } from "@/components/amounts";
import { ActionForm } from "@/components/form";
import { History } from "@/components/history";
import { Sure } from "@/components/sure";
import { bookVisit, closeLead, extendQuote, logCall, loseQuote, reply, winQuote } from "@/lib/actions";
import { addDays, clock, count, dayIn, dayOf, duration, near, weekday } from "@/lib/format";
import { formatPhone } from "@/lib/phone";
import { attention, here, leadById, type Here } from "@/lib/store";
import { JOB_STATUSES, LEAD_STATUSES, SOURCES, VISIT_STATUSES, word } from "@/lib/words";
import NotFound from "../../not-found";

type Props = { params: Promise<{ id: string }> };
type LeadRecord = NonNullable<Awaited<ReturnType<typeof leadById>>>;
const load = async (params: Props["params"]) => { const b = (await here())!; return { b, lead: await leadById((await params).id, b.role === "owner") }; };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return (await here()) ? { title: (await load(params)).lead?.customer.name ?? "Not found" } : {};
}

export default async function LeadPage({ params }: Props) {
  const { b, lead } = await load(params);
  if (!lead) return <NotFound />;
  const waiting = (await attention()).filter((n) => n.kind === "lead" && n.record_id !== lead.id);
  const c = lead.customer, open = !["won", "lost"].includes(lead.status);
  const answered = lead.message.some((m) => m.direction === "outbound" && m.delivery_status === "delivered");
  const minutes = (b.now.getTime() - new Date(lead.created_at).getTime()) / 60_000, late = !answered && open && minutes > b.reply_target_minutes;
  return (
    <>
      <p><Link href="/leads" className="link inline-flex min-h-11 items-center">All leads</Link></p>
      <header className="flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
        <div>
          <h1>{c.name}</h1>
          <p className="text-muted">{lead.service}{lead.urgency === "emergency" && <>, <strong className="font-semibold text-ink">emergency</strong></>}. {LEAD_STATUSES[lead.status as keyof typeof LEAD_STATUSES]}.{!answered && open && <> <span className={late ? "font-semibold text-late" : ""}>Waiting {duration(minutes)}.</span></>}</p>
        </div>
        {waiting.length > 0 && <Link href={`/leads/${waiting[0].record_id}`} className="button-quiet max-w-full whitespace-normal">Next without a reply: {waiting[0].name}{waiting.length > 1 && ` (${waiting.length}\u00a0left)`}</Link>}
      </header>
      <div className="mt-8 grid gap-x-14 gap-y-10 lg:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]">
        <section aria-labelledby="talk">
          <h2 id="talk">Conversation</h2>
          <ol className="mt-4 grid gap-4">
            {lead.message.map((m) => {
              const ours = m.direction === "outbound";
              return (
                <li key={m.id} className={`max-w-[36rem] rounded-xl px-4 py-3 ${ours ? "ml-auto bg-accent-soft" : "panel mr-auto"}`}>
                  <p className="whitespace-pre-line">{m.body || (m.channel === "phone" ? "Phone call" : "No message")}</p>
                  <p className="mt-1 text-sm text-muted">{ours ? (m.channel === "phone" ? "You called" : "You wrote") : `${c.name.split(" ")[0]}, ${m.channel === "phone" ? "by phone" : `through the ${SOURCES[m.channel as "website_form"].toLowerCase().replace("ai ", "AI ")}`}`}, {near(dayIn(b.time_zone, m.sent_at), b.today)} at {clock(b.time_zone, m.sent_at)}{m.delivery_status === "failed" && <strong className="text-late">, not delivered</strong>}</p>
                </li>
              );
            })}
          </ol>
          {open && (
            <div className="mt-6 border-t border-line pt-5">
              <ActionForm action={reply.bind(null, lead.id)} submit="Send reply" busy="Sending…" className="flex flex-wrap items-center gap-3" key={lead.message.length}>
                <label className="field w-full">{answered ? "Your next message" : "Your reply"}<textarea name="body" required maxLength={1000} defaultValue={answered ? "" : suggest(lead, b)} /></label>
              </ActionForm>
              <ActionForm action={logCall.bind(null, lead.id)} submit="I called instead" quiet className="mt-3 flex flex-wrap items-center gap-3" />
              <p className="mt-3 text-sm text-muted">This is a demo, so nothing is sent to a real phone.</p>
            </div>
          )}
        </section>
        <div className="grid content-start gap-8">
          <section aria-labelledby="who">
            <h2 id="who">Contact</h2>
            <dl className="mt-3 grid grid-cols-[6rem_1fr] gap-x-3 gap-y-2">
              <dt className="text-muted">Phone</dt><dd className="num"><a href={`tel:${c.phone}`} className="link">{formatPhone(c.phone)}</a></dd>
              {c.email && <><dt className="text-muted">Email</dt><dd className="break-words">{c.email}</dd></>}
              {c.address && <><dt className="text-muted">Address</dt><dd>{c.address}</dd></>}
              <dt className="text-muted">Came in</dt><dd>{dayOf(b.time_zone, lead.created_at)} at {clock(b.time_zone, lead.created_at)}, {SOURCES[lead.source as keyof typeof SOURCES]}</dd>
            </dl>
          </section>
          <Visits b={b} lead={lead} open={open} />
          {lead.quote.map((q) => <Quote key={q.id} b={b} quote={q} money={lead.money} />)}
          {open && !lead.quote.some((q) => q.status === "sent") && (
            <Sure open="Close this lead"><p>The lead counts as lost, and a booked visit is cancelled. You can&rsquo;t reopen it.</p><ActionForm action={closeLead.bind(null, lead.id)} submit="Close as lost" quiet className="flex flex-wrap items-center gap-3" /></Sure>
          )}
          <History entries={lead.activity} zone={b.time_zone} customer={c.name} />
        </div>
      </div>
    </>
  );
}

/** A first draft. The owner changes it or sends it as it is. */
function suggest(lead: LeadRecord, b: Here): string {
  const hello = `Hi ${lead.customer.name.split(" ")[0]}, this is ${b.name}.`;
  const day = weekday(addDays(b.today, 1)) === "Sun" ? addDays(b.today, 2) : addDays(b.today, 1);
  if (lead.urgency === "emergency") return `${hello} We got your message and can be with you this morning. Will someone be at home from 8 am?`;
  return `${hello} Thanks for your message about the ${lead.service.toLowerCase()}. We can come and look ${near(day, b.today) === "tomorrow" ? "tomorrow" : "on Monday"} at 9 am or 2 pm. Which suits you?`;
}

function Visits({ b, lead, open }: { b: Here; lead: LeadRecord; open: boolean }) {
  const booked = lead.appointment.some((a) => a.status === "booked");
  if (!lead.appointment.length && !open) return null;
  const form = (
    <ActionForm action={bookVisit.bind(null, lead.id)} submit="Book the visit" quiet className="flex flex-wrap items-end gap-3">
      <label className="field">Day<input type="date" name="day" min={b.today} defaultValue={addDays(b.today, 1)} required /></label>
      <label className="field">Time<input type="time" name="time" step={900} defaultValue="09:00" required /></label>
    </ActionForm>
  );
  return (
    <section aria-labelledby="visits">
      <h2 id="visits">Visit</h2>
      {lead.appointment.map((a) => <p key={a.id} className="mt-2">{weekday(dayIn(b.time_zone, a.starts_at))}, {dayOf(b.time_zone, a.starts_at)} at {clock(b.time_zone, a.starts_at)} <span className="text-muted">{word(VISIT_STATUSES, a.status).toLowerCase()}</span></p>)}
      {open && !booked && (lead.appointment.length ? <Sure open="Book another visit">{form}</Sure> : <div className="mt-3">{form}</div>)}
    </section>
  );
}

function Quote({ b, quote: q, money }: { b: Here; quote: LeadRecord["quote"][number]; money: LeadRecord["money"] }) {
  const over = q.valid_until < b.today, live = q.job.find((j) => j.status !== "cancelled") ?? q.job[0];
  return (
    <section aria-labelledby={`quote-${q.id}`} id="quote" className="rounded-sm target:bg-accent-soft target:shadow-[0_0_0_0.75rem_var(--accent-soft)]">
      <h2 id={`quote-${q.id}`}>Quote</h2>
      <p className="mt-2">{q.status === "sent" ? <>Sent {dayOf(b.time_zone, q.created_at)}, <span className={over ? "font-semibold text-late" : ""}>{over ? "ended" : "ends"} {near(q.valid_until, b.today)}</span></> : `${q.status === "won" ? "Won" : "Lost"} on ${dayOf(b.time_zone, q.decided_at!)}`}</p>
      {money ? <Amounts quote={q.id} zone={b.time_zone} data={money} /> : <p className="mt-2 text-muted">Only the owner sees amounts and can answer for the customer.</p>}
      {live && <p className="mt-3"><Link href={`/jobs/${live.id}`} className="link">Job on {dayOf(b.time_zone, live.scheduled_at)}</Link>, {live.technician?.name ?? "no technician"}, {word(JOB_STATUSES, live.status).toLowerCase()}</p>}
      {q.status === "sent" && b.role === "owner" && (
        <div className="mt-4 grid gap-3">
          <ActionForm action={winQuote.bind(null, q.id)} submit="Mark as won" className="flex flex-wrap items-end gap-3"><label className="field">Job on<input type="date" name="day" min={b.today} defaultValue={addDays(b.today, 7)} required /></label></ActionForm>
          <ActionForm action={extendQuote.bind(null, q.id)} submit={`Extend by ${count(14, "day")}`} quiet className="flex flex-wrap items-center gap-3" />
          <Sure open="The customer said no"><p>The quote and the lead count as lost.</p><ActionForm action={loseQuote.bind(null, q.id)} submit="Mark as lost" quiet className="flex flex-wrap items-center gap-3" /></Sure>
        </div>
      )}
    </section>
  );
}
