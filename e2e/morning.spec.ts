import { expect, open, test } from "./fixtures";

test("the owner handles four leads, one after the other", async ({ demo: page }) => {
  await expect(page.getByRole("heading", { name: "4 leads without a reply" })).toBeVisible();
  await page.getByRole("link", { name: "Dorothy Vance" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Dorothy Vance" })).toBeVisible();
  await expect(page.getByLabel("Your reply")).toHaveValue(/^Hi Dorothy, this is Harrow & Pike Roofing\./);
  await page.getByRole("button", { name: "Send reply" }).click();
  await expect(page.getByText(/You wrote, today at 7:0\d am/)).toBeVisible();
  for (const name of ["Andre Whitlock", "Maeve Collins", "Hector Ruiz"]) {
    await page.getByRole("link", { name: `Next without a reply: ${name}` }).click();
    await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
    await page.getByRole("button", { name: "I called instead" }).click();
    await expect(page.getByText(/You called, today/)).toBeVisible();
  }
  await expect(page.getByRole("link", { name: /Next without a reply/ })).toHaveCount(0);
  await page.getByRole("link", { name: "Today", exact: true }).click();
  await expect(page.getByRole("heading", { name: "3 quotes without an answer" })).toBeVisible();
  await expect(page.getByRole("heading", { name: /leads? without a reply/ })).toHaveCount(0);
});

test("each item on the main screen opens its own record", async ({ demo: page }) => {
  const main = page.locator("main");
  const items = await main.locator("section[aria-labelledby=needs] li a, section[aria-labelledby=day] li a").evaluateAll((all) => all.map((a) => [a.textContent!, a.getAttribute("href")!] as const));
  expect(items.length).toBe(15); // 4 leads, 3 quotes, 2 jobs, and 6 visits and jobs today.
  for (const [name, href] of items) {
    await open(page, href);
    await expect(page.getByRole("heading", { level: 1 })).toContainText(name);
  }
});

test("a quote is won, and its job gets a technician and is done", async ({ demo: page }) => {
  await page.getByRole("link", { name: "Neil Stratton" }).click();
  await expect(page.getByText("$16,840")).toBeVisible();
  await page.getByRole("button", { name: "Mark as won" }).click();
  await expect(page.getByText(/^Won on/)).toBeVisible();
  await page.getByRole("link", { name: /^Job on/ }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Roof replacement for Neil Stratton" })).toBeVisible();
  await expect(page.getByRole("button", { name: "They’re on the way" })).toBeDisabled();
  await page.getByLabel("Who does this job?").selectOption({ label: "Ray Okoro" });
  await page.getByRole("button", { name: "Assign" }).click();
  for (const step of ["They’re on the way", "Work has started", "The job is done"]) await page.getByRole("button", { name: step }).click();
  await expect(page.locator("[aria-current=step]")).toHaveText("Completed");
  await expect(page.getByText(/The owner set the job to "completed"/)).toBeVisible();
});

test("a visit in the past is refused with a reason, and a later one is booked", async ({ demo: page }) => {
  await page.getByRole("link", { name: "Maeve Collins" }).click();
  await page.getByLabel("Time").fill("06:00");
  await page.getByLabel("Day").evaluate((e) => { (e as HTMLInputElement).value = (e as HTMLInputElement).min; });
  await page.getByRole("button", { name: "Book the visit" }).click();
  await expect(page.getByText("That time has passed. Choose a later one.")).toBeVisible();
  await page.getByLabel("Time").fill("14:00");
  await page.getByRole("button", { name: "Book the visit" }).click();
  await expect(page.getByText(/at 2:00 pm booked/)).toBeVisible();
});

test("the first screen of a phone shows what needs attention", async ({ demo: page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await open(page, "/today");
  await expect(page.getByRole("heading", { name: "4 leads without a reply" })).toBeInViewport();
  await expect(page.getByRole("link", { name: "Hector Ruiz" })).toBeInViewport();
  await expect(page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Jobs" })).toBeInViewport();
});
