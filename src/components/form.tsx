"use client";

import { useActionState, useEffect, useRef, type ReactNode } from "react";
import type { Result } from "@/lib/actions";

type Action = (previous: Result, form: FormData) => Promise<Result>;

/** A form that says what happened. The message stays until the next try. */
export function ActionForm({ action, children, submit, busy, className, quiet, disabled }: { action: Action; children?: ReactNode; submit: string; busy?: string; className?: string; quiet?: boolean; disabled?: boolean }) {
  const [result, run, pending] = useActionState(action, {});
  const news = useRef<HTMLParagraphElement>(null);
  useEffect(() => { if (result.error) news.current?.focus(); }, [result]);
  return (
    <form action={run} className={className} onSubmit={(e) => pending && e.preventDefault()}>
      {children}
      <button type="submit" className={quiet ? "button-quiet" : "button"} aria-disabled={pending} disabled={disabled}>{pending ? busy ?? "Saving…" : submit}</button>
      <p role="status" ref={news} tabIndex={-1} className={`basis-full empty:absolute ${result.error ? "text-late" : "text-muted"}`}>{result.error ?? result.done}</p>
    </form>
  );
}
