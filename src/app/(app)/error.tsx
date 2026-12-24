"use client";

import { Message } from "@/components/message";

export default function ErrorPage({ retry }: { retry: () => void }) {
  return <Message title="This page didn’t load"><p>The records are safe. The database may be busy for a moment.</p><button type="button" className="button" onClick={retry}>Try again</button></Message>;
}
