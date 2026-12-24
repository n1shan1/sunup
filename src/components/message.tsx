import type { ReactNode } from "react";

export const Message = ({ title, children }: { title: string; children: ReactNode }) => <div className="grid max-w-xl justify-items-start gap-5 py-12 sm:py-20"><h1>{title}</h1>{children}</div>;
/** Pages show this themselves for a missing record, so that their title can say it too. */
export const Missing = () => <Message title="This page isn’t here"><p>The record may belong to another demo, or to one that has ended. Every visitor has their own copy.</p></Message>;
