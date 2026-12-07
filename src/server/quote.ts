import "server-only";
import { z } from "zod";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { toPoisha } from "@/lib/core/money";
import { buildQuote, unitPrice, PricedLineInput, Quote } from "@/lib/core/pricing";
import { deliveryFee, ZoneRule } from "@/lib/core/delivery";
import { evaluateCoupon } from "@/lib/core/coupons";
import { isOpenNow } from "@/lib/core/hours";
import { getSettings } from "@/lib/settings";

type Tx = Prisma.TransactionClient | typeof db;

export const cartLineSchema = z.object({
  foodItemId: z.string().min(1),
  variantId: z.string().min(1).nullish(),
  addonIds: z.array(z.string().min(1)).max(20).default([]),
  quantity: z.number().int().min(1).max(50),
  instructions: z.string().trim().max(200).nullish(),
});

export const quoteRequestSchema = z.object({
  restaurantId: z.string().min(1),
  lines: z.array(cartLineSchema).min(1).max(40),
  lat: z.number().min(-90).max(90).nullish(),
  lng: z.number().min(-180).max(180).nullish(),
  couponCode: z.string().trim().toUpperCase().max(40).nullish(),
});

export type QuoteRequest = z.infer<typeof quoteRequestSchema>;

export interface PricedLine {
  foodItemId: string;
  name: string;
  variantName: string | null;
  addons: { name: string; price: number }[];
  quantity: number;
  unitPrice: number;
  lineTotal: number;
  instructions: string | null;
}

export interface CartQuote {
  restaurant: { id: string; name: string; slug: string; minOrder: number; deliveryMode: "PLATFORM" | "RESTAURANT"; commissionRate: number; prepTimeMins: number };
  lines: PricedLine[];
  quote: Quote;
  distanceKm: number | null;
  /** blocking problems — checkout must not proceed */
  errors: string[];
  /** non-blocking notices (e.g. coupon rejected) */
  notices: string[];
  coupon: { id: string; code: string; savings: number; fundedBy: "PLATFORM" | "RESTAURANT"; freeDelivery: boolean; itemDiscount: number } | null;
}

export function zoneToRule(z: {
  id: string; name: string; centerLat: number; centerLng: number; radiusKm: number;
  baseFee: Prisma.Decimal; baseKm: number; perKmFee: Prisma.Decimal; minFee: Prisma.Decimal; maxKm: number; isActive: boolean;
}): ZoneRule {
  return {
    id: z.id, name: z.name, centerLat: z.centerLat, centerLng: z.centerLng, radiusKm: z.radiusKm,
    baseFee: toPoisha(z.baseFee), baseKm: z.baseKm, perKmFee: toPoisha(z.perKmFee), minFee: toPoisha(z.minFee),
    maxKm: z.maxKm, isActive: z.isActive,
  };
}

