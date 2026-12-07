import { Poisha, percentOf, sum } from "./money";

export interface PricedLineInput {
  /** Regular item price */
  basePrice: Poisha;
  /** Discounted item price, if the restaurant set one (must be lower than basePrice to apply) */
  discountPrice?: Poisha | null;
  variantDelta: Poisha;
  addonPrices: Poisha[];
  quantity: number;
}

export function effectiveBase(line: Pick<PricedLineInput, "basePrice" | "discountPrice">): Poisha {
  const d = line.discountPrice;
  return d !== null && d !== undefined && d >= 0 && d < line.basePrice ? d : line.basePrice;
}

/** Price of one unit including variant and add-ons. */
export function unitPrice(line: PricedLineInput): Poisha {
  return Math.max(0, effectiveBase(line) + line.variantDelta + sum(line.addonPrices));
}

export function lineTotal(line: PricedLineInput): Poisha {
  if (!Number.isInteger(line.quantity) || line.quantity < 1 || line.quantity > 50) {
    throw new Error("Quantity must be a whole number between 1 and 50");
  }
  return unitPrice(line) * line.quantity;
}

export interface ServiceChargeRule {
  /** percent of subtotal, e.g. 0 to disable */
  rate: number;
  /** cap in poisha (0 = no cap) */
  cap: Poisha;
}

export interface QuoteInput {
  lines: PricedLineInput[];
  deliveryFee: Poisha;
  serviceCharge: ServiceChargeRule;
  /** discount on food subtotal (from coupon engine) */
  itemDiscount: Poisha;
  /** waive delivery fee (free-delivery coupon) */
  freeDelivery: boolean;
}

export interface Quote {
  subtotal: Poisha;
  deliveryFee: Poisha;
  serviceCharge: Poisha;
  discount: Poisha;
  total: Poisha;
}

export function buildQuote(input: QuoteInput): Quote {
  const subtotal = sum(input.lines.map(lineTotal));
  let serviceCharge = percentOf(subtotal, input.serviceCharge.rate);
  if (input.serviceCharge.cap > 0) serviceCharge = Math.min(serviceCharge, input.serviceCharge.cap);
  const itemDiscount = Math.min(Math.max(0, input.itemDiscount), subtotal);
  const deliveryDiscount = input.freeDelivery ? input.deliveryFee : 0;
  const discount = itemDiscount + deliveryDiscount;
  const total = subtotal + input.deliveryFee + serviceCharge - discount;
  return { subtotal, deliveryFee: input.deliveryFee, serviceCharge, discount, total: Math.max(0, total) };
}
