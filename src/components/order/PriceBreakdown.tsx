import { bdt } from "@/lib/client";

export function PriceBreakdown({ q, couponCode }: { q: { subtotal: number; deliveryFee: number; serviceCharge: number; discount: number; total: number }; couponCode?: string | null }) {
  return (
    <dl className="space-y-1.5 text-sm">
      <div className="flex justify-between"><dt className="text-black/60">Subtotal</dt><dd>{bdt(q.subtotal)}</dd></div>
      <div className="flex justify-between"><dt className="text-black/60">Delivery fee</dt><dd>{bdt(q.deliveryFee)}</dd></div>
      {q.serviceCharge > 0 && <div className="flex justify-between"><dt className="text-black/60">Service charge</dt><dd>{bdt(q.serviceCharge)}</dd></div>}
      {q.discount > 0 && <div className="flex justify-between text-brand-700"><dt>Discount{couponCode ? ` (${couponCode})` : ""}</dt><dd>−{bdt(q.discount)}</dd></div>}
      <div className="flex justify-between border-t border-black/10 pt-2 text-base font-bold"><dt>Total</dt><dd>{bdt(q.total)}</dd></div>
    </dl>
  );
}
