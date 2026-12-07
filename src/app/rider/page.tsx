import Link from "next/link";
import { Shell } from "@/components/Shell";

export const metadata = { title: "Ride with Sylhet Food" };

export default function RiderPage() {
  return (
    <Shell>
      <section className="bg-saffron-500 text-white">
        <div className="container-x py-16">
          <h1 className="max-w-2xl font-display text-4xl font-extrabold sm:text-5xl">Deliver happiness across Sylhet</h1>
          <p className="mt-4 max-w-xl text-white/85">Choose when you ride, earn per delivery and get settled regularly. Bicycle, scooter or motorbike.</p>
          <Link href="/rider/apply" className="btn mt-8 bg-white !px-8 !py-3 text-saffron-600 hover:bg-white/90">Apply to ride</Link>
        </div>
      </section>
      <div className="container-x mt-12 grid gap-5 md:grid-cols-3">
        {[
          ["⏰", "Flexible hours", "Go online whenever you like — no fixed shifts."],
          ["💰", "Clear earnings", "See what you earn on every delivery in your dashboard."],
          ["🛡️", "Safe & verified", "Every order has a delivery code so you're protected on completion."],
        ].map(([i, t, b]) => (
          <div key={t} className="card p-6">
            <span className="text-3xl">{i}</span>
            <h2 className="mt-3 font-semibold">{t}</h2>
            <p className="mt-1 text-sm text-black/60">{b}</p>
          </div>
        ))}
      </div>
      <div className="container-x mt-10 card p-6 text-sm text-black/65">
        <h2 className="font-semibold text-ink">Requirements</h2>
        <ul className="mt-2 list-inside list-disc space-y-1">
          <li>National ID (NID) card</li>
          <li>Smartphone with mobile data and GPS</li>
          <li>Motorbike/scooter riders: valid driving licence and vehicle registration</li>
        </ul>
      </div>
    </Shell>
  );
}
