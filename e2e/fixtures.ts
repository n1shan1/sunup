import { createClient } from "@supabase/supabase-js";
import { randomUUID } from "node:crypto";
import { expect, test as base, type APIRequestContext, type Page } from "@playwright/test";

process.loadEnvFile(".env.local"); // Lets the tests delete the demos they start.
export const admin = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, { auth: { persistSession: false } });
export const HOUSE_FORM = "00000000-0000-4000-8000-000000000008";

const userOf = async (page: Page) => {
  const cookies = (await page.context().cookies()).filter((c) => c.name.includes("auth-token")).sort((a, b) => a.name.localeCompare(b.name));
  if (!cookies.length) return undefined;
  return (JSON.parse(Buffer.from(cookies.map((c) => c.value).join("").replace("base64-", ""), "base64url").toString()) as { user: { id: string } }).user.id;
};
export async function formOf(page: Page): Promise<string> {
  const { data } = await admin.from("business").select("form_id").eq("owner_id", await userOf(page)).single().throwOnError();
  return data.form_id;
}

/** Opens an address and waits for the finished page. While a page streams in, it holds a second, hidden copy of its content for a moment. */
export async function open(page: Page, address: string) {
  const answer = await page.goto(address);
  await page.waitForFunction(() => { const titles = document.querySelectorAll("h1"); return titles.length === 1 && titles[0]!.checkVisibility(); });
  return answer;
}

/** A page that fails on any browser error, and deletes its demo afterwards. "demo" starts one and opens the Today page. */
export const test = base.extend<{ clean: Page; demo: Page }>({
  clean: async ({ page }, run) => {
    const problems: string[] = [];
    page.on("console", (m) => { if (["error", "warning"].includes(m.type()) && !/status of 404/.test(m.text())) problems.push(m.text()); });
    page.on("pageerror", (e) => problems.push(e.message));
    await run(page);
    const user = await userOf(page);
    if (user) await admin.auth.admin.deleteUser(user);
    expect(problems).toEqual([]);
  },
  demo: async ({ clean: page }, run) => {
    await open(page, "/");
    await page.getByRole("button", { name: "Open the demo" }).click();
    await expect(page.getByRole("heading", { name: "Needs attention" })).toBeVisible();
    await run(page);
  },
});
export { expect };

let last = 0;
export const website = (over: Record<string, unknown> = {}) => ({ form: HOUSE_FORM, submission: randomUUID(), name: "Wanda Test", phone: `(614) 555-01${String(20 + (last++ % 60))}`, address: "1 Main St, Dublin, OH 43016", service: "Storm damage repair", urgency: "soon", note: "Three slates in the yard.", ...over });
/** Sends as the website's server does, for a visitor of its own. */
export const send = (request: APIRequestContext, body: object, headers: Record<string, string> = { Authorization: "Bearer test-website-key-00000000000000", "X-Visitor": randomUUID() }) => request.post("/api/enquiries", { data: body, headers });
