import { test } from "node:test";
import assert from "node:assert/strict";
import { toPoisha, toDecimalString, formatBDT, percentOf } from "../src/lib/core/money";
import { normalizeBdPhone, displayBdPhone } from "../src/lib/core/phone";
import { buildQuote, unitPrice } from "../src/lib/core/pricing";
import { evaluateCoupon, CouponRule, CouponContext } from "../src/lib/core/coupons";
import { canTransition, allowedNext, timelineIndex } from "../src/lib/core/orderStatus";
import { deliveryFee, findZone, haversineKm, ZoneRule } from "../src/lib/core/delivery";
import { rankRiders, DEFAULT_ASSIGNMENT_RULES } from "../src/lib/core/assignment";
import { splitOrder } from "../src/lib/core/commission";
import { isOpenNow } from "../src/lib/core/hours";

test("money conversions", () => {
  assert.equal(toPoisha("250.50"), 25050);
  assert.equal(toPoisha(0.1 + 0.2), 30);
  assert.equal(toDecimalString(25050), "250.50");
  assert.equal(toDecimalString(-5), "-0.05");
  assert.equal(formatBDT(25000), "৳250");
  assert.equal(percentOf(50000, 15), 7500);
});

test("Bangladesh phone validation", () => {
  assert.equal(normalizeBdPhone("01712345678"), "+8801712345678");
  assert.equal(normalizeBdPhone("+880 1812-345678"), "+8801812345678");
  assert.equal(normalizeBdPhone("8801912345678"), "+8801912345678");
  assert.equal(normalizeBdPhone("01212345678"), null); // invalid operator prefix
  assert.equal(normalizeBdPhone("0171234567"), null); // too short
  assert.equal(displayBdPhone("+8801712345678", true), "017****5678");
});

test("item price with variant and add-ons (Chicken Burger example)", () => {
  // ৳250 burger, Large +৳60, Extra Cheese ৳30, Remove Onion ৳0
  const p = unitPrice({ basePrice: 25000, discountPrice: null, variantDelta: 6000, addonPrices: [3000, 0], quantity: 1 });
  assert.equal(p, 34000);
  // discount price only applies when lower than base
  assert.equal(unitPrice({ basePrice: 25000, discountPrice: 22000, variantDelta: 0, addonPrices: [], quantity: 1 }), 22000);
  assert.equal(unitPrice({ basePrice: 25000, discountPrice: 26000, variantDelta: 0, addonPrices: [], quantity: 1 }), 25000);
});

test("quote totals and discount caps", () => {
  const q = buildQuote({
    lines: [
      { basePrice: 25000, variantDelta: 0, addonPrices: [], quantity: 2 },
      { basePrice: 12000, variantDelta: 0, addonPrices: [], quantity: 1 },
    ],
    deliveryFee: 4000,
    serviceCharge: { rate: 2, cap: 1000 },
    itemDiscount: 5000,
    freeDelivery: false,
  });
  assert.deepEqual(q, { subtotal: 62000, deliveryFee: 4000, serviceCharge: 1000, discount: 5000, total: 62000 });
  const free = buildQuote({
    lines: [{ basePrice: 10000, variantDelta: 0, addonPrices: [], quantity: 1 }],
    deliveryFee: 3000,
    serviceCharge: { rate: 0, cap: 0 },
    itemDiscount: 99999,
    freeDelivery: true,
  });
  assert.equal(free.discount, 13000); // item discount capped at subtotal + delivery waived
  assert.equal(free.total, 0);
  assert.throws(() =>
    buildQuote({
      lines: [{ basePrice: 1, variantDelta: 0, addonPrices: [], quantity: 0 }],
      deliveryFee: 0,
      serviceCharge: { rate: 0, cap: 0 },
      itemDiscount: 0,
      freeDelivery: false,
    }),
  );
});

