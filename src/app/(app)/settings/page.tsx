import type { Metadata } from "next";
import { ActionForm } from "@/components/form";
import { Sure } from "@/components/sure";
import { saveSettings, startOver } from "@/lib/actions";
import { here } from "@/lib/store";

export const metadata: Metadata = { title: "Settings" };
const ZONES = { "America/New_York": "Eastern Time", "America/Chicago": "Central Time", "America/Denver": "Mountain Time", "America/Phoenix": "Arizona", "America/Los_Angeles": "Pacific Time", "America/Anchorage": "Alaska", "Pacific/Honolulu": "Hawaii" };

export default async function Settings() {
  const b = (await here())!, staff = b.role === "staff", website = process.env.WEBSITE_URL?.replace(/\/$/, "");
  return (
    <>
      <h1>Settings</h1>
      <div className="mt-6 grid max-w-xl gap-12">
        <section aria-labelledby="business">
          <h2 id="business">Business</h2>
          {staff && <p className="mt-1 text-muted">Only the owner can change these.</p>}
          <ActionForm action={saveSettings} submit="Save settings" disabled={staff} className="mt-4 flex flex-wrap items-center gap-4" key={b.role}>
            <label className="field w-full">Name<input name="name" defaultValue={b.name} maxLength={80} required disabled={staff} autoComplete="off" /></label>
            <label className="field w-full">Reply to a new lead within
              <span className="flex items-center gap-2 text-ink"><input name="minutes" type="number" inputMode="numeric" min={5} max={240} defaultValue={b.reply_target_minutes} required disabled={staff} className="!w-24" /> minutes</span>
              <span className="text-sm">After that, a lead without a reply moves to &ldquo;Needs attention&rdquo;.</span>
            </label>
            <label className="field w-full">Time zone
              <select name="zone" defaultValue={b.time_zone} disabled={staff}>{Object.entries(ZONES).map(([zone, name]) => <option key={zone} value={zone}>{name}</option>)}</select>
              <span className="text-sm">Decides which day a lead, a visit or a payment belongs to.</span>
            </label>
          </ActionForm>
        </section>
        {website && (
          <section aria-labelledby="try">
            <h2 id="try">See a lead arrive</h2>
            <p className="mt-1">Fill in the form on the company&rsquo;s website, with this page open beside it. The request shows up here without a reload.</p>
            <p className="mt-3"><a href={`${website}/inspection?office=${b.form_id}`} target="_blank" rel="noopener" className="button-quiet">Open the website form in a new tab</a></p>
          </section>
        )}
        <section aria-labelledby="roles">
          <h2 id="roles">Owner and staff</h2>
          <p className="mt-1">Switch between them at the top of the page. Staff can reply, book visits and move jobs along. They see no amounts, can&rsquo;t answer a quote and can&rsquo;t change these settings. The database enforces this, not only the screens.</p>
        </section>
        <section aria-labelledby="over">
          <h2 id="over">Start over</h2>
          <Sure open="Reset this demo"><p>Everything you changed is deleted, and the next demo starts at 7 in the morning again.</p><ActionForm action={startOver} submit="Delete and start over" quiet className="flex flex-wrap items-center gap-3" /></Sure>
        </section>
      </div>
    </>
  );
}
