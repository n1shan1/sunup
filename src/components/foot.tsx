import { MAKER } from "@/lib/site";

export const Foot = () => (
  <footer className="mx-auto max-w-6xl px-4 pt-6 pb-28 text-sm text-muted sm:px-6 sm:pb-10">
    <p className="max-w-[70ch]"><strong className="font-semibold text-ink">Concept project.</strong> The company, the customers and the numbers are invented. No message leaves this demo, and each demo is deleted within 24 hours. Made by <a href={MAKER.href} className="link">{MAKER.name}</a>.</p>
  </footer>
);
