import { notFound } from "next/navigation";
import { Shell } from "@/components/Shell";
import { SafeImg } from "@/components/SafeImg";
import { Menu, MenuItemData } from "@/components/menu/Menu";
import { FavouriteButton } from "@/components/menu/FavouriteButton";
import { bdtServer } from "@/components/format";
import { db } from "@/lib/db";
import { toPoisha } from "@/lib/core/money";
import { DAY_NAMES, isOpenNow } from "@/lib/core/hours";
import { getClaims } from "@/lib/auth";
import { cookieLocation, toCard } from "@/server/catalog";
import { zoneToRule } from "@/server/quote";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: { slug: string } }) {
  const r = await db.restaurant.findUnique({ where: { slug: params.slug }, select: { name: true, status: true } });
  return { title: r && r.status === "APPROVED" ? r.name : "Restaurant" };
}

export default async function RestaurantPage({ params }: { params: { slug: string } }) {
  const r = await db.restaurant.findUnique({
    where: { slug: params.slug },
    include: {
      openingHours: { orderBy: { dayOfWeek: "asc" } },
      sections: { orderBy: { sortOrder: "asc" } },
      foodItems: { include: { variants: true, addons: { where: { isActive: true } } }, orderBy: [{ orderCount: "desc" }, { name: "asc" }] },
      coupons: { where: { isActive: true }, select: { type: true, value: true, endsAt: true, startsAt: true, code: true, minOrder: true } },
      reviews: { where: { status: "VISIBLE" }, orderBy: { createdAt: "desc" }, take: 5, include: { user: { select: { name: true } } } },
    },
  });
  // Unverified restaurants are never published.
  if (!r || r.status !== "APPROVED") notFound();

  const claims = await getClaims();
  const fav = claims ? await db.favourite.findFirst({ where: { userId: claims.sub, restaurantId: r.id } }) : null;
  const zones = (await db.deliveryZone.findMany({ where: { isActive: true } })).map(zoneToRule);
  const card = toCard(r, zones, cookieLocation());
  const open = !r.isPaused && isOpenNow(r.openingHours, new Date());

  const items: MenuItemData[] = r.foodItems.map((f) => ({
    id: f.id,
    name: f.name,
    nameBn: f.nameBn,
    description: f.description,
    imageUrl: f.imageUrl,
    price: toPoisha(f.price),
    discountPrice: f.discountPrice ? toPoisha(f.discountPrice) : null,
    isAvailable: f.isAvailable,
    sectionId: f.sectionId,
    prepTimeMins: f.prepTimeMins,
    variants: f.variants.map((v) => ({ id: v.id, name: v.name, priceDelta: toPoisha(v.priceDelta), isDefault: v.isDefault })),
    addons: f.addons.map((a) => ({ id: a.id, name: a.name, price: toPoisha(a.price) })),
  }));

  return (
    <Shell>
      <div className="relative h-56 w-full overflow-hidden bg-black/5 sm:h-72">
        <SafeImg src={r.coverUrl} alt={r.name} className="h-full w-full" />
        <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
      </div>
      <div className="container-x -mt-16 relative">
        <div className="card flex flex-col gap-5 p-5 sm:flex-row sm:items-end">
          <SafeImg src={r.logoUrl} alt={`${r.name} logo`} className="h-20 w-20 shrink-0 rounded-2xl ring-4 ring-white" />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-display text-3xl font-extrabold tracking-tight">{r.name}</h1>
              {r.isDemo && <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-bold text-amber-800">DEMO DATA</span>}
              <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${open ? "bg-brand-100 text-brand-800" : "bg-red-100 text-red-700"}`}>
                {r.isPaused ? "Not taking orders" : open ? "Open now" : "Closed"}
              </span>
            </div>
            <p className="mt-1 text-sm text-black/60">{r.cuisines.join(" · ")} · {r.area}</p>
            {r.description && <p className="mt-2 max-w-2xl text-sm text-black/70">{r.description}</p>}
            <div className="mt-3 flex flex-wrap gap-2 text-xs">
              <span className="chip">{r.ratingCount ? `★ ${r.ratingAvg.toFixed(1)} (${r.ratingCount} reviews)` : "★ New"}</span>
              <span className="chip">⏱ {r.prepTimeMins + 15}–{r.prepTimeMins + 30} min</span>
              <span className="chip">🛵 {card.deliveryFeeFrom !== null ? `Delivery ${bdtServer(card.deliveryFeeFrom)}` : "Set location for delivery fee"}</span>
              <span className="chip">Min. order {bdtServer(toPoisha(r.minOrder))}</span>
              {card.distanceKm !== null && <span className="chip">{card.distanceKm.toFixed(1)} km</span>}
            </div>
          </div>
          {claims && <FavouriteButton restaurantId={r.id} initial={!!fav} />}
        </div>

        {r.coupons.length > 0 && (
          <div className="no-scrollbar mt-4 flex gap-3 overflow-x-auto">
            {r.coupons.map((c) => (
              <div key={c.code} className="shrink-0 rounded-xl border border-dashed border-saffron-400 bg-saffron-50 px-4 py-2 text-sm">
                <b>{c.type === "PERCENT" ? `${Number(c.value)}% off` : c.type === "FIXED" ? `৳${Number(c.value)} off` : "Free delivery"}</b>
                {Number(c.minOrder) > 0 && <> on ৳{Number(c.minOrder)}+</>} · code <span className="font-mono font-bold">{c.code}</span>
              </div>
            ))}
          </div>
        )}

        <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_300px]">
          <Menu
            restaurant={{ id: r.id, name: r.name, slug: r.slug }}
            sections={r.sections.map((s) => ({ id: s.id, name: s.name }))}
            items={items}
            canOrder={open}
          />
          <aside className="space-y-4 lg:sticky lg:top-24 lg:h-fit">
            <div className="card p-4 text-sm">
              <h2 className="font-semibold">Opening hours</h2>
              <ul className="mt-2 space-y-1 text-black/65">
                {DAY_NAMES.map((d, i) => {
                  const h = r.openingHours.find((x) => x.dayOfWeek === i);
                  return (
                    <li key={d} className="flex justify-between">
                      <span>{d}</span>
                      <span>{h ? `${h.opens}–${h.closes}` : "Closed"}</span>
                    </li>
                  );
                })}
              </ul>
              <p className="mt-3 text-black/55">{r.address}</p>
            </div>
            {r.reviews.length > 0 && (
              <div className="card p-4 text-sm">
                <h2 className="font-semibold">Recent reviews</h2>
                <ul className="mt-2 space-y-3">
                  {r.reviews.map((rv) => (
                    <li key={rv.id}>
                      <p className="text-saffron-500">{"★".repeat(rv.foodRating)}<span className="text-black/15">{"★".repeat(5 - rv.foodRating)}</span></p>
                      {rv.comment && <p className="text-black/70">{rv.comment}</p>}
                      <p className="text-xs text-black/40">{rv.user.name?.split(" ")[0] ?? "Customer"}</p>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </aside>
        </div>
      </div>
    </Shell>
  );
}
