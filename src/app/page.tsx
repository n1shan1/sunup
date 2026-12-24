import type { Metadata } from "next";
import { ActionForm } from "@/components/form";
import { Foot } from "@/components/foot";
import { Mark } from "@/components/mark";
import { startDemo } from "@/lib/actions";
import type { Params } from "@/lib/filters";
import { NAME } from "@/lib/site";
import { here } from "@/lib/store";
import { ENOUGH, NUMBERS } from "@/lib/words";

export const metadata: Metadata = { alternates: { canonical: "/" } };

export default async function Start({ searchParams }: { searchParams: Promise<Params> }) {
  const { request, next, ended } = await searchParams, b = await here();
  return (
    <>
      <header className="mx-auto flex min-h-16 max-w-6xl items-center gap-2 px-4 text-lg font-bold sm:px-6"><span className="text-accent"><Mark /></span>{NAME}</header>
      <main className="mx-auto max-w-6xl px-4 pt-8 pb-12 sm:px-6 sm:pt-16">
        <div className="grid items-center gap-x-14 gap-y-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
          <div>
            <h1 className="text-4xl sm:text-5xl">Know what needs you before the phone starts ringing</h1>
            <p className="mt-5 max-w-[36rem] text-lg">{NAME} is a morning page for the owner of a home-services company. In this demo it&rsquo;s 7 am at Harrow &amp; Pike Roofing. Four leads wrote since last night, and nobody has replied yet.</p>
            {ended && <p className="mt-5 rounded-lg bg-accent-soft p-4">Your last demo has ended. Demos are deleted after a day. You can start a new one.</p>}
            {request && <p className="mt-5 rounded-lg bg-accent-soft p-4">Your request from the website is waiting. The demo opens with it on the screen.</p>}
            <ActionForm action={startDemo} submit={request ? "Open the demo with my request" : b ? "Open your demo" : "Open the demo"} busy="Opening…" className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-3">
              {typeof request === "string" && <input type="hidden" name="request" value={request} />}
              {typeof next === "string" && <input type="hidden" name="next" value={next} />}
            </ActionForm>
            <p className="mt-3 text-muted">No sign-up. You get your own copy, and it is deleted within 24 hours.</p>
          </div>
          <picture>
            <source srcSet="/today-dark.webp" media="(prefers-color-scheme: dark)" />
            <img src="/today-light.webp" width={1180} height={1000} alt="The first screen of the demo: four leads without a reply, quotes that end this week, and today’s visits and jobs" fetchPriority="high" className="w-full rounded-xl border border-line" />
          </picture>
        </div>
        <section aria-labelledby="meaning" className="mt-20 sm:mt-28">
          <h2 id="meaning" className="text-2xl">What each number means</h2>
          <p className="mt-2 max-w-[65ch] text-muted">Every number in the demo opens the records it was counted from, with the ones it leaves out and why. A rate or a median from fewer than {ENOUGH} records is not shown.</p>
          <dl className="mt-6 max-w-3xl divide-y divide-line border-y border-line">
            {Object.values(NUMBERS).map((n) => <div key={n.name} className="grid gap-x-6 py-3 sm:grid-cols-[11rem_1fr]"><dt className="font-semibold">{n.name}</dt><dd className="text-muted">{n.rule}</dd></div>)}
          </dl>
        </section>
      </main>
      <Foot />
    </>
  );
}
