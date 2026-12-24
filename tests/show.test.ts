import { describe, expect, it } from "vitest";
import { show, type Row } from "@/lib/numbers";

const now: Row = { leads: 52, replied: 48, reply_minutes: 14.4, booked: 18, visits: 19, decided: 12, won: 7, won_jobs: 6, money_cents: 3_120_050, first_day: "2026-09-25" };
const was: Row = { ...now, leads: 46, reply_minutes: 17, booked: 14, visits: 19, decided: 15, won: 9, won_jobs: 9, money_cents: 3_500_000 };
const by = (a: Row, b: Row | undefined, role: "owner" | "staff" = "owner") => Object.fromEntries(show(a, b, role).map((n) => [n.key, n]));

describe("numbers in words", () => {
  it("say the value, how it came about and what changed", () => {
    expect(by(now, was)).toMatchObject({
      leads: { value: "52", change: "6 more than before (46)" },
      reply: { value: "14 min", how: "The middle of 48 first replies", change: "3 min faster than before (17 min)" },
      visits: { value: "19", change: "Same as before (19)" },
      booking: { value: "35%", how: "18 of 52 leads", change: "5 points higher than before (30%)" },
      jobs: { value: "6", change: "3 fewer than before (9)" },
      win: { value: "58%", how: "7 of 12 answered quotes", change: "2 points lower than before (60%)" },
      money: { value: "$31,200.50", change: "$3,799.50 less than before ($35,000)" },
    });
  });
  it("say nothing about rates and medians from fewer than 10 records", () => {
    const few = by({ ...now, leads: 9, replied: 9, decided: 9 }, was);
    expect([few.booking.value, few.reply.value, few.win.value]).toEqual([undefined, undefined, undefined]);
    expect(few.leads.value).toBe("9"); // A count is exact, however small.
    expect(by({ ...now, leads: 10, replied: 10, decided: 10 }, was).booking.value).toBeDefined();
  });
  it("don't compare with days before the first record, or with too few records", () => {
    expect(by(now, undefined).leads.change).toBe("No earlier records");
    expect(by(now, { ...was, decided: 3 }).win.change).toBe("Too few records before");
  });
  it("one point is one point", () => expect(by({ ...now, leads: 100, booked: 31 }, { ...was, leads: 100, booked: 30 }).booking.change).toBe("1 point higher than before (30%)"));
  it("leave money out for staff", () => expect(by(now, was, "staff").money).toBeUndefined());
});
