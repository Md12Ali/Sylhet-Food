import { LegalPage } from "@/components/LegalPage";

export const metadata = { title: "Cancellation & refund policy" };

export default function RefundPolicy() {
  return (
    <LegalPage title="Cancellation & refund policy" updated="7 December 2026">
      <h2>Cancelling</h2>
      <ul>
        <li>You can cancel free of charge from your order page until the restaurant accepts the order.</li>
        <li>After acceptance, contact support. Our team can cancel where the restaurant agrees or a problem occurred.</li>
        <li>If a restaurant rejects your order, it is cancelled automatically.</li>
      </ul>
      <h2>Refunds</h2>
      <ul>
        <li>bKash orders that are cancelled or rejected are refunded to the same bKash account.</li>
        <li>For missing, incorrect or unacceptable items, open a support ticket within 24 hours with your order code. Approved refunds are processed to your original payment method.</li>
        <li>Cash on Delivery orders that were paid can be refunded via bKash or another method agreed with support.</li>
      </ul>
      <h2>Coupons</h2>
      <p>If an order is cancelled before it is accepted, any coupon used becomes available again.</p>
    </LegalPage>
  );
}
