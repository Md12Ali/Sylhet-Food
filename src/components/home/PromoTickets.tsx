import Link from "next/link";
import { PromoCode } from "./PromoCode";

export type PromoItem = {
  id: string;
  code: string;
  type: "PERCENT" | "FIXED" | "FREE_DELIVERY";
  value: number;
  minOrder: number;
  firstOrderOnly: boolean;
  description: string | null;
  endsAt: Date | null;
  restaurant: { name: string; slug: string; isDemo: boolean } | null;
};

const THEMES = {
  PERCENT: "from-brand-600 to-brand-900",
  FIXED: "from-saffron-500 to-saffron-700",
  FREE_DELIVERY: "from-ink to-black",
} as const;

function headline(o: PromoItem) {
  if (o.type === "PERCENT") return { big: `${o.value}%`, small: "OFF" };
  if (o.type === "FIXED") return { big: `৳${o.value}`, small: "OFF" };
  return { big: "Free", small: "Delivery" };
}

function endsLabel(date: Date | null) {
  if (!date) return null;
  return `Ends ${date.toLocaleDateString("en-GB", { day: "numeric", month: "short" })}`;
}

/**
 * Restaurant-by-restaurant offer tickets. A horizontally scrolling row on mobile,
 * a grid on larger screens. Every offer comes from a real coupon row in the database.
 */
export function PromoTickets({ items }: { items: PromoItem[] }) {
  return (
    <div className="-mx-4 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-3 sm:mx-0 sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-0 lg:grid-cols-3">
      {items.map((o) => {
        const h = headline(o);
        const href = o.restaurant ? `/restaurants/${o.restaurant.slug}` : "/restaurants";
        const ends = endsLabel(o.endsAt);
        const condition = o.description ?? (o.minOrder > 0 ? `On orders above ৳${o.minOrder}` : "No minimum order");
        return (
          <article
            key={o.id}
            className={`relative flex min-w-[280px] snap-start flex-col overflow-hidden rounded-3xl bg-gradient-to-br text-white shadow-lg ${THEMES[o.type]}`}
          >
            {/* Decorative blobs */}
            <div aria-hidden className="pointer-events-none absolute -right-10 -top-10 h-36 w-36 rounded-full bg-white/10" />
            <div aria-hidden className="pointer-events-none absolute -bottom-12 -left-8 h-28 w-28 rounded-full bg-white/10" />

            <div className="relative flex items-start justify-between gap-3 p-5 pb-4">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-white/70">
                  {o.restaurant ? o.restaurant.name : "All restaurants"}
                </p>
                <p className="mt-1 font-display text-5xl font-extrabold leading-none">
                  {h.big} <span className="text-2xl font-bold">{h.small}</span>
                </p>
              </div>
              {o.restaurant?.isDemo && (
                <span className="rounded-full bg-black/30 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide">Demo</span>
              )}
            </div>

            {/* Ticket perforation */}
            <div className="relative flex items-center" aria-hidden>
              <span className="absolute -left-3 h-6 w-6 rounded-full bg-[#f7f7f5]" />
              <span className="mx-5 w-full border-t-2 border-dashed border-white/35" />
              <span className="absolute -right-3 h-6 w-6 rounded-full bg-[#f7f7f5]" />
            </div>

            <div className="relative flex flex-1 flex-col gap-3 p-5 pt-4">
              <p className="text-sm text-white/85">
                {condition}
                {o.firstOrderOnly && " · first order only"}
              </p>
              <div className="mt-auto flex flex-wrap items-center justify-between gap-3">
                <PromoCode code={o.code} />
                <Link href={href} className="text-sm font-semibold text-white underline-offset-4 hover:underline">
                  Order now →
                </Link>
              </div>
              {ends && <p className="text-xs text-white/60">{ends}</p>}
            </div>
          </article>
        );
      })}
    </div>
  );
}
