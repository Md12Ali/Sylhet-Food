import { Poisha, percentOf } from "./money";

export interface CouponRule {
  type: "PERCENT" | "FIXED" | "FREE_DELIVERY";
  /** percent for PERCENT, poisha for FIXED, ignored for FREE_DELIVERY */
  value: number;
  maxDiscount: Poisha | null;
  minOrder: Poisha;
  startsAt: Date | null;
  endsAt: Date | null;
  usageLimit: number | null;
  usedCount: number;
  perUserLimit: number | null;
  restaurantId: string | null;
  customerId: string | null;
  firstOrderOnly: boolean;
  isActive: boolean;
}

export interface CouponContext {
  now: Date;
  subtotal: Poisha;
  deliveryFee: Poisha;
  restaurantId: string;
  userId: string;
  /** how many times this user has already redeemed this coupon */
  userRedemptions: number;
  /** how many non-cancelled orders this user has placed before */
  userPriorOrders: number;
}

export type CouponResult =
  | { ok: true; itemDiscount: Poisha; freeDelivery: boolean; savings: Poisha }
  | { ok: false; reason: string };

/** Server-side coupon eligibility. The frontend never decides discounts. */
export function evaluateCoupon(rule: CouponRule, ctx: CouponContext): CouponResult {
  if (!rule.isActive) return { ok: false, reason: "This coupon is no longer active." };
  if (rule.startsAt && ctx.now < rule.startsAt) return { ok: false, reason: "This coupon is not active yet." };
  if (rule.endsAt && ctx.now > rule.endsAt) return { ok: false, reason: "This coupon has expired." };
  if (rule.usageLimit !== null && rule.usedCount >= rule.usageLimit)
    return { ok: false, reason: "This coupon has reached its usage limit." };
  if (rule.perUserLimit !== null && ctx.userRedemptions >= rule.perUserLimit)
    return { ok: false, reason: "You have already used this coupon." };
  if (rule.restaurantId && rule.restaurantId !== ctx.restaurantId)
    return { ok: false, reason: "This coupon is not valid for this restaurant." };
  if (rule.customerId && rule.customerId !== ctx.userId)
    return { ok: false, reason: "This coupon is not valid for your account." };
  if (rule.firstOrderOnly && ctx.userPriorOrders > 0)
    return { ok: false, reason: "This coupon is only for your first order." };
  if (ctx.subtotal < rule.minOrder)
    return { ok: false, reason: `Minimum order of ৳${(rule.minOrder / 100).toFixed(0)} required.` };

  if (rule.type === "FREE_DELIVERY") {
    if (ctx.deliveryFee <= 0) return { ok: false, reason: "Delivery is already free for this order." };
    return { ok: true, itemDiscount: 0, freeDelivery: true, savings: ctx.deliveryFee };
  }

  let discount = rule.type === "PERCENT" ? percentOf(ctx.subtotal, rule.value) : rule.value;
  if (rule.maxDiscount !== null && rule.maxDiscount > 0) discount = Math.min(discount, rule.maxDiscount);
  discount = Math.min(Math.max(0, discount), ctx.subtotal);
  if (discount <= 0) return { ok: false, reason: "This coupon gives no discount on this order." };
  return { ok: true, itemDiscount: discount, freeDelivery: false, savings: discount };
}
