import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { admin, cleanUp, ny, owner, writer, type Db } from "./helpers";

/*
 * Step 1's "Done when": every definition matches a result worked out by hand.
 *
 * The range is March 1 to March 10, 2026, in New York. Clocks go forward on March 8, so the range starts at 05:00 UTC
 * and ends at 04:00 UTC on March 11. Counted in UTC days, A would drop out and Z1 would come in.
 *
 *     Came in          First reply       Visit booked       Quote answered           Money
 * Z1  Feb 28 23:59     Mar 1 00:09       -                  -                        -                              before the range
 * A   Mar 1  00:00     00:10 (10 min)    Mar 1, done        won  Mar 3, job done     $1,000.00 Mar 3, $500.00 Mar 10 23:30
 * B   Mar 2  09:00     09:30 (30 min)    Mar 2, cancelled   -                        -
 * C   Mar 4  12:00     12:20 (20 min)    Mar 5, done        won  Mar 6, cancelled    $300.00 Mar 6, refund $300.00 Mar 9
 * D   Mar 8  01:30     03:30 (60 min)    Mar 9, booked      lost Mar 10 23:59        -                              the clock skips 02:00 to 03:00
 * E   Mar 9  08:00     failed 08:05      -                  -                        -                              the only reply never arrived
 * F   Mar 10 23:59     Mar 11 00:04 (5)  Mar 11             won  Mar 11 00:00        $700.00 Mar 11 00:00, $90.00 failed, $80.00 pending
 * Z2  Mar 11 00:00     00:01             -                  -                        -                              after the range
 * G   Feb 10 10:00     10:15             Feb 11, done       lost Mar 1 00:00         refund $50.00 Mar 2 for an earlier payment
 */
let db: Db;
let business: string;
beforeAll(async () => {
  const o = await owner("empty");
  db = o.db;
  business = o.business.id;
  const lead = writer(business);
  await lead({ at: "2026-02-28 23:59", reply: "2026-03-01 00:09", status: "contacted" });
  await lead({ at: "2026-03-01 00:00", source: "phone", reply: "2026-03-01 00:10", status: "won", visit: { booked: "2026-03-01 09:00", starts: "2026-03-02 09:00" }, quote: { sent: "2026-03-02 15:00", total: 150_000, status: "won", decided: "2026-03-03 10:00" }, job: { at: "2026-03-09 08:00", status: "completed" }, money: [{ at: "2026-03-03 10:05", cents: 100_000 }, { at: "2026-03-10 23:30", cents: 50_000 }] });
  await lead({ at: "2026-03-02 09:00", reply: "2026-03-02 09:30", status: "lost", visit: { booked: "2026-03-02 10:00", starts: "2026-03-04 10:00", status: "cancelled" } });
  await lead({ at: "2026-03-04 12:00", reply: "2026-03-04 12:20", status: "won", visit: { booked: "2026-03-05 08:00", starts: "2026-03-05 14:00" }, quote: { sent: "2026-03-05 16:00", total: 100_000, status: "won", decided: "2026-03-06 09:00" }, job: { at: "2026-03-12 08:00", status: "cancelled" }, money: [{ at: "2026-03-06 09:05", cents: 30_000 }, { at: "2026-03-09 11:00", cents: 30_000, kind: "refund" }] });
  await lead({ at: "2026-03-08 01:30", reply: "2026-03-08 03:30", status: "lost", visit: { booked: "2026-03-09 09:00", starts: "2026-03-10 09:00", status: "booked" }, quote: { sent: "2026-03-10 12:00", total: 90_000, status: "lost", decided: "2026-03-10 23:59" } });
  await lead({ at: "2026-03-09 08:00", failedReply: "2026-03-09 08:05" });
  await lead({ at: "2026-03-10 23:59", reply: "2026-03-11 00:04", status: "won", visit: { booked: "2026-03-11 00:01", starts: "2026-03-12 09:00", status: "booked" }, quote: { sent: "2026-03-10 23:59", total: 70_000, status: "won", decided: "2026-03-11 00:00" }, job: { at: "2026-03-15 08:00" }, money: [{ at: "2026-03-11 00:00", cents: 70_000 }, { at: null, cents: 9_000, status: "failed" }, { at: null, cents: 8_000, status: "pending" }] });
  await lead({ at: "2026-03-11 00:00", reply: "2026-03-11 00:01", status: "contacted" });
  await lead({ at: "2026-02-10 10:00", reply: "2026-02-10 10:15", status: "lost", visit: { booked: "2026-02-11 09:00", starts: "2026-02-12 09:00" }, quote: { sent: "2026-02-12 12:00", total: 20_000, status: "lost", decided: "2026-03-01 00:00" }, money: [{ at: "2026-03-02 12:00", cents: 5_000, kind: "refund" }] });
});
afterAll(cleanUp);

const numbers = async (from: string, to: string, source?: string) => (await db.rpc("numbers", { p_from: from, p_to: to, p_source: source }).single().throwOnError()).data;

