import Link from "next/link";
import { Shell } from "@/components/Shell";
import { RestaurantCard } from "@/components/RestaurantCard";
import { SafeImg } from "@/components/SafeImg";
import { Empty } from "@/components/home/Section";
import { bdtServer } from "@/components/format";
import { listRestaurants, searchDishes, ListFilters } from "@/server/catalog";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";
export const metadata = { title: "Restaurants" };

type SP = Record<string, string | undefined>;

export default async function RestaurantsPage({ searchParams }: { searchParams: SP }) {
  const f: ListFilters = {
    q: searchParams.q?.slice(0, 60),
    category: searchParams.category,
    sort: (["popular", "rating", "time", "price", "distance"].includes(searchParams.sort ?? "") ? searchParams.sort : "popular") as ListFilters["sort"],
    maxFee: searchParams.maxFee ? Number(searchParams.maxFee) : undefined,
    minRating: searchParams.minRating ? Number(searchParams.minRating) : undefined,
    maxTime: searchParams.maxTime ? Number(searchParams.maxTime) : undefined,
    price: (["budget", "mid", "premium"].includes(searchParams.price ?? "") ? searchParams.price : undefined) as ListFilters["price"],
    openOnly: searchParams.open === "1",
  };
  const [restaurants, dishes, categories] = await Promise.all([
    listRestaurants(f),
    f.q ? searchDishes(f.q) : Promise.resolve([]),
    db.foodCategory.findMany({ orderBy: { sortOrder: "asc" } }),
  ]);
  const current = categories.find((c) => c.slug === f.category);
  const qs = (patch: SP) => {
    const p = new URLSearchParams(Object.entries({ ...searchParams, ...patch }).filter(([, v]) => v) as [string, string][]);
    return `/restaurants?${p.toString()}`;
  };

  return (
    <Shell>
      <div className="container-x py-8">
        <h1 className="section-title">
          {f.q ? <>Results for “{f.q}”</> : current ? <>{current.emoji} {current.name}</> : "All restaurants"}
        </h1>
        <p className="mt-1 text-sm text-black/55">{restaurants.length} restaurant{restaurants.length === 1 ? "" : "s"}</p>

        <div className="no-scrollbar -mx-4 mt-5 flex gap-2 overflow-x-auto px-4">
          <Link href={qs({ category: undefined })} className={`chip shrink-0 ${!f.category ? "!bg-brand-600 !text-white" : ""}`}>All</Link>
          {categories.map((c) => (
            <Link key={c.id} href={qs({ category: c.slug })} className={`chip shrink-0 ${f.category === c.slug ? "!bg-brand-600 !text-white" : ""}`}>
              {c.emoji} {c.name}
            </Link>
          ))}
        </div>

        <div className="mt-6 grid gap-8 lg:grid-cols-[250px_1fr]">
          {/* Filters work without JavaScript (plain GET form) */}
          <form className="card h-fit space-y-4 p-4 lg:sticky lg:top-24" action="/restaurants">
            {f.q && <input type="hidden" name="q" value={f.q} />}
            {f.category && <input type="hidden" name="category" value={f.category} />}
            <div>
              <label className="label" htmlFor="sort">Sort by</label>
              <select id="sort" name="sort" defaultValue={f.sort} className="input">
                <option value="popular">Popularity</option>
                <option value="rating">Rating</option>
                <option value="time">Delivery time</option>
                <option value="price">Price (low to high)</option>
                <option value="distance">Distance</option>
              </select>
            </div>
            <div>
              <label className="label" htmlFor="price">Price</label>
              <select id="price" name="price" defaultValue={f.price ?? ""} className="input">
                <option value="">Any</option>
                <option value="budget">৳ Budget (under ৳200)</option>
                <option value="mid">৳৳ Mid (৳200–500)</option>
                <option value="premium">৳৳৳ Premium (over ৳500)</option>
              </select>
            </div>
            <div>
              <label className="label" htmlFor="minRating">Rating</label>
              <select id="minRating" name="minRating" defaultValue={searchParams.minRating ?? ""} className="input">
                <option value="">Any</option>
                <option value="4.5">4.5+</option>
                <option value="4">4.0+</option>
                <option value="3.5">3.5+</option>
              </select>
            </div>
            <div>
              <label className="label" htmlFor="maxFee">Delivery fee</label>
              <select id="maxFee" name="maxFee" defaultValue={searchParams.maxFee ?? ""} className="input">
                <option value="">Any</option>
                <option value="30">Up to ৳30</option>
                <option value="50">Up to ৳50</option>
                <option value="80">Up to ৳80</option>
              </select>
            </div>
            <div>
              <label className="label" htmlFor="maxTime">Delivery time</label>
              <select id="maxTime" name="maxTime" defaultValue={searchParams.maxTime ?? ""} className="input">
                <option value="">Any</option>
                <option value="30">Under 30 min</option>
                <option value="45">Under 45 min</option>
                <option value="60">Under 60 min</option>
              </select>
            </div>
            <label className="flex items-center gap-2 text-sm font-medium">
              <input type="checkbox" name="open" value="1" defaultChecked={f.openOnly} className="h-4 w-4 accent-brand-600" /> Open now only
            </label>
            <div className="flex gap-2">
              <button className="btn-primary flex-1">Apply</button>
              <Link href="/restaurants" className="btn-ghost">Reset</Link>
            </div>
          </form>

          <div>
            {dishes.length > 0 && (
              <div className="mb-8">
                <h2 className="mb-3 font-semibold">Matching dishes</h2>
                <div className="no-scrollbar -mx-4 flex gap-3 overflow-x-auto px-4 pb-2">
                  {dishes.map((d) => (
                    <Link key={d.id} href={`/restaurants/${d.restaurant.slug}#item-${d.id}`} className="card flex w-72 shrink-0 gap-3 p-2.5">
                      <SafeImg src={d.imageUrl} alt={d.name} className="h-16 w-16 shrink-0 rounded-xl" />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold">{d.name}</p>
                        <p className="truncate text-xs text-black/50">{d.restaurant.name}</p>
                        <p className="text-sm font-bold text-brand-700">{bdtServer(d.discountPrice ?? d.price)}</p>
                      </div>
                    </Link>
                  ))}
                </div>
              </div>
            )}
            {restaurants.length ? (
              <div className="grid grid-cols-1 gap-x-5 gap-y-8 sm:grid-cols-2 xl:grid-cols-3">
                {restaurants.map((r) => <RestaurantCard key={r.slug} r={r} />)}
              </div>
            ) : (
              <Empty>No restaurants match these filters. Try removing some.</Empty>
            )}
          </div>
        </div>
      </div>
    </Shell>
  );
}
