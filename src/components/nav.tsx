"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

const icon = (d: ReactNode) => <svg viewBox="0 0 24 24" className="size-6 sm:hidden" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{d}</svg>;
const PAGES = [
  ["/today", "Today", icon(<><path d="M3 18h18" /><path d="M7 18a5 5 0 0 1 10 0" /><path d="M12 6v3M4.6 9.6l2 2M19.4 9.6l-2 2" /></>)],
  ["/leads", "Leads", icon(<><path d="M4 5h16v11H9l-5 4z" /><path d="M8 10.5h8" /></>)],
  ["/jobs", "Jobs", icon(<><path d="m3 11 9-6 9 6" /><path d="M6 10v9h12v-9" /></>)],
  ["/settings", "Settings", icon(<><path d="M4 8h9M17 8h3M4 16h3M11 16h9" /><circle cx="15" cy="8" r="2" /><circle cx="9" cy="16" r="2" /></>)],
] as const;

/** At the top on wide screens, under the thumb on phones. */
export function Nav() {
  const path = usePathname();
  return (
    <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-10 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] sm:static sm:border-0 sm:bg-transparent sm:pb-0">
      <ul className="flex sm:gap-1">
        {PAGES.map(([href, name, image]) => {
          const current = path === href || path.startsWith(`${href}/`) || (href === "/today" && path.startsWith("/numbers"));
          return (
            <li key={href} className="flex-1 sm:flex-none">
              <Link href={href} aria-current={current ? "page" : undefined} className="flex min-h-14 flex-col items-center justify-center gap-0.5 text-sm text-muted aria-[current]:font-semibold aria-[current]:text-accent sm:min-h-11 sm:rounded-md sm:px-3 sm:text-base sm:hover:text-ink sm:aria-[current]:bg-accent-soft">{image}{name}</Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
