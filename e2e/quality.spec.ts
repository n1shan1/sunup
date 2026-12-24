import { randomUUID } from "node:crypto";
import AxeBuilder from "@axe-core/playwright";
import { expect, open, test } from "./fixtures";

for (const scheme of ["light", "dark"] as const) {
  test(`every screen is sound at three widths, ${scheme}`, async ({ demo: page }) => {
    test.setTimeout(90_000);
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: "reduce" });
    const link = async (name: string) => (await page.getByRole("link", { name }).first().getAttribute("href"))!;
    const paths = ["/", "/today", "/leads", "/jobs", "/settings", "/numbers/money", "/numbers/reply", await link("Dorothy Vance"), await link("Neil Stratton"), await link("Ruth Abernathy"), "/leads/nobody"];
    for (const path of paths) {
      await open(page, path);
      for (const width of [360, 768, 1440]) {
        await page.setViewportSize({ width, height: 800 });
        await expect(page.locator("h1:visible")).toHaveCount(1); // And no longer the loading state.
        await expect(page).toHaveTitle(/Sunup/); // The title can arrive after the page.
        expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${path} at ${width}`).toBeLessThanOrEqual(0);
        const { violations } = await new AxeBuilder({ page }).analyze();
        expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(" ")}`), `${path} at ${width}`).toEqual([]);
      }
    }
  });
}

test("the whole morning works with the keyboard", async ({ demo: page }) => {
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "Skip to the content" })).toBeFocused();
  await page.keyboard.press("Enter");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "Dorothy Vance" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { level: 1, name: "Dorothy Vance" })).toBeVisible();
});

test("only the start page is open to strangers", async ({ clean: page, request }) => {
  for (const path of ["/today", "/leads", "/numbers/money"]) {
    const answer = await request.get(path, { maxRedirects: 0 });
    expect(answer.status(), path).toBe(307);
    expect(new URL(answer.headers().location, "http://x").pathname).toBe("/");
  }
  // A link can't send people to another site.
  await open(page, "/?next=//evil.example.com/today");
  await page.getByRole("button", { name: "Open the demo" }).click();
  await expect(page).toHaveURL("/today");
  const { headers } = await (async () => { const r = await request.get("/"); return { headers: r.headers() }; })();
  expect(headers["content-security-policy"]).toContain("frame-ancestors 'none'");
  expect((await request.get("/api/health")).status()).toBe(200);
});

test("a missing record says so, and the page is never without a title", async ({ demo: page }) => {
  await page.addInitScript(() => {
    const seen: string[] = ((window as unknown as { titles: string[] }).titles = []);
    const look = () => { if (document.body && seen.at(-1) !== document.title) seen.push(document.title); requestAnimationFrame(look); };
    look();
  });
  for (const path of ["/leads/nobody", `/leads/${randomUUID()}`, `/jobs/${"-".repeat(36)}`, `/jobs/${randomUUID()}`, "/numbers/none"]) {
    await open(page, path);
    await expect(page.getByRole("heading", { level: 1, name: "This page isn’t here" })).toBeVisible();
    await expect(page).toHaveTitle("Not found | Sunup");
    await expect(page.locator("[data-live=true]")).toBeAttached(); // The connection starts with a refresh.
    await page.waitForLoadState("networkidle");
    const titles = await page.evaluate(() => (window as unknown as { titles: string[] }).titles);
    expect(titles.slice(titles.findIndex(Boolean)), path).toEqual(["Not found | Sunup"]);
  }
});
