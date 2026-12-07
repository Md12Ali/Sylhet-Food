import Link from "next/link";
import { Shell } from "@/components/Shell";
import { Faq } from "@/components/home/Faq";
import { getSettings } from "@/lib/settings";

export const dynamic = "force-dynamic";
export const metadata = { title: "Help centre" };

export default async function HelpPage() {
  const s = await getSettings();
  return (
    <Shell>
      <div className="container-x py-10">
        <h1 className="section-title">Help centre</h1>
        <div className="mt-6 grid gap-4 md:grid-cols-3">
          <Link href="/account" className="card p-5 hover:ring-brand-400"><p className="text-2xl">📦</p><p className="mt-2 font-semibold">Track my order</p><p className="text-sm text-black/55">See live status and your delivery code.</p></Link>
          <Link href="/account/support" className="card p-5 hover:ring-brand-400"><p className="text-2xl">💬</p><p className="mt-2 font-semibold">Report a problem</p><p className="text-sm text-black/55">Missing or wrong items, late delivery, payment and refunds.</p></Link>
          <div className="card p-5"><p className="text-2xl">📞</p><p className="mt-2 font-semibold">Contact us</p><p className="text-sm text-black/55">{s.supportPhone || "Phone support coming soon"}{s.supportEmail && <> · {s.supportEmail}</>}</p></div>
        </div>
        <h2 className="section-title mt-12 text-center">FAQ</h2>
        <div className="mt-6"><Faq /></div>
      </div>
    </Shell>
  );
}
