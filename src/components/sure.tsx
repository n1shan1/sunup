import type { ReactNode } from "react";

/** Asks once more before something that can't be undone. */
export const Sure = ({ open, children }: { open: string; children: ReactNode }) => (
  <details className="group">
    <summary className="link inline-flex min-h-11 cursor-pointer list-none items-center [&::-webkit-details-marker]:hidden">{open}</summary>
    <div className="mt-1 grid gap-3 rounded-lg bg-page p-4">{children}</div>
  </details>
);