describe("March 1 to 10, 2026", () => {
  it("counts leads by the day they came in, in New York", async () => expect((await numbers("2026-03-01", "2026-03-10")).leads).toBe(6)); // A B C D E F
  it("takes the middle of the reply times, through the clock change and without the failed message", async () => {
    // 5, 10, 20, 30 and 60 minutes. On the wall clock D's reply looks like two hours.
    expect(await numbers("2026-03-01", "2026-03-10")).toMatchObject({ replied: 5, reply_minutes: 20 });
  });
  it("counts a lead as booked unless its visit was cancelled", async () => expect((await numbers("2026-03-01", "2026-03-10")).booked).toBe(4)); // A C D F
  it("counts visits by the day they were booked", async () => expect((await numbers("2026-03-01", "2026-03-10")).visits).toBe(3)); // A C D. F was booked a minute after midnight.
  it("counts answers by the day of the answer, and keeps a cancelled job in the win rate", async () => {
    // Won: A C. Lost: D G. F was answered at midnight, on March 11.
    expect(await numbers("2026-03-01", "2026-03-10")).toMatchObject({ decided: 4, won: 2 });
  });
  it("leaves cancelled jobs out of the won jobs", async () => expect((await numbers("2026-03-01", "2026-03-10")).won_jobs).toBe(1)); // A
  it("adds payments and takes away refunds on the day the money moved", async () => {
    // 1,000 + 500 + 300 - 300 - 50. Failed and pending payments don't count.
    expect((await numbers("2026-03-01", "2026-03-10")).money_cents).toBe(145_000);
  });
  it("knows the first day with a lead", async () => expect((await numbers("2026-03-01", "2026-03-10")).first_day).toBe("2026-02-10"));
});

describe("other ranges", () => {
  it("puts the edges on the right side of midnight", async () => {
    expect(await numbers("2026-02-28", "2026-02-28")).toMatchObject({ leads: 1, decided: 0, money_cents: 0 });
    expect(await numbers("2026-03-11", "2026-03-11")).toMatchObject({ leads: 1, visits: 1, won: 1, won_jobs: 1, money_cents: 70_000 });
  });
  it("adds up: two halves make the whole", async () => {
    const [a, b, all] = await Promise.all([numbers("2026-03-01", "2026-03-05"), numbers("2026-03-06", "2026-03-10"), numbers("2026-03-01", "2026-03-10")]);
    for (const key of ["leads", "replied", "booked", "visits", "decided", "won", "won_jobs", "money_cents"] as const) expect(a[key]! + b[key]!, key).toBe(all[key]);
  });
  it("gives zeros, and no reply time, for days without records", async () => {
    expect(await numbers("2025-01-01", "2025-01-31")).toMatchObject({ leads: 0, replied: 0, reply_minutes: null, booked: 0, visits: 0, decided: 0, won_jobs: 0, money_cents: 0 });
  });
  it("keeps to one source, for money too", async () => {
    expect(await numbers("2026-03-01", "2026-03-10", "phone")).toMatchObject({ leads: 1, visits: 1, won: 1, money_cents: 150_000 });
  });
  it("counts the day the clocks go back as one day", async () => {
    const lead = writer(business);
    await lead({ at: "2026-11-01 00:00" });
    await admin.from("customer").insert({ business_id: business, name: "Late", phone: "+16143330001" }).select("id").single().throwOnError().then(({ data }) =>
      admin.from("lead").insert({ business_id: business, customer_id: data.id, source: "phone", service: "Leak repair", urgency: "soon", created_at: "2026-11-02T04:59:00Z" }).throwOnError()); // 23:59 in New York, 25 hours later.
    expect((await numbers("2026-11-01", "2026-11-01")).leads).toBe(2);
    expect((await numbers("2026-11-02", "2026-11-02")).leads).toBe(0);
  });
});

describe("trends", () => {
  it("group leads by weeks that start on Monday", async () => {
    const { data } = await db.rpc("leads_by_week", { p_from: "2026-03-01", p_to: "2026-03-10" }).throwOnError();
    // March 1 is a Sunday, so A belongs to the week of February 23.
    expect(data).toEqual([{ week: "2026-02-23", source: "phone", leads: 1 }, { week: "2026-03-02", source: "website_form", leads: 3 }, { week: "2026-03-09", source: "website_form", leads: 2 }]);
  });
  it("follow the leads of the range as far as they have come", async () => {
    // Replied: all but E. Booked: A C D F. Quoted: A C D F. Won, and the job not cancelled: A F.
    expect((await db.rpc("lead_path", { p_from: "2026-03-01", p_to: "2026-03-10" }).single().throwOnError()).data).toEqual({ leads: 6, replied: 5, booked: 4, quoted: 4, won: 2 });
  });
});

describe("the helper that writes New York times", () => {
  it("knows winter, summer and the hour that doesn't exist", () => {
    expect([ny("2026-03-01 00:00"), ny("2026-03-10 23:59"), ny("2026-03-08 01:30"), ny("2026-03-08 03:30")]).toEqual(["2026-03-01T05:00:00.000Z", "2026-03-11T03:59:00.000Z", "2026-03-08T06:30:00.000Z", "2026-03-08T07:30:00.000Z"]);
  });
});
