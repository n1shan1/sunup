import { dayOf, money } from "@/lib/format";
import type { moneyFor } from "@/lib/store";

/** What was quoted and what was paid. Only the owner's pages have these records at all. */
export function Amounts({ quote, zone, data }: { quote: string; zone: string; data: Awaited<ReturnType<typeof moneyFor>> }) {
  const payments = data.payments.filter((p) => p.quote_id === quote);
  return (
    <table className="plain mt-3 w-full">
      <tbody>
        {data.lines.filter((l) => l.quote_id === quote).map((l) => <tr key={l.description}><th scope="row">{l.quantity === 1 ? l.description : `${l.quantity} × ${l.description}`}</th><td className="text-right">{money(l.quantity * l.unit_price_cents)}</td></tr>)}
        <tr className="font-semibold"><th scope="row" className="font-semibold">Total</th><td className="text-right">{money(data.total[quote])}</td></tr>
        {payments.map((p) => <tr key={p.id} className="text-muted"><th scope="row">{p.kind === "refund" ? "Refunded" : p.status === "failed" ? "Payment failed" : p.status === "pending" ? "Payment on its way" : "Paid"}{p.settled_at && `, ${dayOf(zone, p.settled_at)}`}</th><td className={`text-right ${p.status === "failed" ? "line-through" : ""}`}>{p.kind === "refund" && "-"}{money(p.amount_cents)}</td></tr>)}
      </tbody>
    </table>
  );
}