const baseRule: CouponRule = {
  type: "PERCENT",
  value: 20,
  maxDiscount: 10000,
  minOrder: 30000,
  startsAt: null,
  endsAt: null,
  usageLimit: 100,
  usedCount: 0,
  perUserLimit: 1,
  restaurantId: null,
  customerId: null,
  firstOrderOnly: false,
  isActive: true,
};
const ctx: CouponContext = {
  now: new Date("2026-12-07T10:00:00Z"),
  subtotal: 80000,
  deliveryFee: 4000,
  restaurantId: "r1",
  userId: "u1",
  userRedemptions: 0,
  userPriorOrders: 3,
};

test("coupon engine", () => {
  const r = evaluateCoupon(baseRule, ctx);
  assert.ok(r.ok && r.itemDiscount === 10000); // 20% of 800 = 160, capped at 100
  assert.equal(evaluateCoupon(baseRule, { ...ctx, subtotal: 20000 }).ok, false);
  assert.equal(evaluateCoupon(baseRule, { ...ctx, userRedemptions: 1 }).ok, false);
  assert.equal(evaluateCoupon({ ...baseRule, firstOrderOnly: true }, ctx).ok, false);
  assert.equal(evaluateCoupon({ ...baseRule, restaurantId: "r2" }, ctx).ok, false);
  assert.equal(evaluateCoupon({ ...baseRule, endsAt: new Date("2026-01-01") }, ctx).ok, false);
  assert.equal(evaluateCoupon({ ...baseRule, usedCount: 100 }, ctx).ok, false);
  const fd = evaluateCoupon({ ...baseRule, type: "FREE_DELIVERY" }, ctx);
  assert.ok(fd.ok && fd.freeDelivery && fd.savings === 4000);
  const fixed = evaluateCoupon({ ...baseRule, type: "FIXED", value: 5000, maxDiscount: null }, ctx);
  assert.ok(fixed.ok && fixed.itemDiscount === 5000);
});

test("order state machine", () => {
  assert.ok(canTransition("PLACED", "ACCEPTED", "RESTAURANT"));
  assert.ok(!canTransition("CANCELLED", "ACCEPTED", "RESTAURANT")); // cannot accept cancelled order
  assert.ok(!canTransition("PLACED", "DELIVERED", "RIDER"));
  assert.ok(canTransition("PLACED", "CANCELLED", "CUSTOMER"));
  assert.ok(!canTransition("PREPARING", "CANCELLED", "CUSTOMER")); // customer can't cancel once cooking
  assert.ok(!canTransition("PAYMENT_PENDING", "PLACED", "CUSTOMER")); // only server-verified payment
  assert.deepEqual(allowedNext("PLACED", "RESTAURANT").sort(), ["ACCEPTED", "REJECTED"]);
  assert.equal(timelineIndex("RIDER_AT_RESTAURANT"), timelineIndex("RIDER_ASSIGNED"));
});

const zone: ZoneRule = {
  id: "z1",
  name: "Sylhet City",
  centerLat: 24.8949,
  centerLng: 91.8687,
  radiusKm: 8,
  baseFee: 3000,
  baseKm: 2,
  perKmFee: 1000,
  minFee: 3000,
  maxKm: 10,
  isActive: true,
};

test("delivery zones and fees", () => {
  const zindabazar = { lat: 24.8965, lng: 91.8706 };
  const ambarkhana = { lat: 24.9045, lng: 91.8611 };
  const dhaka = { lat: 23.8103, lng: 90.4125 };
  assert.ok(haversineKm(zindabazar, ambarkhana) > 1 && haversineKm(zindabazar, ambarkhana) < 2);
  assert.equal(findZone([zone], dhaka), null);
  const f = deliveryFee([zone], zindabazar, ambarkhana);
  assert.ok(f.ok);
  if (f.ok) assert.equal(f.fee, 3000);
  assert.equal(deliveryFee([zone], zindabazar, dhaka).ok, false);
  assert.equal(deliveryFee([{ ...zone, isActive: false }], zindabazar, ambarkhana).ok, false);
});

