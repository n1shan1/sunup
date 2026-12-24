import { expect, open, test } from "./fixtures";

const VIEW = "?range=30d&source=phone";
const cents = (text: string) => Math.round(Number(text.replace(/[^\d.-]/g, "")) * 100);

test("every number opens the records it was counted from", async ({ demo: page }) => {
  await open(page, `/today${VIEW}`);
  const list = page.locator("section[aria-labelledby=numbers] ul.panel > li");
  let values: Record<string, string> = {};
  // Read in one go: while the page streams in, rows can still be replaced.
  await expect(async () => {
    const rows = await list.evaluateAll((all) => all.map((row) => [row.querySelector("a")!.textContent!, row.querySelector("span")!.textContent!]));
    expect(rows).toHaveLength(7);
    values = Object.fromEntries(rows);
  }).toPass();
  for (const [name, one] of [["Leads", "leads?"], ["Booked visits", "visits?"], ["Won jobs", "won quotes?"]]) {
    await open(page, `/today${VIEW}`);
    await list.getByRole("link", { name, exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`range=30d&source=phone$`));
    await expect(page.getByRole("heading", { name: new RegExp(`^${values[name]} ${one} counted$`) }), name).toBeVisible();
    await expect(page.locator("section").filter({ hasText: " counted" }).first().getByRole("listitem")).toHaveCount(Number(values[name]));
  }
  await open(page, `/numbers/booking${VIEW}`);
  const parts = (await page.getByText(/^\d+ of \d+ leads/).textContent())!.match(/\d+/g)!.map(Number);
  await expect(page.getByText("Got a visit", { exact: true })).toHaveCount(parts[0]);
  await expect(page.getByRole("listitem").filter({ has: page.locator("a[href^='/leads/']") })).toHaveCount(parts[1]);
  await open(page, `/numbers/money${VIEW}`);
  await expect(page.getByRole("heading", { name: / counted$/ }).first()).toBeVisible();
  const amounts = await page.locator("section").first().getByRole("listitem").locator("span.num").allTextContents();
  expect(amounts.map(cents).reduce((a, b) => a + b, 0)).toBe(cents(values["Money received"]));
  await open(page, `/numbers/win?range=90d`);
  await expect(page.getByRole("heading", { level: 1, name: "Win rate" })).toBeVisible();
  const counted = page.getByText(/^\d+ of \d+ answered quotes/);
  await expect(counted).toHaveCount(1); // While the page streams in, its text can exist twice.
  const [won, all] = (await counted.textContent())!.match(/\d+/g)!.map(Number);
  expect(await page.locator("main p.num.text-5xl").textContent()).toBe(`${Math.round((won / all) * 100)}%`);
});

test("a filtered view is an address that shows the same to someone else", async ({ demo: page, browser, baseURL }) => {
  await page.getByRole("combobox", { name: "Source" }).selectOption("AI receptionist");
  await expect(page).toHaveURL(/^[^?]+\/today\?range=(month|30d)&source=ai_receptionist$/);
  await page.getByLabel("Period").selectOption("Last 90 days");
  await expect(page).toHaveURL(/range=90d/);
  await expect(page.getByRole("heading", { name: "Last 90 days" })).toBeVisible();
  const read = (p: typeof page) => p.locator("section[aria-labelledby=numbers] ul.panel > li span.num").allTextContents();
  const mine = await read(page), address = page.url();
  // Someone else has no demo yet. They get one, and land on the same view.
  const context = await browser.newContext({ baseURL }), other = await context.newPage();
  await open(other, address);
  await expect(other).toHaveURL(/\/\?next=/);
  await other.getByRole("button", { name: "Open the demo" }).click();
  await expect(other.getByRole("heading", { name: "Last 90 days" })).toBeVisible();
  expect(other.url()).toBe(address);
  expect(await read(other)).toEqual(mine);
  await open(other, "/settings");
  await other.getByText("Reset this demo").click();
  await other.getByRole("button", { name: "Delete and start over" }).click();
  await expect(other.getByRole("button", { name: "Open the demo" })).toBeVisible();
  await context.close();
});

test("too few records say so instead of a rate", async ({ demo: page }) => {
  const day = new Date(Date.now() - 20 * 86_400_000).toISOString().slice(0, 10);
  await open(page, `/today?range=custom&from=${day}&to=${day}`);
  await expect(page.getByText("Not enough data")).toHaveCount(3);
  await expect(page.getByText(/It takes 10\.$/).first()).toBeVisible();
  await open(page, `/numbers/win?range=custom&from=${day}&to=${day}`);
  await expect(page.getByText("Not enough data")).toBeVisible();
});

test("custom days are chosen with the form", async ({ demo: page }) => {
  await open(page, "/leads");
  await page.getByLabel("Period").selectOption("Choose dates");
  const from = new Date(Date.now() - 40 * 86_400_000).toISOString().slice(0, 10), to = new Date(Date.now() - 35 * 86_400_000).toISOString().slice(0, 10);
  await page.getByLabel("From").fill(from);
  await page.getByLabel("To", { exact: true }).fill(to);
  await page.getByLabel("Status").selectOption("Won");
  await expect(page).toHaveURL(new RegExp(`from=${from}.*to=${to}|to=${to}.*from=${from}`));
  await expect(page.getByRole("status").filter({ hasText: /^\d+ leads?, / })).toBeVisible();
});

test("a list longer than a page has pages", async ({ demo: page }) => {
  await open(page, "/leads?range=90d");
  await expect(page.locator("ul.panel > li")).toHaveCount(50);
  await page.getByRole("link", { name: "Older" }).click();
  await expect(page.getByText(/^Page 2 of \d+$/)).toBeVisible();
  await open(page, "/leads?range=90d&page=99");
  await expect(page.getByText("There is no such page.")).toBeVisible();
});
