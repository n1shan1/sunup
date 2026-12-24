# Sunup

A morning page for the owner of a home-services company. It shows who is waiting for a reply, which quotes are about to end and where everyone has to be today. Seven numbers sit below that, and each one opens the records it was counted from.

**Concept project.** The company, Harrow & Pike Roofing, and all of its customers are invented. Replies are saved in the demo and never sent to anyone.

Built with Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS, Supabase (PostgreSQL, Auth, Realtime) and Zod.

![How a request reaches the dashboard, and who sees what](docs/architecture.svg)

## Run it

You need Node.js 24 or newer and Docker Desktop.

```bash
npm install
npm run db:start
npx supabase status -o env --override-name api.url=SUPABASE_URL --override-name auth.publishable_key=SUPABASE_PUBLISHABLE_KEY --override-name auth.secret_key=SUPABASE_SECRET_KEY > .env.local
npm run dev
```

Open http://localhost:3007 and choose **Open the demo**. No account is needed. `.env.example` explains the optional settings.

To send requests from [the roofing website](https://github.com/n1shan1/harrow-and-pike), run it too and add `WEBSITE_URL="http://localhost:3006"` here. Its README lists its own settings.

## Check it

```bash
npm run typecheck
npm run lint
npm test
npx playwright install chromium-headless-shell
npm run test:e2e
```

`npm test` and the browser tests use the local database, so start it first. Run them one after the other.

- `npm test` compares every number with a small set of records that was calculated by hand, including refunds, cancelled jobs and the days when the clocks change. It also tests who may read and change what.
- `npm run test:e2e` builds the app and works through the morning in a browser: by mouse, by keyboard, at 360, 768 and 1440 pixels, light and dark, with an accessibility check of every screen.

GitHub runs all of these on every push to `main`.

## A two-minute tour

It is always 7 am when a demo starts.

1. **Today.** Four leads have no reply. Open Dorothy Vance, the emergency, and choose **Send reply**.
2. Follow **Next without a reply** through the other three.
3. **Win rate.** Open it from the numbers. The page shows the rule and every quote that was counted.
4. Change the period or the source, then copy the address into another browser. It opens the same view.
5. **Staff.** Switch at the top right. The money is gone, and so is everything only an owner can do.
6. **Settings** has a button to start the demo again.

## What each number means

The database calculates them in one function, `numbers`, and the lists behind them use the same views. Days begin and end at midnight in the company's time zone.

| Number | Rule | Counted on |
|---|---|---|
| Leads | Every lead that came in, from any source | The day it came in |
| First reply time | Median time from the lead to the first message or call | The day the lead came in |
| Booked visits | Visits booked, without those cancelled | The day of the booking |
| Booking rate | Leads that got a visit ÷ all leads | The day the lead came in |
| Won jobs | Quotes won, without jobs cancelled later | The day the customer said yes |
| Win rate | Quotes won ÷ quotes won or lost | The day the customer answered |
| Money received | Payments that went through − refunds | The day the money moved |

- **Fewer than 10 records give no rate and no median.** The page says "Not enough data" and shows the count.
- **Each number is compared with the period before it,** of the same length. There is no comparison if the records don't go back that far.
- **"This month" becomes "Last 30 days"** during the first seven days of a month, because three days say little.
- **A job cancelled later doesn't change the win rate.** The customer did say yes.

## Decisions

- **What needs a person comes first, numbers second.** On a phone, the four waiting leads fill the first screen.
- **The database holds the rules.** It counts, checks each step and decides who sees what. Staff can't read amounts even with their own request to the database, because the hiding isn't done on the page.
- **Money is stored in whole cents** and times in UTC.
- **Every visitor gets their own copy of the data,** made from fixed random numbers, so everyone sees the same story. Copies are deleted after about a day.
- **New leads arrive through Supabase Realtime.** If that connection drops, the page asks again every 20 seconds.
- **A short-lived access token reaches the browser, only for that connection.** The session itself stays in cookies that scripts can't read.
- **Charts are plain SVG in one color.** Each has a table with the same values.
- **The public address for requests always gives the same answer.** A different one would tell strangers whose number is already a customer's.

## Speed

Lighthouse gave the start page 99 for performance and 100 for accessibility, best practices and SEO on 24 December 2026, with its own slow phone and connection. The main text or picture appeared after 2.0 s. It was one run on the production build and one computer. The screens behind the start page weren't measured this way.

A new lead appeared on an open page 0.2 to 0.5 seconds after it was sent, with everything on one computer.

## Put it online

It needs a Supabase project and a host that runs Next.js, such as Vercel.

1. Create the Supabase project, turn on **anonymous sign-ins**, and apply the migrations with `npx supabase link` and `npx supabase db push`.
2. Set `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` and `SUPABASE_SECRET_KEY` on the host **before the first build**. The page’s security rules are written during the build, and they name the database’s address. Without it, live updates are blocked.
3. For the website, set `WEBSITE_URL` and `WEBSITE_KEY` here, and `LEADS_KEY` there with the same value.
4. Check `/api/health`. It should return `{"ok":true}`.

**It has not been online yet.** Everything above was tested with the local database only.

`npm run assets` makes the screenshots and the recording in `docs/`. Run it against a production build, with `DEMO_START_LIMIT` raised.

## Known limits

- Nothing is sent. A real version would connect email or text messages in `reply_to_lead`.
- There is no sign-in for real owners and staff. Visitors switch roles in their own demo.
- Quotes are recorded here, not written here.
- The AI receptionist's leads in the demo are examples. The address accepts its requests with a key, but Rung doesn't send any yet.
- The browser tests run in Chromium only.
- **The name:** Sunup is a working title. It was not checked against trademarks.
