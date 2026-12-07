import Link from "next/link";
import { Shell } from "@/components/Shell";
import { RestaurantCard } from "@/components/RestaurantCard";
import { SafeImg } from "@/components/SafeImg";
import { HeroSearch } from "@/components/home/HeroSearch";
import { Faq } from "@/components/home/Faq";
import { Section, Empty } from "@/components/home/Section";
import { bdtServer } from "@/components/format";
import { listRestaurants, cookieLocation } from "@/server/catalog";
import { db } from "@/lib/db";
import { toPoisha } from "@/lib/core/money";
import { getLocale } from "@/lib/locale";
import { getDict } from "@/lib/i18n";
import { getSettings } from "@/lib/settings";

export const dynamic = "force-dynamic";

function Row({ children }: { children: React.ReactNode }) {
  return <div className="grid grid-cols-1 gap-x-5 gap-y-8 sm:grid-cols-2 lg:grid-cols-4">{children}</div>;
}

export default async function HomePage() {
  const d = getDict(getLocale());
  const now = new Date();
  const loc = cookieLocation();
  const [all, categories, popularFoods, deals, offers, reviews, settings] = await Promise.all([
    listRestaurants({ take: 200 }),
    db.foodCategory.findMany({ orderBy: { sortOrder: "asc" } }),
    db.foodItem.findMany({
      where: { isAvailable: true, restaurant: { status: "APPROVED" } },
      orderBy: { orderCount: "desc" },
      take: 8,
      include: { restaurant: { select: { name: true, slug: true, isDemo: true } } },
    }),
    db.foodItem.findMany({
      where: { isAvailable: true, discountPrice: { not: null }, restaurant: { status: "APPROVED" } },
      take: 8,
      include: { restaurant: { select: { name: true, slug: true, isDemo: true } } },
    }),
    db.coupon.findMany({
      where: { isActive: true, customerId: null, OR: [{ endsAt: null }, { endsAt: { gte: now } }] },
      include: { restaurant: { select: { name: true, slug: true } } },
      take: 6,
      orderBy: { createdAt: "desc" },
    }),
    db.review.findMany({
      where: { status: "VISIBLE", comment: { not: null }, foodRating: { gte: 4 } },
      orderBy: { createdAt: "desc" },
      take: 6,
      include: { user: { select: { name: true } }, restaurant: { select: { name: true } } },
    }),
    getSettings(),
  ]);

  const popular = all.slice(0, 8);
  const nearby = loc ? [...all].filter((r) => r.distanceKm !== null).sort((a, b) => a.distanceKm! - b.distanceKm!).slice(0, 4) : [];
  const topRated = [...all].filter((r) => r.ratingCount > 0).sort((a, b) => b.ratingAvg - a.ratingAvg).slice(0, 4);
  const newest = [...all].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime()).slice(0, 4);
  const anyDemo = all.some((r) => r.isDemo);
  const dealPct = (p: { price: unknown; discountPrice: unknown }) =>
    Math.round((1 - toPoisha(p.discountPrice as number) / toPoisha(p.price as number)) * 100);

  return (
    <Shell>
      {settings.homepageBanner && <div className="bg-saffron-500 py-2 text-center text-sm font-semibold text-white">{settings.homepageBanner}</div>}
      {anyDemo && (
        <div className="bg-amber-50 py-2 text-center text-xs font-medium text-amber-800">
          Development preview — restaurants marked <b>DEMO DATA</b> are sample listings, not real businesses.
        </div>
      )}

      {/* Hero */}
      <section className="relative overflow-hidden">
        <div className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_top_left,#d1fae0_0%,transparent_55%),radial-gradient(ellipse_at_bottom_right,#ffebc6_0%,transparent_50%)]" />
        <div className="container-x grid items-center gap-10 py-12 lg:grid-cols-[1.1fr_1fr] lg:py-20">
          <div>
            <span className="chip !bg-brand-100 !text-brand-800">🍃 {d.tagline}</span>
            <h1 className="mt-4 font-display text-4xl font-extrabold leading-[1.05] tracking-tight sm:text-5xl lg:text-6xl">{d.heroTitle}</h1>
            <p className="mt-4 max-w-xl text-lg text-black/60">{d.heroSub}</p>
            <div className="mt-8 max-w-2xl">
              <HeroSearch placeholder={d.searchPlaceholder} cta={d.search} />
            </div>
            <div className="mt-6 flex flex-wrap gap-2">
              {categories.slice(0, 6).map((c) => (
                <Link key={c.id} href={`/restaurants?category=${c.slug}`} className="chip hover:bg-brand-100">
                  {c.emoji} {c.name}
                </Link>
              ))}
            </div>
          </div>
          <div className="relative hidden h-[460px] lg:block">
            <div className="absolute right-0 top-0 h-[300px] w-[62%] overflow-hidden rounded-[2rem] shadow-card">
              <SafeImg src="https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?w=900&q=80" alt="Biryani" className="h-full w-full" />
            </div>
            <div className="absolute bottom-0 left-0 h-[260px] w-[52%] overflow-hidden rounded-[2rem] shadow-card">
              <SafeImg src="https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=800&q=80" alt="Burger" className="h-full w-full" />
            </div>
            <div className="absolute bottom-6 right-6 h-[140px] w-[34%] overflow-hidden rounded-[1.5rem] shadow-card">
              <SafeImg src="https://images.unsplash.com/photo-1509042239860-f550ce710b93?w=600&q=80" alt="Coffee" className="h-full w-full" />
            </div>
            <div className="card absolute left-[8%] top-12 flex items-center gap-3 px-4 py-3">
              <span className="text-2xl">🛵</span>
              <div>
                <p className="text-xs text-black/50">Live tracking</p>
                <p className="text-sm font-semibold">From kitchen to your door</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Categories */}
      <Section title={d.categories}>
        <div className="no-scrollbar -mx-4 flex gap-3 overflow-x-auto px-4 pb-2">
          {categories.map((c) => (
            <Link key={c.id} href={`/restaurants?category=${c.slug}`} className="group w-24 shrink-0 text-center">
              <div className="mx-auto grid h-20 w-20 place-items-center overflow-hidden rounded-full bg-white text-3xl shadow-card ring-1 ring-black/5 transition group-hover:-translate-y-0.5 group-hover:ring-brand-400">
                {c.imageUrl ? <SafeImg src={c.imageUrl} alt={c.name} className="h-full w-full" /> : c.emoji}
              </div>
              <p className="mt-2 text-xs font-semibold">{c.name}</p>
            </Link>
          ))}
        </div>
      </Section>

      {/* Special offers */}
      {offers.length > 0 && (
        <Section title={d.specialOffers} href="/offers">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {offers.map((o, i) => (
              <div key={o.id} className={`relative overflow-hidden rounded-2xl p-5 text-white ${["bg-brand-700", "bg-saffron-600", "bg-ink"][i % 3]}`}>
                <p className="text-xs font-semibold uppercase tracking-widest text-white/70">{o.restaurant ? o.restaurant.name : "All restaurants"}</p>
                <p className="mt-1 font-display text-3xl font-extrabold">
                  {o.type === "PERCENT" ? `${Number(o.value)}% OFF` : o.type === "FIXED" ? `৳${Number(o.value)} OFF` : "FREE DELIVERY"}
                </p>
                <p className="mt-1 text-sm text-white/80">
                  {o.description ?? (Number(o.minOrder) > 0 ? `On orders above ৳${Number(o.minOrder)}` : "No minimum")}
                  {o.firstOrderOnly && " · first order"}
                </p>
                <span className="mt-4 inline-block rounded-lg border border-dashed border-white/50 px-3 py-1 font-mono text-sm font-bold">{o.code}</span>
              </div>
            ))}
          </div>
        </Section>
      )}

      <Section title={d.popularRestaurants} href="/restaurants?sort=popular">
        {popular.length ? <Row>{popular.map((r) => <RestaurantCard key={r.slug} r={r} />)}</Row> : <Empty>Restaurants are joining soon. Are you a restaurant owner? <Link className="font-semibold text-brand-700" href="/partner">Partner with us →</Link></Empty>}
      </Section>

      {nearby.length > 0 && (
        <Section title={d.nearbyRestaurants} href="/restaurants?sort=distance">
          <Row>{nearby.map((r) => <RestaurantCard key={r.slug} r={r} />)}</Row>
        </Section>
      )}

      {topRated.length > 0 && (
        <Section title={d.topRated} subtitle="Rated by customers after completed orders" href="/restaurants?sort=rating">
          <Row>{topRated.map((r) => <RestaurantCard key={r.slug} r={r} />)}</Row>
        </Section>
      )}

      {popularFoods.length > 0 && (
        <Section title={d.popularFoods}>
          <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
            {popularFoods.map((f) => (
              <Link key={f.id} href={`/restaurants/${f.restaurant.slug}#item-${f.id}`} className="card group overflow-hidden">
                <SafeImg src={f.imageUrl} alt={f.name} className="aspect-square w-full transition group-hover:scale-105" />
                <div className="p-3">
                  <p className="truncate font-semibold">{f.name}</p>
                  <p className="truncate text-xs text-black/50">{f.restaurant.name}</p>
                  <p className="mt-1 text-sm font-bold text-brand-700">{bdtServer(toPoisha(f.discountPrice ?? f.price))}</p>
                </div>
              </Link>
            ))}
          </div>
        </Section>
      )}

      {newest.length > 0 && (
        <Section title={d.newRestaurants} href="/restaurants">
          <Row>{newest.map((r) => <RestaurantCard key={r.slug} r={r} />)}</Row>
        </Section>
      )}

      {deals.length > 0 && (
        <Section title={d.bestDeals}>
          <div className="no-scrollbar -mx-4 flex gap-4 overflow-x-auto px-4 pb-2">
            {deals.map((f) => (
              <Link key={f.id} href={`/restaurants/${f.restaurant.slug}#item-${f.id}`} className="card w-64 shrink-0 overflow-hidden">
                <div className="relative">
                  <SafeImg src={f.imageUrl} alt={f.name} className="aspect-[4/3] w-full" />
                  <span className="absolute left-2 top-2 rounded-full bg-red-600 px-2 py-0.5 text-xs font-bold text-white">-{dealPct(f)}%</span>
                </div>
                <div className="p-3">
                  <p className="truncate font-semibold">{f.name}</p>
                  <p className="text-xs text-black/50">{f.restaurant.name}</p>
                  <p className="mt-1 text-sm">
                    <b className="text-brand-700">{bdtServer(toPoisha(f.discountPrice!))}</b>{" "}
                    <s className="text-black/40">{bdtServer(toPoisha(f.price))}</s>
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </Section>
      )}

      {/* How it works */}
      <Section id="how" title={d.howItWorks}>
        <div className="grid gap-4 md:grid-cols-4">
          {[
            ["📍", "Set your location", "Choose your area in Sylhet or use GPS."],
            ["🍛", "Pick your food", "Browse menus, customise sizes and extras."],
            ["💳", "Pay your way", "Cash on Delivery or bKash."],
            ["🛵", "Track & enjoy", "Follow your rider live until your food arrives."],
          ].map(([icon, title, body], i) => (
            <div key={title} className="card p-5">
              <div className="flex items-center gap-3">
                <span className="grid h-11 w-11 place-items-center rounded-xl bg-brand-50 text-2xl">{icon}</span>
                <span className="font-display text-3xl font-extrabold text-black/10">0{i + 1}</span>
              </div>
              <h3 className="mt-4 font-semibold">{title}</h3>
              <p className="mt-1 text-sm text-black/55">{body}</p>
            </div>
          ))}
        </div>
      </Section>

      {/* Partner / Rider CTAs */}
      <section className="container-x mt-16 grid gap-5 md:grid-cols-2">
        <div className="relative overflow-hidden rounded-3xl bg-brand-800 p-8 text-white">
          <h3 className="font-display text-3xl font-extrabold">{d.partner}</h3>
          <p className="mt-2 max-w-sm text-white/75">Reach more customers across Sylhet. Manage orders, menus and payouts from one dashboard.</p>
          <Link href="/partner" className="btn-accent mt-6">Get started</Link>
          <span className="absolute -bottom-6 -right-4 text-[120px] opacity-20">🏪</span>
        </div>
        <div className="relative overflow-hidden rounded-3xl bg-saffron-500 p-8 text-white">
          <h3 className="font-display text-3xl font-extrabold">{d.rider}</h3>
          <p className="mt-2 max-w-sm text-white/85">Flexible hours, earnings per delivery and weekly settlements. Bicycle or motorbike.</p>
          <Link href="/rider" className="btn mt-6 bg-white text-saffron-600 hover:bg-white/90">Apply to ride</Link>
          <span className="absolute -bottom-6 -right-4 text-[120px] opacity-25">🛵</span>
        </div>
      </section>

      {/* Reviews — genuine only */}
      <Section title={d.reviews}>
        {reviews.length ? (
          <div className="grid gap-4 md:grid-cols-3">
            {reviews.map((r) => (
              <figure key={r.id} className="card p-5">
                <p className="text-saffron-500">{"★".repeat(r.foodRating)}</p>
                <blockquote className="mt-2 text-sm leading-relaxed text-black/70">“{r.comment}”</blockquote>
                <figcaption className="mt-3 text-xs font-semibold text-black/50">
                  {r.user.name?.split(" ")[0] ?? "Customer"} · {r.restaurant.name}
                </figcaption>
              </figure>
            ))}
          </div>
        ) : (
          <Empty>Reviews from verified customers appear here after their orders are delivered.</Empty>
        )}
      </Section>

      <Section id="faq" title={d.faq}>
        <Faq />
      </Section>
    </Shell>
  );
}
