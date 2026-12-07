import { LegalPage } from "@/components/LegalPage";

export const metadata = { title: "Privacy policy" };

export default function Privacy() {
  return (
    <LegalPage title="Privacy policy" updated="7 December 2026">
      <p>We collect only the information needed to take, deliver and support your orders, and to verify restaurant partners and riders.</p>
      <h2>What we collect</h2>
      <ul>
        <li>Customers: mobile number, name, optional email, delivery addresses and map location, order and payment history.</li>
        <li>Riders: identity documents (NID), photo, vehicle documents and GPS location while online for deliveries.</li>
        <li>Restaurants: business registration, trade licence, tax and settlement details.</li>
      </ul>
      <h2>How we protect it</h2>
      <ul>
        <li>Identity and business documents are stored in private storage, never at public URLs, and are viewable only by authorised administrators. Every view is logged.</li>
        <li>Only the last four digits of NID numbers are stored in our database.</li>
        <li>Rider location is shared with the customer only while their order is on the way, and tracking stops after delivery.</li>
        <li>Payment secrets are never stored in your browser; card/wallet details are handled by bKash.</li>
      </ul>
      <h2>Retention and deletion</h2>
      <p>You can ask us to delete your account. We keep order and financial records for as long as Bangladesh tax and accounting law requires, then delete or anonymise them.</p>
      <h2>Your rights</h2>
      <p>You may request access to or correction of your data through support. We follow applicable Bangladesh data protection law.</p>
    </LegalPage>
  );
}