/** Authoritative server-side pricing. The client's displayed prices are never trusted. */
export async function priceCart(req: QuoteRequest, userId: string | null, tx: Tx = db): Promise<CartQuote> {
  const errors: string[] = [];
  const notices: string[] = [];

  const restaurant = await tx.restaurant.findUnique({
    where: { id: req.restaurantId },
    include: { openingHours: true },
  });
  if (!restaurant || restaurant.status !== "APPROVED") throw new Error("RESTAURANT_UNAVAILABLE");
  if (restaurant.isPaused) errors.push(`${restaurant.name} is not taking orders right now.`);
  else if (!isOpenNow(restaurant.openingHours, new Date())) errors.push(`${restaurant.name} is closed right now.`);

  const ids = [...new Set(req.lines.map((l) => l.foodItemId))];
  const items = await tx.foodItem.findMany({
    where: { id: { in: ids }, restaurantId: restaurant.id },
    include: { variants: true, addons: { where: { isActive: true } } },
  });
  const byId = new Map(items.map((i) => [i.id, i]));

  const priced: PricedLine[] = [];
  const inputs: PricedLineInput[] = [];
  for (const line of req.lines) {
    const item = byId.get(line.foodItemId);
    if (!item) {
      errors.push("An item in your cart is no longer on the menu. Please remove it.");
      continue;
    }
    if (!item.isAvailable) {
      errors.push(`${item.name} is currently unavailable.`);
      continue;
    }
    let variant = item.variants.find((v) => v.id === line.variantId) ?? null;
    if (line.variantId && !variant) {
      errors.push(`The selected option for ${item.name} is no longer available.`);
      continue;
    }
    if (!variant && item.variants.length > 0) variant = item.variants.find((v) => v.isDefault) ?? item.variants[0];
    const addons = [...new Set(line.addonIds)].map((id) => item.addons.find((a) => a.id === id));
    if (addons.some((a) => !a)) {
      errors.push(`An extra for ${item.name} is no longer available.`);
      continue;
    }
    const input: PricedLineInput = {
      basePrice: toPoisha(item.price),
      discountPrice: item.discountPrice ? toPoisha(item.discountPrice) : null,
      variantDelta: variant ? toPoisha(variant.priceDelta) : 0,
      addonPrices: addons.map((a) => toPoisha(a!.price)),
      quantity: line.quantity,
    };
    inputs.push(input);
    const u = unitPrice(input);
    priced.push({
      foodItemId: item.id,
      name: item.name,
      variantName: variant?.name ?? null,
      addons: addons.map((a) => ({ name: a!.name, price: toPoisha(a!.price) })),
      quantity: line.quantity,
      unitPrice: u,
      lineTotal: u * line.quantity,
      instructions: line.instructions ?? null,
    });
  }

  const subtotal = priced.reduce((s, l) => s + l.lineTotal, 0);
  const minOrder = toPoisha(restaurant.minOrder);
  if (subtotal > 0 && subtotal < minOrder) errors.push(`Minimum order for ${restaurant.name} is ৳${minOrder / 100}.`);

  // Delivery fee from configurable zones
  let fee = 0;
  let distanceKm: number | null = null;
  if (req.lat != null && req.lng != null) {
    const zones = (await tx.deliveryZone.findMany({ where: { isActive: true } })).map(zoneToRule);
    const r = deliveryFee(zones, { lat: restaurant.lat, lng: restaurant.lng }, { lat: req.lat, lng: req.lng });
    if (r.ok) {
      fee = r.fee;
      distanceKm = r.distanceKm;
    } else errors.push(r.reason);
  }

  // Coupon (validated server-side only)
  let coupon: CartQuote["coupon"] = null;
  let itemDiscount = 0;
  let freeDelivery = false;
  if (req.couponCode) {
    const c = await tx.coupon.findUnique({ where: { code: req.couponCode } });
    if (!c) notices.push("That coupon code doesn't exist.");
    else if (!userId) notices.push("Log in to use coupons.");
    else {
      const [userRedemptions, userPriorOrders] = await Promise.all([
        tx.couponRedemption.count({ where: { couponId: c.id, userId } }),
        tx.order.count({ where: { customerId: userId, status: { notIn: ["CANCELLED", "PAYMENT_FAILED", "REJECTED"] } } }),
      ]);
      const res = evaluateCoupon(
        {
          type: c.type,
          value: c.type === "PERCENT" ? Number(c.value) : toPoisha(c.value),
          maxDiscount: c.maxDiscount ? toPoisha(c.maxDiscount) : null,
          minOrder: toPoisha(c.minOrder),
          startsAt: c.startsAt,
          endsAt: c.endsAt,
          usageLimit: c.usageLimit,
          usedCount: c.usedCount,
          perUserLimit: c.perUserLimit,
          restaurantId: c.restaurantId,
          customerId: c.customerId,
          firstOrderOnly: c.firstOrderOnly,
          isActive: c.isActive,
        },
        { now: new Date(), subtotal, deliveryFee: fee, restaurantId: restaurant.id, userId, userRedemptions, userPriorOrders },
      );
      if (res.ok) {
        itemDiscount = res.itemDiscount;
        freeDelivery = res.freeDelivery;
        coupon = { id: c.id, code: c.code, savings: res.savings, fundedBy: c.fundedBy, freeDelivery, itemDiscount };
      } else notices.push(res.reason);
    }
  }

  const s = await getSettings();
  const quote = buildQuote({
    lines: inputs,
    deliveryFee: fee,
    serviceCharge: { rate: s.serviceChargeRate, cap: Math.round(s.serviceChargeCapBdt * 100) },
    itemDiscount,
    freeDelivery,
  });

  return {
    restaurant: {
      id: restaurant.id,
      name: restaurant.name,
      slug: restaurant.slug,
      minOrder,
      deliveryMode: restaurant.deliveryMode,
      commissionRate: Number(restaurant.commissionRate),
      prepTimeMins: restaurant.prepTimeMins,
    },
    lines: priced,
    quote,
    distanceKm,
    errors,
    notices,
    coupon,
  };
}