test("rider ranking skips offline, stale, full and excluded riders", () => {
  const now = new Date("2026-12-07T10:00:00Z");
  const fresh = new Date("2026-12-07T09:59:30Z");
  const restaurant = { lat: 24.8965, lng: 91.8706 };
  const riders = [
    { id: "near", isOnline: true, approved: true, lat: 24.897, lng: 91.871, lastSeenAt: fresh, activeLoad: 0, capacity: 1 },
    { id: "far", isOnline: true, approved: true, lat: 24.95, lng: 91.95, lastSeenAt: fresh, activeLoad: 0, capacity: 1 },
    { id: "busy", isOnline: true, approved: true, lat: 24.8966, lng: 91.8707, lastSeenAt: fresh, activeLoad: 1, capacity: 1 },
    { id: "stale", isOnline: true, approved: true, lat: 24.8966, lng: 91.8707, lastSeenAt: new Date("2026-12-07T09:00:00Z"), activeLoad: 0, capacity: 1 },
    { id: "offline", isOnline: false, approved: true, lat: 24.8966, lng: 91.8707, lastSeenAt: fresh, activeLoad: 0, capacity: 1 },
    { id: "mid", isOnline: true, approved: true, lat: 24.905, lng: 91.87, lastSeenAt: fresh, activeLoad: 0, capacity: 2 },
  ];
  const ranked = rankRiders(riders, restaurant, now);
  assert.deepEqual(ranked.map((r) => r.id), ["near", "mid"]);
  const excl = rankRiders(riders, restaurant, now, { ...DEFAULT_ASSIGNMENT_RULES, excludeRiderIds: ["near"] });
  assert.deepEqual(excl.map((r) => r.id), ["mid"]);
});

test("commission split — ৳500 subtotal at 15%", () => {
  const s = splitOrder({
    subtotal: 50000,
    deliveryFee: 4000,
    serviceCharge: 0,
    itemDiscount: 0,
    deliveryDiscount: 0,
    discountFundedBy: null,
    commissionRate: 15,
    deliveryMode: "PLATFORM",
    distanceKm: 3.2,
    riderPay: { base: 2500, perKm: 500 },
    gatewayFee: 0,
  });
  assert.equal(s.commission, 7500);
  assert.equal(s.restaurantShare, 42500);
  assert.equal(s.riderEarning, 2500 + 3 * 500);
  assert.equal(s.platformDeliveryRevenue, 4000 - 4000);
  assert.equal(s.platformNet, 7500);
  const rf = splitOrder({
    subtotal: 50000,
    deliveryFee: 4000,
    serviceCharge: 0,
    itemDiscount: 5000,
    deliveryDiscount: 0,
    discountFundedBy: "RESTAURANT",
    commissionRate: 15,
    deliveryMode: "RESTAURANT",
    distanceKm: 3,
    riderPay: { base: 2500, perKm: 500 },
    gatewayFee: 0,
  });
  assert.equal(rf.restaurantShare, 50000 - 7500 - 5000 + 4000);
  assert.equal(rf.riderEarning, 0);
});

test("opening hours in Asia/Dhaka incl. past midnight", () => {
  // 2026-12-07 is a Monday. 10:00 UTC = 16:00 Dhaka.
  const mon4pm = new Date("2026-12-07T10:00:00Z");
  assert.ok(isOpenNow([{ dayOfWeek: 1, opens: "11:00", closes: "23:00" }], mon4pm));
  assert.ok(!isOpenNow([{ dayOfWeek: 1, opens: "17:00", closes: "23:00" }], mon4pm));
  // Monday 18:30 UTC = Tuesday 00:30 Dhaka; Monday hours 18:00–02:00 still open
  const tue0030 = new Date("2026-12-07T18:30:00Z");
  assert.ok(isOpenNow([{ dayOfWeek: 1, opens: "18:00", closes: "02:00" }], tue0030));
  assert.ok(!isOpenNow([], mon4pm));
});
