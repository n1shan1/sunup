import type { Metadata } from "next";
import Link from "next/link";
import { Missing } from "@/components/message";

export const metadata: Metadata = { title: "Not found" };
export default function NotFound() {
  return <main className="mx-auto max-w-6xl px-4 sm:px-6"><Missing /><p><Link href="/today" className="button">Go to today</Link></p></main>;
}
