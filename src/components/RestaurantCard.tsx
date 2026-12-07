import Link from "next/link";
import { SafeImg } from "./SafeImg";
import { bdtServer } from "./format";

export interface RestaurantCardData {
  slug: string;
  name: string;
  cuisines: string[];
  coverUrl: string | null;
  ratingAvg: number;
  ratingCount: number;
  prepTimeMins: number;
  minOrder: number; // poisha
  deliveryFeeFrom: number | null; // poisha
  isOpen: boolean;
  isDemo: boolean;
  isSponsored?: boolean;
  deal?: string | null;
}

export function RestaurantCard({ r }: { r: RestaurantCardData }) {
  return (
    <Link href={`/restaurants/${r.slug}`} className="group block">
      <div className="relative aspect-[16/10] overflow-hidden rounded-2xl bg-black/5">
        <SafeImg src={r.coverUrl} alt={r.name} className={`h-full w-full transition duration-500 group-hover:scale-105 ${r.isOpen ? "" : "grayscale"}`} />
        <div className="absolute left-2 top-2 flex flex-wrap gap-1">
          {r.deal && <span className="rounded-full bg-saffron-500 px-2 py-0.5 text-[11px] font-bold text-white">{r.deal}</span>}
          {r.isSponsored && <span className="rounded-full bg-black/60 px-2 py-0.5 text-[11px] font-medium text-white">Sponsored</span>}
          {r.isDemo && <span className="rounded-full bg-white/90 px-2 py-0.5 text-[11px] font-bold text-amber-700">DEMO DATA</span>}
        </div>
        <span className="absolute bottom-2 left-2 rounded-full bg-white px-2 py-0.5 text-xs font-semibold shadow">
          {r.prepTimeMins + 15}–{r.prepTimeMins + 30} min
        </span>
        {!r.isOpen && <span className="absolute inset-0 grid place-items-center bg-black/40 text-sm font-semibold text-white">Closed now</span>}
      </div>
      <div className="mt-2.5 flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="truncate font-semibold group-hover:text-brand-700">{r.name}</h3>
          <p className="truncate text-sm text-black/55">{r.cuisines.join(" · ")}</p>
        </div>
        <span className="shrink-0 text-sm font-semibold">
          {r.ratingCount > 0 ? (
            <>
              ★ {r.ratingAvg.toFixed(1)} <span className="font-normal text-black/40">({r.ratingCount})</span>
            </>
          ) : (
            <span className="font-normal text-black/40">New</span>
          )}
        </span>
      </div>
      <p className="mt-0.5 text-xs text-black/50">
        {r.deliveryFeeFrom !== null ? `Delivery from ${bdtServer(r.deliveryFeeFrom)}` : "Delivery fee at checkout"} · Min. {bdtServer(r.minOrder)}
      </p>
    </Link>
  );
}
