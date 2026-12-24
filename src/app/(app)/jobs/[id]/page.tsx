import type { Metadata } from "next";
import Link from "next/link";
import { Amounts } from "@/components/amounts";
import { ActionForm } from "@/components/form";
import { History } from "@/components/history";
import { Sure } from "@/components/sure";
import { assignJob, moveJob } from "@/lib/actions";
import { clock, dayIn, longDay } from "@/lib/format";
import { formatPhone } from "@/lib/phone";
import { here, jobById } from "@/lib/store";
import { JOB_STATUSES, type JobStatus } from "@/lib/words";
import NotFound from "../../not-found";

type Props = { params: Promise<{ id: string }> };
const load = async (params: Props["params"]) => { const b = (await here())!; return { b, job: await jobById((await params).id, b.role === "owner") }; };
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  if (!(await here())) return {};
  const { job } = await load(params);
  return { title: job ? `Job: ${job.quote.lead.customer.name}` : "Not found" };
}

const STEPS = ["scheduled", "on_the_way", "in_progress", "completed"] as const satisfies readonly JobStatus[];
const NEXT: Partial<Record<JobStatus, [status: JobStatus, label: string]>> = { scheduled: ["on_the_way", "They’re on the way"], on_the_way: ["in_progress", "Work has started"], in_progress: ["completed", "The job is done"] };

export default async function JobPage({ params }: Props) {
  const { b, job } = await load(params);
  if (!job) return <NotFound />;
  const { lead } = job.quote, c = lead.customer, open = !["completed", "cancelled"].includes(job.status);
  const day = dayIn(b.time_zone, job.scheduled_at), at = STEPS.indexOf(job.status as (typeof STEPS)[number]), next = NEXT[job.status];
  const note = lead.message.find((m) => m.direction === "inbound" && m.body)?.body;
  return (
    <>
      <p><Link href="/jobs" className="link inline-flex min-h-11 items-center">All jobs</Link></p>
      <h1>{lead.service} for {c.name}</h1>
      <p className="text-muted">{longDay(day)} at {clock(b.time_zone, job.scheduled_at)}{job.status === "cancelled" && ". This job was cancelled."}</p>
      <div className="mt-8 grid gap-x-14 gap-y-10 lg:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]">
        <div className="grid content-start gap-10">
          <section aria-labelledby="who">
            <h2 id="who">Technician</h2>
            {open ? (
              <ActionForm action={assignJob.bind(null, job.id)} submit={job.technician_id ? "Change" : "Assign"} quiet={!!job.technician_id} className="mt-3 flex flex-wrap items-end gap-3" key={job.technician_id}>
                <label className="field w-56">Who does this job?
                  <select name="technician" defaultValue={job.technician_id ?? ""}><option value="">Nobody yet</option>{job.technicians.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select>
                </label>
              </ActionForm>
            ) : <p className="mt-2">{job.technicians.find((t) => t.id === job.technician_id)?.name ?? "Nobody was assigned."}</p>}
            {open && !job.technician_id && day <= b.today && <p className="mt-2 font-semibold text-late">This job is {day === b.today ? "today" : "overdue"} and nobody is assigned.</p>}
          </section>
          {job.status !== "cancelled" && (
            <section aria-labelledby="progress">
              <h2 id="progress">Progress</h2>
              <ol className="mt-4 flex">
                {STEPS.map((s, i) => (
                  <li key={s} aria-current={i === at ? "step" : undefined} className={`flex-1 border-t-4 pt-2 pr-2 ${i <= at ? "border-accent" : "border-track text-muted"} ${i === at ? "font-semibold" : ""}`}>{JOB_STATUSES[s]}</li>
                ))}
              </ol>
              {next && <ActionForm action={moveJob.bind(null, job.id, next[0])} submit={next[1]} disabled={!job.technician_id} quiet={!job.technician_id} className="mt-5 flex flex-wrap items-center gap-3">{!job.technician_id && <p className="basis-full text-muted">Assign a technician first.</p>}</ActionForm>}
            </section>
          )}
          {open && <Sure open="Cancel this job"><p>The job leaves the schedule and no longer counts as won. A deposit has to be paid back separately. You can&rsquo;t reopen it.</p><ActionForm action={moveJob.bind(null, job.id, "cancelled")} submit="Cancel the job" quiet className="flex flex-wrap items-center gap-3" /></Sure>}
        </div>
        <div className="grid content-start gap-8">
          <section aria-labelledby="where">
            <h2 id="where">Customer</h2>
            <dl className="mt-3 grid grid-cols-[6rem_1fr] gap-x-3 gap-y-2">
              <dt className="text-muted">Phone</dt><dd className="num"><a href={`tel:${c.phone}`} className="link">{formatPhone(c.phone)}</a></dd>
              <dt className="text-muted">Address</dt><dd>{c.address ?? "Not given"}</dd>
              {note && <><dt className="text-muted">Request</dt><dd>{note}</dd></>}
            </dl>
            <p className="mt-2"><Link href={`/leads/${job.quote.lead_id}`} className="link inline-flex min-h-11 items-center">Open the lead</Link></p>
          </section>
          <section aria-labelledby="money">
            <h2 id="money">Quote</h2>
            {job.money ? <Amounts quote={job.quote.id} zone={b.time_zone} data={job.money} /> : <p className="mt-2 text-muted">Only the owner sees amounts.</p>}
          </section>
          <History entries={job.activity} zone={b.time_zone} customer={c.name} />
        </div>
      </div>
    </>
  );
}
