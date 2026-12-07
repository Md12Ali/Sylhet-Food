import Link from "next/link";
import { Logo } from "./Logo";

export function Footer() {
  return (
    <footer className="mt-20 bg-brand-950 text-white/80">
      <div className="container-x grid gap-10 py-14 sm:grid-cols-2 lg:grid-cols-5">
        <div className="lg:col-span-2">
          <Logo light />
          <p className="mt-4 max-w-sm text-sm text-white/60">Good Food. Fast Delivery. Local restaurants across Sylhet City, delivered by riders from our community.</p>
          <p className="mt-4 text-xs text-white/40">Payments: Cash on Delivery · bKash</p>
        </div>
        <div>
          <h3 className="mb-3 text-sm font-semibold text-white">Order</h3>
          <ul className="space-y-2 text-sm">
            <li><Link href="/restaurants" className="hover:text-white">All restaurants</Link></li>
            <li><Link href="/offers" className="hover:text-white">Offers</Link></li>
            <li><Link href="/account" className="hover:text-white">Track an order</Link></li>
          </ul>
        </div>
        <div>
          <h3 className="mb-3 text-sm font-semibold text-white">Partner with us</h3>
          <ul className="space-y-2 text-sm">
            <li><Link href="/partner" className="hover:text-white">Add your restaurant</Link></li>
            <li><Link href="/rider" className="hover:text-white">Ride with us</Link></li>
          </ul>
        </div>
        <div>
          <h3 className="mb-3 text-sm font-semibold text-white">Help</h3>
          <ul className="space-y-2 text-sm">
            <li><Link href="/help" className="hover:text-white">Help centre & FAQ</Link></li>
            <li><Link href="/terms" className="hover:text-white">Terms & conditions</Link></li>
            <li><Link href="/privacy" className="hover:text-white">Privacy policy</Link></li>
            <li><Link href="/refund-policy" className="hover:text-white">Cancellation & refunds</Link></li>
          </ul>
        </div>
      </div>
      <div className="border-t border-white/10">
        <div className="container-x flex flex-col justify-between gap-2 py-5 text-xs text-white/40 sm:flex-row">
          <span>© {new Date().getFullYear()} Sylhet Food. All prices in BDT (৳).</span>
          <span>Sylhet, Bangladesh · Asia/Dhaka</span>
        </div>
      </div>
    </footer>
  );
}
