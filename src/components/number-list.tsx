import Link from "next/link";
import { withFilters, type Filters } from "@/lib/filters";
import type { Shown } from "@/lib/numbers";
import { ENOUGH, NUMBERS, type Role } from "@/lib/words";

/** The numbers with their meaning beside them. Each one opens the records it was counted from. */
export function NumberList({ numbers, filters, today, role }: { numbers: Shown[]; filters: Filters; today: string; role: Role }) {
  return (
    <ul className="panel mt-5 divide-y divide-line overflow-hidden">
      {numbers.map((n) => (
        <li key={n.key} className="row grid grid-cols-[1fr_auto] items-baseline gap-x-4 gap-y-0.5 px-4 py-3 lg:grid-cols-[11rem_9rem_17rem_1fr] lg:gap-x-6 lg:px-5">
          <Link href={withFilters(`/numbers/${n.key}`, filters, today)} prefetch={false} className="whole font-semibold">{NUMBERS[n.key].name}</Link>
          {n.value === undefined ? <span className="text-muted">Not enough data</span> : <span className="num text-right text-2xl leading-8 font-bold lg:text-left">{n.value}</span>}
          <span className="num col-span-2 text-muted lg:col-span-1">{n.value === undefined ? `${n.how}. It takes ${ENOUGH}.` : n.change}</span>
          <span className="col-span-2 text-sm text-pretty text-muted lg:col-span-1">{NUMBERS[n.key].rule}</span>
        </li>
      ))}
      {role === "staff" && <li className="px-4 py-3 text-muted lg:px-5">Money received is hidden. Only the owner sees amounts.</li>}
    </ul>
  );
}
