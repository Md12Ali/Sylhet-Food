import { Poisha, percentOf } from "./money";

export interface RiderPayRule {
  /** fixed per delivery */
  base: Poisha;
  /** per km beyond the first km */
  perKm: Poisha;
}

export interface SettlementInput {
  subtotal: Poisha; // food subtotal (gross food sales — NOT platform revenue)
  deliveryFee: Poisha; // charged to customer before discounts
  serviceCharge: Poisha;
  itemDiscount: Poisha; // coupon discount on food
  deliveryDiscount: Poisha; // free-delivery coupon value
  discountFundedBy: "PLATFORM" | "RESTAURANT" | null;
  commissionRate: number; // e.g. 15
  deliveryMode: "PLATFORM" | "RESTAURANT";
  distanceKm: number;
  riderPay: RiderPayRule;
  gatewayFee: Poisha; // e.g. bKash MDR charged on online payments
}

export interface SettlementBreakdown {
  commission: Poisha;
  restaurantShare: Poisha;
  riderEarning: Poisha;
  platformDeliveryRevenue: Poisha;
  platformDiscountCost: Poisha;
  gatewayFee: Poisha;
  /** Platform net = commission + delivery margin + service charge − discount cost − gateway fee */
  platformNet: Poisha;
}

/**
 * Split one completed order between restaurant, rider and platform.
 * Commission is calculated on the food subtotal before discounts, per contract;
 * restaurant-funded coupons reduce the restaurant share, platform-funded coupons are a platform cost.
 */
export function splitOrder(i: SettlementInput): SettlementBreakdown {
  const commission = percentOf(i.subtotal, i.commissionRate);
  const restaurantFunded = i.discountFundedBy === "RESTAURANT" ? i.itemDiscount : 0;
  const platformDiscountCost =
    (i.discountFundedBy === "RESTAURANT" ? 0 : i.itemDiscount) + i.deliveryDiscount;

  let riderEarning = 0;
  let platformDeliveryRevenue = 0;
  let restaurantDeliveryIncome = 0;
  if (i.deliveryMode === "PLATFORM") {
    riderEarning = i.riderPay.base + Math.max(0, Math.ceil(i.distanceKm - 1)) * i.riderPay.perKm;
    platformDeliveryRevenue = i.deliveryFee - riderEarning;
  } else {
    // Restaurant runs its own delivery and keeps the delivery fee.
    restaurantDeliveryIncome = i.deliveryFee;
  }

  const restaurantShare = i.subtotal - commission - restaurantFunded + restaurantDeliveryIncome;
  const platformNet = commission + platformDeliveryRevenue + i.serviceCharge - platformDiscountCost - i.gatewayFee;

  return {
    commission,
    restaurantShare,
    riderEarning,
    platformDeliveryRevenue,
    platformDiscountCost,
    gatewayFee: i.gatewayFee,
    platformNet,
  };
}
