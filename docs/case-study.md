# What needs the owner at 7 am, on one page

**Concept project** | Dashboard

I built this for owners of small service companies who begin the day by looking through messages, a calendar and a spreadsheet. One page shows who is waiting for a reply, which quotes are about to end and who has to be where.

Live demo: not live yet | [One-minute video](demo.webm) | Source code: private

![Today. Four leads without a reply on the left, the day's visits and jobs on the right](images/desktop-today.png)

## The problem

Most dashboards open with charts. An owner first needs to know what can't wait. When they do look at a number, they often can't tell what it includes, so they don't trust it.

## What I built

- A morning page that puts people before numbers
- A reply that is ready to send, and a link to the next person waiting
- Seven numbers, each with its rule and the records behind it
- Leads from the website that appear without a reload
- A view for staff that hides the money

![Who sends what, and who sees what](architecture.svg)

## Try it

1. Choose **Open the demo**, then open Dorothy Vance and choose **Send reply**.
2. Follow **Next without a reply** until nobody is waiting.
3. Open **Win rate** and count the quotes behind it.

## Key decisions

**Every number opens its records.** One database function counts, and the list uses the same records. New numbers take longer to add, because each needs a rule and a list.

**Small numbers get no rate.** With fewer than 10 records, the page says "Not enough data". Owners of very small companies will see that often.

## What went wrong

The page said it was live, but new leads didn't appear. The connection reported "subscribed" before the database had agreed, and the database had refused: the visitor's access token was sent too late. A browser test found it. The page now sends the token first and waits for the database's own answer.

## Results I measured

| Check | Result | How it was tested |
|---|---|---|
| Numbers match a count by hand | All seven, with refunds, cancelled jobs and clock changes | Database tests on a small set of records, Dec 24, 2026 |
| A new lead appears | 0.2 to 0.5 s after it is sent | 9 requests with everything on one computer, Dec 24, 2026 |
| Accessibility problems found | 0 on every screen, light and dark | axe-core at 360, 768 and 1440 px, Dec 24, 2026 |
| All tests | 63 unit and database tests and 22 browser tests pass | Local run, Dec 24, 2026 |

These are tests on one computer with invented data.

## What a client version would add

- Sign-in for the owner and staff
- Replies by email or text message
- Their calendar, quotes and payments

## Built with

Next.js, TypeScript, Supabase, Tailwind CSS, Vitest and Playwright
