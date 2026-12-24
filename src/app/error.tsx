"use client";

import { Message } from "@/components/message";

export default function ErrorPage({ retry }: { retry: () => void }) {
  return <main className="mx-auto max-w-6xl px-4 sm:px-6"><Message title="This page didn’t load"><p>The records are safe. The database may be busy for a moment.</p><button type="button" className="button" onClick={retry}>Try again</button></Message></main>;
}
