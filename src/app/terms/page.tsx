import { LegalPage } from "@/components/LegalPage";

export const metadata = { title: "Terms & conditions" };

export default function Terms() {
  return (
    <LegalPage title="Terms & conditions" updated="7 December 2026">
      <p>These terms govern use of the Sylhet Food platform, which connects customers with independent restaurants and delivery riders in Sylhet, Bangladesh.</p>
      <h2>Orders</h2>
      <ul>
        <li>Each order is placed with a single restaurant. The restaurant is responsible for food preparation, quality and food safety.</li>
        <li>Prices, delivery fees and discounts are shown before you confirm and are calculated by our servers at the time of ordering.</li>
        <li>An order is confirmed when the restaurant accepts it.</li>
      </ul>
      <h2>Payments</h2>
      <ul>
        <li>We accept Cash on Delivery and bKash. bKash payments are only treated as paid after confirmation from bKash.</li>
        <li>All amounts are in Bangladeshi Taka (BDT).</li>
      </ul>
      <h2>Delivery</h2>
      <ul>
        <li>Delivery times are estimates. Orders are completed only when the customer's delivery code is verified.</li>
        <li>We deliver only within active delivery zones.</li>
      </ul>
      <h2>Restaurant partners and riders</h2>
      <p>Partners and riders agree to separate partner/rider agreements covering commission, settlements, documents and conduct. Accounts are activated only after verification.</p>
      <h2>Contact</h2>
      <p>Questions? Use the Help centre or contact support from your account.</p>
    </LegalPage>
  );
}
