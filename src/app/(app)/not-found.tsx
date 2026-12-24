import Link from "next/link";
import { Missing } from "@/components/message";

export default function NotFound() {
  return <><Missing /><p><Link href="/today" className="button">Go to today</Link></p></>;
}
