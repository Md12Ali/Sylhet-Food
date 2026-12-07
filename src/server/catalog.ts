import "server-only";
import { cookies } from "next/headers";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { toPoisha } from "@/lib/core/money";
import { isOpenNow } from "@/lib/core/hours";
import { deliveryFee, haversineKm, ZoneRule } from "@/lib/core/delivery";
import { zoneToRule } from "./quote";
import type { RestaurantCardData } from "@/components/RestaurantCard";

export function cookieLocation(): { lat: number; lng: number } | null {
  const raw = cookies().get("sf_loc")?.value;
  if (!raw) return null;
  const [lat, lng] = raw.split(",").map(Number);
  return Number.isFinite(lat) && Number.isFinite(lng) ? { lat, lng } : null;
}

export interface ListFilters {
  q?: string;
  category?: string;
  sort?: "popular" | "rating" | "time" | "price" | "distance";
  maxFee?: number; // BDT
  minRating?: number;
  maxTime?: number; // minutes
  price?: "budget" | "mid" | "premium";
  openOnly?: boolean;
  featured?: boolean;
  take?: number;
}

const restaurantInclude = {
  openingHours: true,
  coupons: { where: { isActive: true }, select: { type: true, value: true, endsAt: true, startsAt: true } },
} satisfies Prisma.RestaurantInclude;

type R = Prisma.RestaurantGetPayload<{ include: typeof restaurantInclude }>;

function dealLabel(r: R, now: Date): string | null {
  const c = r.coupons.find((c) => (!c.startsAt || c.startsAt <= now) && (!c.endsAt || c.endsAt >= now));
  if (!c) return null;
  if (c.type === "PERCENT") return `${Number(c.value)}% off`;
  if (c.type === "FIXED") return `৳${Number(c.value)} off`;
  return "Free delivery";
}

export function toCard(r: R, zones: ZoneRule[], loc: { lat: number; lng: number } | null, now = new Date()): RestaurantCardData & { distanceKm: number | null } {
  let fee: number | null = null;
  let distanceKm: number | null = null;
  if (loc) {
    const f = deliveryFee(zones, { lat: r.lat, lng: r.lng }, loc);
    if (f.ok) {
      fee = f.fee;
      distanceKm = f.distanceKm;
    }
  } else if (zones.length) {
    fee = Math.min(...zones.map((z) => z.minFee));
  }
  return {
    slug: r.slug,
    name: r.name,
    cuisines: r.cuisines,
    coverUrl: r.coverUrl,
    ratingAvg: r.ratingAvg,
    ratingCount: r.ratingCount,
    prepTimeMins: r.prepTimeMins,
    minOrder: toPoisha(r.minOrder),
    deliveryFeeFrom: fee,
    isOpen: !r.isPaused && isOpenNow(r.openingHours, now),
    isDemo: r.isDemo,
    isSponsored: r.isSponsored,
    deal: dealLabel(r, now),
    distanceKm: distanceKm ?? (loc ? haversineKm({ lat: r.lat, lng: r.lng }, loc) : null),
  };
}

export async function listRestaurants(f: ListFilters = {}) {
  const q = f.q?.trim();
  const where: Prisma.RestaurantWhereInput = { status: "APPROVED" };
  const and: Prisma.RestaurantWhereInput[] = [];
  if (q) {
    and.push({
      OR: [
        { name: { contains: q, mode: "insensitive" } },
        { nameBn: { contains: q } },
        { area: { contains: q, mode: "insensitive" } },
        { cuisines: { hasSome: [q, q[0].toUpperCase() + q.slice(1).toLowerCase()] } },
        { foodItems: { some: { OR: [{ name: { contains: q, mode: "insensitive" } }, { nameBn: { contains: q } }] } } },
      ],
    });
  }
  if (f.category) and.push({ foodItems: { some: { category: { slug: f.category } } } });
  if (f.minRating) and.push({ ratingAvg: { gte: f.minRating } });
  if (f.maxTime) and.push({ prepTimeMins: { lte: Math.max(0, f.maxTime - 20) } });
  if (f.featured) and.push({ isFeatured: true });
  if (and.length) where.AND = and;

  const [rows, zonesRaw, avgPrices, popularity] = await Promise.all([
    db.restaurant.findMany({ where, include: restaurantInclude, take: 200 }),
    db.deliveryZone.findMany({ where: { isActive: true } }),
    db.foodItem.groupBy({ by: ["restaurantId"], _avg: { price: true } }),
    db.foodItem.groupBy({ by: ["restaurantId"], _sum: { orderCount: true } }),
  ]);
  const zones = zonesRaw.map(zoneToRule);
  const loc = cookieLocation();
  const avg = new Map(avgPrices.map((a) => [a.restaurantId, Number(a._avg.price ?? 0)]));
  const pop = new Map(popularity.map((p) => [p.restaurantId, p._sum.orderCount ?? 0]));

  let cards = rows.map((r) => ({ ...toCard(r, zones, loc), avgPrice: avg.get(r.id) ?? 0, popularity: pop.get(r.id) ?? 0, createdAt: r.createdAt }));
  if (f.openOnly) cards = cards.filter((c) => c.isOpen);
  if (f.maxFee !== undefined) cards = cards.filter((c) => c.deliveryFeeFrom !== null && c.deliveryFeeFrom <= f.maxFee! * 100);
  if (f.price === "budget") cards = cards.filter((c) => c.avgPrice < 200);
  if (f.price === "mid") cards = cards.filter((c) => c.avgPrice >= 200 && c.avgPrice <= 500);
  if (f.price === "premium") cards = cards.filter((c) => c.avgPrice > 500);

  const sorters: Record<string, (a: (typeof cards)[number], b: (typeof cards)[number]) => number> = {
    popular: (a, b) => Number(b.isSponsored) - Number(a.isSponsored) || b.popularity - a.popularity || b.ratingCount - a.ratingCount,
    rating: (a, b) => b.ratingAvg - a.ratingAvg || b.ratingCount - a.ratingCount,
    time: (a, b) => a.prepTimeMins - b.prepTimeMins,
    price: (a, b) => a.avgPrice - b.avgPrice,
    distance: (a, b) => (a.distanceKm ?? 999) - (b.distanceKm ?? 999),
  };
  cards.sort((a, b) => Number(b.isOpen) - Number(a.isOpen) || sorters[f.sort ?? "popular"](a, b));
  return cards.slice(0, f.take ?? 200);
}

export async function searchDishes(q: string, take = 12) {
  if (!q.trim()) return [];
  const items = await db.foodItem.findMany({
    where: {
      isAvailable: true,
      restaurant: { status: "APPROVED" },
      OR: [{ name: { contains: q, mode: "insensitive" } }, { nameBn: { contains: q } }, { description: { contains: q, mode: "insensitive" } }],
    },
    include: { restaurant: { select: { name: true, slug: true, isDemo: true } } },
    orderBy: { orderCount: "desc" },
    take,
  });
  return items.map((i) => ({
    id: i.id,
    name: i.name,
    imageUrl: i.imageUrl,
    price: toPoisha(i.price),
    discountPrice: i.discountPrice ? toPoisha(i.discountPrice) : null,
    restaurant: i.restaurant,
  }));
}
