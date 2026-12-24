import { describe, expect, it } from "vitest";
import { before, readFilters, withFilters } from "@/lib/filters";
import { addDays, clock, dayIn, duration, isDay, money, near, span } from "@/lib/format";

const today = "2026-12-24";

describe("filters in the address", () => {
  it("show this month unless told otherwise", () => expect(readFilters({}, today)).toEqual({ range: "month", from: "2026-12-01", to: today, source: undefined }));
  it("show the last 30 days in the first week of a month", () => {
    expect(readFilters({}, "2026-12-07")).toMatchObject({ range: "30d", from: "2026-11-08" });
    expect(readFilters({}, "2026-12-08")).toMatchObject({ range: "month", from: "2026-12-01" });
    expect(readFilters({ range: "month" }, "2026-12-01")).toMatchObject({ from: "2026-12-01", to: "2026-12-01" });
  });
  it("count today as one of the days", () => {
    expect(readFilters({ range: "30d" }, today).from).toBe("2026-11-25");
    expect(readFilters({ range: "90d" }, today).from).toBe("2026-09-26");
  });
  it("take custom days in any order, and never the future", () => {
    expect(readFilters({ range: "custom", from: "2026-12-10", to: "2026-12-01" }, today)).toMatchObject({ from: "2026-12-01", to: "2026-12-10" });
    expect(readFilters({ range: "custom", from: "2026-12-10", to: "2027-05-01" }, today)).toMatchObject({ to: today });
  });
  it.each([
    { range: "custom" }, { range: "custom", from: "2026-02-30", to: today }, { range: "custom", from: "2027-01-01", to: "2027-01-05" }, { range: "custom", from: "2020-01-01", to: today }, { range: "week" }, { range: ["30d", "90d"] }, { range: "__proto__" }, { range: "toString" },
  ])("fall back for %j", (params) => expect(readFilters(params, today).range).toBe("month"));
  it("ignore a source that doesn't exist", () => {
    expect(readFilters({ source: "phone" }, today).source).toBe("phone");
    expect(readFilters({ source: "fax" }, today).source).toBeUndefined();
  });
  it("survive the way into an address and back", () => {
    for (const params of [{}, { range: "90d", source: "referral" }, { range: "custom", from: "2026-11-01", to: "2026-11-09" }]) {
      const read = readFilters(params, today), url = new URL(withFilters("/today", read, today, { status: "new" }), "http://x");
      expect(readFilters(Object.fromEntries(url.searchParams), today)).toEqual(read);
      expect(url.searchParams.get("status")).toBe("new");
    }
    expect(withFilters("/today", readFilters({}, today), today)).toBe("/today");
  });
});

describe("the period before", () => {
  it("has the same length and ends the day before", () => {
    expect(before({ from: "2026-12-01", to: "2026-12-24" })).toEqual({ from: "2026-11-07", to: "2026-11-30" });
    expect(before({ from: "2026-03-08", to: "2026-03-08" })).toEqual({ from: "2026-03-07", to: "2026-03-07" });
  });
});

describe("format", () => {
  it("days", () => {
    expect([addDays("2026-02-28", 1), addDays("2028-02-28", 1), addDays("2026-01-01", -1)]).toEqual(["2026-03-01", "2028-02-29", "2025-12-31"]);
    expect([isDay("2026-12-24"), isDay("2026-13-01"), isDay("24.12.2026"), isDay(undefined)]).toEqual([true, false, false, false]);
    expect([span("2026-12-01", "2026-12-24"), span("2026-11-25", "2026-12-24"), span(today, today)]).toEqual(["Dec 1 to 24", "Nov 25 to Dec 24", "Dec 24"]);
    expect([near(today, today), near("2026-12-25", today), near("2026-12-23", today), near("2026-12-28", today)]).toEqual(["today", "tomorrow", "yesterday", "Dec 28"]);
  });
  it("times in the business's zone", () => {
    expect(dayIn("America/New_York", "2026-12-25T04:59:00Z")).toBe("2026-12-24");
    expect(clock("America/New_York", "2026-12-24T12:05:00Z")).toBe("7:05 am");
    expect(clock("America/New_York", "2026-07-24T04:00:00Z")).toBe("12:00 am");
  });
  it("durations", () => expect([0, 6.4, 60, 125, 498, 1440, 1500, 4000].map(duration)).toEqual(["0 min", "6 min", "1 h", "2 h 5 min", "8 h 18 min", "1 day", "1 day 1 h", "2 days 18 h"]));
  it("money", () => expect([0, 100, 123_456, 1_684_000, -5_000].map(money)).toEqual(["$0", "$1", "$1,234.56", "$16,840", "-$50"]));
});
