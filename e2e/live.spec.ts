import { randomUUID } from "node:crypto";
import { admin, expect, formOf, HOUSE_FORM, open, send, test, website } from "./fixtures";

test("a new lead appears without a reload", async ({ demo: page, request }) => {
  await expect(page.locator("[data-live=true]")).toBeAttached({ timeout: 15_000 });
  await page.evaluate(() => { (window as unknown as { same: boolean }).same = true; });
  expect((await send(request, website({ form: await formOf(page) }))).status()).toBe(200);
  await expect(page.getByText("New lead from Wanda Test")).toBeVisible();
  await expect(page.getByText(/Wanda Test just wrote about: storm damage repair\./)).toBeVisible();
  expect(await page.evaluate(() => (window as unknown as { same?: boolean }).same)).toBe(true);
  await page.getByRole("link", { name: "Open", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Wanda Test" })).toBeVisible();
  await expect(page.getByText("New lead from Wanda Test")).toHaveCount(0);
  await expect(page.getByText("Three slates in the yard.")).toBeVisible();
});

test("the notice about a new lead leaves with the page it appeared on", async ({ demo: page, request }) => {
  await expect(page.locator("[data-live=true]")).toBeAttached();
  await send(request, website({ form: await formOf(page) }));
  await expect(page.getByText("New lead from Wanda Test")).toBeVisible();
  await page.getByRole("link", { name: "Jobs", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Jobs" })).toBeVisible();
  await expect(page.getByText("New lead from Wanda Test")).toHaveCount(0);
});

test("staff see everything but money", async ({ demo: page }) => {
  await expect(page.getByText("Money received", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Staff" }).click();
  await expect(page.getByRole("button", { name: "Staff" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByText("Money received is hidden. Only the owner sees amounts.")).toBeVisible();
  const paths = ["/today", "/leads", "/jobs", "/jobs?show=past", "/numbers/money", "/numbers/win", "/settings"];
  for (const name of ["Neil Stratton", "Ruth Abernathy", "Curtis Boyle"]) paths.push((await page.getByRole("link", { name }).first().getAttribute("href"))!);
  for (const path of paths) {
    const answer = await open(page, path);
    // Also not in the data that comes along with the page.
    expect(await answer!.text(), path).not.toMatch(/\$\d{1,3}(,\d{3})+|_cents/);
    await expect(page.locator("main")).not.toContainText("$");
  }
  await open(page, "/settings");
  await expect(page.getByLabel("Name")).toBeDisabled();
  await page.getByRole("button", { name: "Owner" }).click();
  await open(page, "/numbers/money");
  await expect(page.locator("main")).toContainText("$");
});

test("a request from the public website opens in its sender's own demo", async ({ clean: page, request }) => {
  const sent = website();
  expect((await send(request, sent)).status()).toBe(200);
  await open(page, `/?request=${sent.submission}`);
  await page.getByRole("button", { name: "Open the demo with my request" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Wanda Test" })).toBeVisible();
  await expect(page.getByText("Three slates in the yard.")).toBeVisible();
});

test("the settings are saved, and lead to the website's form", async ({ demo: page }) => {
  await open(page, "/settings");
  await expect(page.getByRole("link", { name: "Open the website form in a new tab" })).toHaveAttribute("href", `https://roof.example.com/inspection?office=${await formOf(page)}`);
  await page.getByLabel(/^Reply to a new lead within/).fill("240");
  await page.getByRole("button", { name: "Save settings" }).click();
  await expect(page.getByText("Settings saved.")).toBeVisible();
  await open(page, "/today");
  await expect(page.getByRole("heading", { name: "3 leads without a reply" })).toBeVisible(); // Dorothy Vance is back inside the target.
});

test.describe("the address for requests", () => {
  test.afterAll(async () => { await admin.from("customer").delete().like("phone", "+161455501%"); });
  test("checks what it gets", async ({ request }) => {
    expect((await send(request, website({ phone: "12" }))).status()).toBe(400);
    expect((await send(request, website({ service: "Pools" }))).status()).toBe(400);
    expect((await send(request, website({ form: randomUUID() }))).status()).toBe(404);
    expect((await send(request, website({ leaveEmpty: "x" }))).status()).toBe(400);
    expect((await send(request, website({ note: "x".repeat(30_000) }))).status()).toBe(413);
    expect((await send(request, website(), { Authorization: "Bearer wrong" })).status()).toBe(401);
    expect((await request.post("/api/enquiries", { data: "not json", headers: { "Content-Type": "text/plain" } })).status()).toBe(400);
  });
  test("limits one visitor, not the whole website", async ({ request }) => {
    const headers = { Authorization: "Bearer test-website-key-00000000000000", "X-Visitor": randomUUID() };
    const answers = [];
    for (let i = 0; i < 4; i++) answers.push((await send(request, website(), headers)).status());
    expect(answers).toEqual([200, 200, 200, 429]);
    expect((await send(request, website())).status()).toBe(200);
  });
  test("tells only the receptionist which lead it made", async ({ request }) => {
    expect(await (await send(request, website({ form: HOUSE_FORM }))).json()).toEqual({ received: true });
    expect(await (await send(request, website(), { Authorization: "Bearer test-receptionist-key-0000000000" })).json()).toMatchObject({ received: true, lead: expect.any(String) });
  });
});
