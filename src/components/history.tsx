import { clock, dayOf } from "@/lib/format";
import { JOB_STATUSES, word } from "@/lib/words";

type Entry = { id: number; action: string; actor: string; detail: unknown; created_at: string };
const WORDS: Record<string, string> = {
  created: "sent the first request", enquired_again: "wrote again", replied: "replied", called: "called", visit_booked: "booked a visit", closed: "closed the lead",
  quote_won: "marked the quote as won", quote_lost: "marked the quote as lost", quote_extended: "extended the quote", assigned: "assigned", unassigned: "took the technician off the job",
};

export function History({ entries, zone, customer }: { entries: Entry[]; zone: string; customer: string }) {
  if (!entries.length) return null;
  return (
    <section aria-labelledby="history">
      <h2 id="history" className="text-base">What changed</h2>
      <ol className="mt-2 grid gap-1.5 text-sm text-muted">
        {entries.map((e) => {
          const d = e.detail as { to?: string; days?: number };
          const what = e.action === "job_moved" ? `set the job to "${word(JOB_STATUSES, d.to ?? "").toLowerCase()}"` : `${WORDS[e.action] ?? e.action}${e.action === "assigned" ? ` ${d.to}` : e.action === "quote_extended" ? ` by ${d.days} days` : ""}`;
          return <li key={e.id}>{dayOf(zone, e.created_at)}, {clock(zone, e.created_at)}: {e.actor === "customer" ? customer : e.actor === "owner" ? "The owner" : "Staff"} {what}</li>;
        })}
      </ol>
    </section>
  );
}
