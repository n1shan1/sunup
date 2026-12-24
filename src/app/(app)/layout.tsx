import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Foot } from "@/components/foot";
import { Live } from "@/components/live";
import { Mark } from "@/components/mark";
import { Nav } from "@/components/nav";
import { switchRole } from "@/lib/actions";
import { env } from "@/lib/env";
import { session } from "@/lib/session";
import { NAME } from "@/lib/site";
import { here } from "@/lib/store";
import { ROLES } from "@/lib/words";

// Every visitor has their own demo behind these pages, so there is nothing to find for a search engine.
export const metadata: Metadata = { robots: { index: false } };

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const b = await here();
  if (!b) redirect("/?ended=1");
  const { data } = await (await session()).auth.getSession();
  return (
    <>
      <a href="#content" className="button fixed top-2 left-2 z-30 -translate-y-20 focus:translate-y-0">Skip to the content</a>
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex min-h-16 max-w-6xl items-center gap-x-8 px-4 sm:px-6">
          <Link href="/today" className="flex min-h-11 items-center gap-2 text-lg font-bold text-ink"><span className="text-accent"><Mark /></span>{NAME}</Link>
          <Nav />
          <form action={switchRole} className="ml-auto">
            <fieldset className="flex items-center gap-2">
              <legend className="sr-only">See the dashboard as</legend>
              <span className="hidden text-sm text-muted lg:inline" aria-hidden="true">See it as</span>
              <div className="flex rounded-lg border border-line p-0.5">
                {Object.entries(ROLES).map(([role, name]) => <button key={role} name="role" value={role} aria-pressed={b.role === role} className="min-h-10 cursor-pointer rounded-md px-3 text-muted aria-pressed:bg-accent-soft aria-pressed:font-semibold aria-pressed:text-accent">{name}</button>)}
              </div>
            </fieldset>
          </form>
        </div>
      </header>
      <main id="content" tabIndex={-1} className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-10">{children}</main>
      <Foot />
      {data.session && <Live url={env("SUPABASE_URL")} apiKey={env("SUPABASE_PUBLISHABLE_KEY")} token={data.session.access_token} business={b.id} />}
    </>
  );
}
