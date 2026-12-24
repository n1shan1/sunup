// Makes the portfolio screenshots and a one-minute recording of the running app.
// Run: npm run assets, or with another address: npm run assets -- https://example.com
// It needs WEBSITE_URL to be set, because it takes the demo's form from the link to the website.
import { randomUUID } from "node:crypto";
import { copyFileSync, rmSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { chromium, type Page } from "@playwright/test";

const site = process.argv[2] ?? "http://localhost:3007";
const docs = fileURLToPath(new URL("../docs/", import.meta.url));
const start = async (page: Page) => { await page.getByRole("button", { name: "Open the demo" }).click(); await page.getByRole("heading", { name: "Needs attention" }).waitFor(); };
const live = (page: Page) => page.locator("[data-live=true]").waitFor({ state: "attached" });
/** Sends a request as the roofing website does. */
async function send(page: Page, name: string, phone: string) {
  const settings = await page.context().newPage();
  await settings.goto(`${site}/settings`);
  const link = await settings.getByRole("link", { name: /Open the website form/ }).getAttribute("href");
  await settings.close();
  const form = /[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}/.exec(link!)![0];
  return async () => {
    const answer = await fetch(`${site}/api/enquiries`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ form, submission: randomUUID(), name, phone, address: "12 Wren Hollow, Dublin, OH 43017", service: "Storm damage repair", urgency: "soon", note: "Three slates in the yard." }) });
    if (!answer.ok) throw new Error(`The request was refused: ${answer.status}`);
  };
}

async function pictures() {
  const browser = await chromium.launch();
  for (const [name, width, height, colorScheme] of [["desktop", 1440, 900, "light"], ["mobile", 390, 844, "light"], ["dark", 1440, 900, "dark"]] as const) {
    const context = await browser.newContext({ locale: "en-US", colorScheme, viewport: { width, height }, deviceScaleFactor: name === "mobile" ? 2 : 1 });
    const page = await context.newPage();
    const shot = async (what: string) => { await page.waitForTimeout(700); await page.screenshot({ path: `${docs}images/${name}-${what}.png` }); };
    await page.goto(site, { waitUntil: "networkidle" });
    await shot("start");
    await start(page);
    await shot("today");
    if (name === "dark") { await context.close(); continue; }
    await page.getByRole("link", { name: "Dorothy Vance" }).click();
    await page.getByRole("heading", { level: 1, name: "Dorothy Vance" }).waitFor();
    await shot("lead");
    for (const [what, path, heading] of [["number", "/numbers/win", "Win rate"], ["leads", "/leads", "Leads"], ["jobs", "/jobs", "Jobs"]]) {
      await page.goto(site + path);
      await page.getByRole("heading", { level: 1, name: heading }).waitFor();
      await shot(what!);
    }
    await context.close();
  }
  await browser.close();
}

async function film() {
  const browser = await chromium.launch();
  const size = { width: 1280, height: 720 };
  const context = await browser.newContext({ locale: "en-US", colorScheme: "light", viewport: size, recordVideo: { dir: `${docs}recording`, size } });
  const page = await context.newPage();
  const video = page.video()!;
  /** A caption at the bottom of the recording. It is not part of the app. */
  const say = async (text: string, seconds: number) => {
    await page.evaluate((words) => {
      const bar = document.querySelector<HTMLElement>("#caption") ?? document.body.appendChild(Object.assign(document.createElement("div"), { id: "caption" }));
      document.querySelector<HTMLElement>("[data-live]")?.style.setProperty("bottom", "80px"); // Above the caption.
      bar.textContent = words;
      bar.style.cssText = "position:fixed;inset:auto 0 0;z-index:9;padding:16px 32px;background:#1b2030;color:#fff;font-size:24px;font-weight:600;text-align:center";
    }, text);
    await page.waitForTimeout(seconds * 1000);
  };
  await page.goto(site, { waitUntil: "networkidle" });
  await say("It’s 7 am at a roofing company. What needs the owner first?", 5);
  await start(page);
  await say("Four people wrote last night, and nobody has replied. The emergency comes first.", 6);
  await page.getByRole("link", { name: "Dorothy Vance" }).click();
  await page.getByRole("heading", { level: 1, name: "Dorothy Vance" }).waitFor();
  await say("A reply is ready to send. Change it, or send it as it is.", 5);
  await page.getByRole("button", { name: "Send reply" }).click();
  const next = page.getByRole("link", { name: /Next without a reply/ });
  await next.waitFor();
  await next.scrollIntoViewIfNeeded();
  await say("Then on to the next one, without going back to the list.", 4);
  await page.getByRole("link", { name: "Today", exact: true }).click();
  await page.getByRole("heading", { name: "3 leads without a reply" }).waitFor();
  const arrive = await send(page, "Dana Whitcomb", "(614) 555-0187");
  await live(page);
  await say("Someone fills in the form on the website now.", 3);
  await arrive();
  await page.getByText("New lead from Dana Whitcomb").waitFor();
  await say("The lead appears at once, without a reload.", 5);
  const rate = page.getByRole("link", { name: /Win rate/ }).first();
  await rate.evaluate((e) => e.scrollIntoView({ block: "center", behavior: "smooth" }));
  await say("Seven numbers, for any period.", 4);
  await rate.click();
  await page.getByRole("heading", { level: 1, name: "Win rate" }).waitFor();
  await say("Click one to see its rule, and every quote behind it.", 6);
  await page.getByRole("link", { name: "Today", exact: true }).click();
  await page.getByRole("heading", { name: "Needs attention" }).waitFor();
  await page.getByRole("button", { name: "Staff" }).click();
  await page.getByRole("button", { name: "Staff", pressed: true }).waitFor();
  await page.getByRole("link", { name: /Win rate/ }).first().evaluate((e) => e.scrollIntoView({ block: "center", behavior: "smooth" }));
  await say("Staff see the same work without the money. The database holds it back.", 6);
  await say("Concept project with invented customers. Built with Next.js and Supabase.", 4);
  await context.close();
  copyFileSync(await video.path(), `${docs}demo.webm`);
  rmSync(`${docs}recording`, { recursive: true });
  await browser.close();
}

await Promise.all([pictures(), film()]);
console.log("Saved docs/images and docs/demo.webm");
