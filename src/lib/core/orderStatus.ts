/**
 * Order state machine. Every status change goes through canTransition() and is
 * applied with a conditional UPDATE (WHERE status = from) so concurrent actors
 * cannot both win — e.g. a restaurant cannot accept an order the customer just cancelled.
 */
export const ORDER_STATUSES = [
  "PAYMENT_PENDING",
  "PAYMENT_FAILED",
  "PLACED",
  "ACCEPTED",
  "PREPARING",
  "READY",
  "RIDER_ASSIGNED",
  "RIDER_AT_RESTAURANT",
  "PICKED_UP",
  "OUT_FOR_DELIVERY",
  "DELIVERED",
  "COMPLETED",
  "REJECTED",
  "CANCELLED",
  "DELIVERY_FAILED",
] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number];
export type Actor = "CUSTOMER" | "RESTAURANT" | "RIDER" | "ADMIN" | "SYSTEM";

const T: Partial<Record<OrderStatus, Partial<Record<OrderStatus, Actor[]>>>> = {
  PAYMENT_PENDING: {
    PLACED: ["SYSTEM"],
    PAYMENT_FAILED: ["SYSTEM"],
    CANCELLED: ["CUSTOMER", "ADMIN", "SYSTEM"],
  },
  PLACED: {
    ACCEPTED: ["RESTAURANT", "ADMIN"],
    REJECTED: ["RESTAURANT", "ADMIN"],
    CANCELLED: ["CUSTOMER", "ADMIN", "SYSTEM"],
  },
  ACCEPTED: { PREPARING: ["RESTAURANT", "ADMIN"], CANCELLED: ["ADMIN"] },
  PREPARING: { READY: ["RESTAURANT", "ADMIN"], CANCELLED: ["ADMIN"] },
  READY: {
    RIDER_ASSIGNED: ["SYSTEM", "ADMIN"],
    OUT_FOR_DELIVERY: ["RESTAURANT", "ADMIN"], // restaurant-managed delivery only (checked by service)
    CANCELLED: ["ADMIN"],
  },
  RIDER_ASSIGNED: {
    RIDER_AT_RESTAURANT: ["RIDER", "ADMIN"],
    PICKED_UP: ["RIDER", "ADMIN"],
    READY: ["SYSTEM", "ADMIN"], // rider unassigned → back to pool
    CANCELLED: ["ADMIN"],
  },
  RIDER_AT_RESTAURANT: {
    PICKED_UP: ["RIDER", "ADMIN"],
    READY: ["SYSTEM", "ADMIN"],
    CANCELLED: ["ADMIN"],
  },
  PICKED_UP: { OUT_FOR_DELIVERY: ["RIDER", "ADMIN"], DELIVERY_FAILED: ["RIDER", "ADMIN"] },
  OUT_FOR_DELIVERY: {
    DELIVERED: ["RIDER", "RESTAURANT", "ADMIN"], // requires valid delivery OTP (service-enforced)
    DELIVERY_FAILED: ["RIDER", "RESTAURANT", "ADMIN"],
  },
  DELIVERED: { COMPLETED: ["SYSTEM", "ADMIN"] },
};

export function canTransition(from: OrderStatus, to: OrderStatus, actor: Actor): boolean {
  return T[from]?.[to]?.includes(actor) ?? false;
}

export function allowedNext(from: OrderStatus, actor: Actor): OrderStatus[] {
  const row = T[from] ?? {};
  return (Object.keys(row) as OrderStatus[]).filter((to) => row[to]!.includes(actor));
}

export const TERMINAL: OrderStatus[] = ["COMPLETED", "REJECTED", "CANCELLED", "PAYMENT_FAILED", "DELIVERY_FAILED"];
export const ACTIVE_KITCHEN: OrderStatus[] = ["PLACED", "ACCEPTED", "PREPARING", "READY"];
export const RIDER_ACTIVE: OrderStatus[] = ["RIDER_ASSIGNED", "RIDER_AT_RESTAURANT", "PICKED_UP", "OUT_FOR_DELIVERY"];
/** Statuses in which a rider may be (re)assigned while the kitchen works. */
export const ASSIGNABLE: OrderStatus[] = ["ACCEPTED", "PREPARING", "READY"];

export function isTerminal(s: OrderStatus) {
  return TERMINAL.includes(s);
}

/** Customer-visible timeline (the happy path). */
export const TIMELINE: { status: OrderStatus; label: string; labelBn: string }[] = [
  { status: "PLACED", label: "Order placed", labelBn: "অর্ডার দেওয়া হয়েছে" },
  { status: "ACCEPTED", label: "Restaurant accepted", labelBn: "রেস্টুরেন্ট গ্রহণ করেছে" },
  { status: "PREPARING", label: "Preparing your food", labelBn: "খাবার তৈরি হচ্ছে" },
  { status: "READY", label: "Food ready", labelBn: "খাবার প্রস্তুত" },
  { status: "RIDER_ASSIGNED", label: "Rider assigned", labelBn: "রাইডার নির্ধারিত" },
  { status: "PICKED_UP", label: "Picked up", labelBn: "খাবার সংগ্রহ করা হয়েছে" },
  { status: "OUT_FOR_DELIVERY", label: "On the way", labelBn: "পথে আছে" },
  { status: "DELIVERED", label: "Delivered", labelBn: "পৌঁছে গেছে" },
];

export const STATUS_LABEL: Record<OrderStatus, string> = {
  PAYMENT_PENDING: "Awaiting payment",
  PAYMENT_FAILED: "Payment failed",
  PLACED: "Order placed",
  ACCEPTED: "Accepted",
  PREPARING: "Preparing",
  READY: "Ready for pickup",
  RIDER_ASSIGNED: "Rider assigned",
  RIDER_AT_RESTAURANT: "Rider at restaurant",
  PICKED_UP: "Picked up",
  OUT_FOR_DELIVERY: "Out for delivery",
  DELIVERED: "Delivered",
  COMPLETED: "Completed",
  REJECTED: "Rejected by restaurant",
  CANCELLED: "Cancelled",
  DELIVERY_FAILED: "Delivery failed",
};

/** Index in the happy-path timeline (for progress bars). Rider-at-restaurant maps to rider-assigned. */
export function timelineIndex(s: OrderStatus): number {
  const mapped: OrderStatus = s === "RIDER_AT_RESTAURANT" ? "RIDER_ASSIGNED" : s === "COMPLETED" ? "DELIVERED" : s;
  return TIMELINE.findIndex((t) => t.status === mapped);
}
