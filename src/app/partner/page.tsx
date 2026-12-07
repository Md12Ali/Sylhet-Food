import Link from "next/link";
import { Shell } from "@/components/Shell";

export const metadata = { title: "Partner with Sylhet Food" };

export default function PartnerPage() {
  return (
    <Shell>
      <section className="bg-brand-900 text-white">
        <div className="container-x py-16">
          <h1 className="max-w-2xl font-display text-4xl font-extrabold sm:text-5xl">Grow your restaurant with Sylhet Food</h1>
          <p className="mt-4 max-w-xl text-white/75">Reach hungry customers across Sylhet. Manage orders in real time, update your menu instantly and track every taka you earn.</p>
          <Link href="/partner/apply" className="btn-accent mt-8 !px-8 !py-3">Apply now</Link>
        </div>
      </section>
      <div className="container-x mt-12 grid gap-5 md:grid-cols-3">
        {[
          ["📲", "Live order dashboard", "Accept orders, set preparation time and mark food ready — customers see updates instantly."],
          ["🧾", "Transparent commission", "Agreed commission on food subtotal only. Clear reports for every order and settlement."],
          ["🛵", "Delivery handled", "Our riders pick up and deliver, or use your own delivery staff where approved."],
        ].map(([i, t, b]) => (
          <div key={t} className="card p-6">
            <span className="text-3xl">{i}</span>
            <h2 className="mt-3 font-semibold">{t}</h2>
            <p className="mt-1 text-sm text-black/60">{b}</p>
          </div>
        ))}
      </div>
      <div className="container-x mt-10 card p-6">
        <h2 className="font-semibold">What you'll need</h2>
        <ul className="mt-2 list-inside list-disc space-y-1 text-sm text-black/65">
          <li>Valid trade licence for your restaurant</li>
          <li>TIN / VAT details where applicable</li>
          <li>Food safety documentation where required by the Bangladesh Food Safety Authority</li>
          <li>Bank account or approved payout details for settlements</li>
          <li>Menu with prices, restaurant logo and photos</li>
        </ul>
        <p className="mt-3 text-sm text-black/50">Restaurants go live only after our team verifies the documents.</p>
      </div>
    </Shell>
  );
}
