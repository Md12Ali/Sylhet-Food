import "server-only";
import crypto from "node:crypto";
import { z } from "zod";
import { Prisma, Order } from "@prisma/client";
import { db } from "@/lib/db";
import { badRequest, conflict, forbidden, notFound, ApiError } from "@/lib/api";
import { canTransition, OrderStatus, Actor, ASSIGNABLE, STATUS_LABEL } from "@/lib/core/orderStatus";
import { toDecimalString, toPoisha, formatBDT } from "@/lib/core/money";
import { normalizeBdPhone } from "@/lib/core/phone";
import { rankRiders, DEFAULT_ASSIGNMENT_RULES } from "@/lib/core/assignment";
import { splitOrder } from "@/lib/core/commission";
import { priceCart, quoteRequestSchema } from "./quote";
import { getSettings } from "@/lib/settings";
import { notifySafe } from "@/lib/notify";
import { env } from "@/lib/env";
import * as bkash from "@/lib/bkash";

type Tx = Prisma.TransactionClient;

export const createOrderSchema = quoteRequestSchema.extend({
  idempotencyKey: z.string().uuid(),
  customerName: z.string().trim().min(2).max(80),
  customerPhone: z.string().trim(),
  addressLine: z.string().trim().min(5).max(200),
  addressArea: z.string().trim().min(2).max(80),
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  deliveryInstructions: z.string().trim().max(300).nullish(),
  notes: z.string().trim().max(300).nullish(),
  paymentMethod: z.enum(["COD", "BKASH"]),
});

function orderCode() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let s = "";
  for (let i = 0; i < 6; i++) s += alphabet[crypto.randomInt(0, alphabet.length)];
  return `SF-${s}`;
}

function deliveryOtp() {
  return String(crypto.randomInt(0, 10_000)).padStart(4, "0");
}

async function writeHistory(tx: Tx, orderId: string, from: OrderStatus | null, to: OrderStatus, actor: Actor, actorId: string | null, note?: string) {
  await tx.orderStatusHistory.create({ data: { orderId, from, to, actorRole: actor, actorId, note } });
}

// ───────────────────────── Create ─────────────────────────

export async function createOrder(userId: string, raw: unknown): Promise<{ order: Order; redirectUrl?: string }> {
  const input = createOrderSchema.parse(raw);
  const phone = normalizeBdPhone(input.customerPhone);
  if (!phone) throw badRequest("Please enter a valid Bangladesh mobile number.");

  // Duplicate submission protection: same idempotency key returns the same order.
  const existing = await db.order.findUnique({ where: { idempotencyKey: input.idempotencyKey } });
  if (existing) {
    if (existing.customerId !== userId) throw conflict("Duplicate request.");
    return { order: existing };
  }

  if (input.paymentMethod === "BKASH" && !bkash.bkashEnabled())
    throw badRequest("bKash payments are not available right now. Please choose Cash on Delivery.");

  let order: Order;
  try {
    order = await db.$transaction(
      async (tx) => {
        const priced = await priceCart(input, userId, tx).catch((e) => {
          if (e instanceof Error && e.message === "RESTAURANT_UNAVAILABLE") throw badRequest("This restaurant is not available.");
          throw e;
        });
        if (priced.errors.length) throw badRequest(priced.errors[0]);
        if (priced.distanceKm === null) throw badRequest("Please choose your delivery location on the map.");
        if (input.couponCode && !priced.coupon) throw badRequest(priced.notices[0] ?? "Coupon could not be applied.");

        // Reserve coupon usage atomically (prevents over-redemption under concurrency).
        if (priced.coupon) {
          const c = await tx.coupon.findUniqueOrThrow({ where: { id: priced.coupon.id } });
          const reserved = await tx.coupon.updateMany({
            where: { id: c.id, isActive: true, ...(c.usageLimit !== null ? { usedCount: { lt: c.usageLimit } } : {}) },
            data: { usedCount: { increment: 1 } },
          });
          if (reserved.count !== 1) throw badRequest("This coupon has just reached its usage limit.");
        }

        const isCod = input.paymentMethod === "COD";
        const status: OrderStatus = isCod ? "PLACED" : "PAYMENT_PENDING";
        const q = priced.quote;
        const created = await tx.order.create({
          data: {
            code: orderCode(),
            idempotencyKey: input.idempotencyKey,
            customerId: userId,
            restaurantId: priced.restaurant.id,
            status,
            paymentMethod: input.paymentMethod,
            paymentStatus: isCod ? "UNPAID" : "PENDING",
            subtotal: toDecimalString(q.subtotal),
            deliveryFee: toDecimalString(q.deliveryFee),
            serviceCharge: toDecimalString(q.serviceCharge),
            discount: toDecimalString(q.discount),
            total: toDecimalString(q.total),
            commissionRate: priced.restaurant.commissionRate,
            discountFundedBy: priced.coupon?.fundedBy ?? null,
            couponId: priced.coupon?.id ?? null,
            deliveryMode: priced.restaurant.deliveryMode,
            customerName: input.customerName,
            customerPhone: phone,
            addressLine: input.addressLine,
            addressArea: input.addressArea,
            lat: input.lat,
            lng: input.lng,
            distanceKm: priced.distanceKm,
            deliveryInstructions: input.deliveryInstructions ?? null,
            notes: input.notes ?? null,
            deliveryOtp: deliveryOtp(),
            prepTimeMins: priced.restaurant.prepTimeMins,
            placedAt: isCod ? new Date() : null,
            items: {
              create: priced.lines.map((l) => ({
                foodItemId: l.foodItemId,
                name: l.name,
                variantName: l.variantName,
                unitPrice: toDecimalString(l.unitPrice),
                quantity: l.quantity,
                lineTotal: toDecimalString(l.lineTotal),
                instructions: l.instructions,
                addons: { create: l.addons.map((a) => ({ name: a.name, price: toDecimalString(a.price) })) },
              })),
            },
            payment: {
              create: {
                method: input.paymentMethod,
                amount: toDecimalString(q.total),
                status: isCod ? "UNPAID" : "PENDING",
              },
            },
          },
        });
        await writeHistory(tx, created.id, null, status, "CUSTOMER", userId);
        if (priced.coupon) {
          await tx.couponRedemption.create({ data: { couponId: priced.coupon.id, userId, orderId: created.id } });
        }
        await tx.user.update({ where: { id: userId }, data: { name: input.customerName } });
        return created;
      },
      { timeout: 15_000 },
    );
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      const dup = await db.order.findUnique({ where: { idempotencyKey: input.idempotencyKey } });
      if (dup && dup.customerId === userId) return { order: dup };
    }
    throw e;
  }

  if (order.status === "PLACED") await announcePlaced(order.id);
  if (order.paymentMethod === "BKASH") {
    const redirectUrl = await startBkashPayment(order);
    return { order, redirectUrl };
  }
  return { order };
}

async function announcePlaced(orderId: string) {
  const o = await db.order.findUniqueOrThrow({ where: { id: orderId }, include: { restaurant: true } });
  notifySafe({
    userId: o.restaurant.ownerId,
    title: `New order ${o.code}`,
    body: `${formatBDT(toPoisha(o.total))} · ${o.paymentMethod === "COD" ? "Cash on Delivery" : "Paid by bKash"}. Please accept or reject.`,
    link: "/restaurant-dashboard",
    sms: true,
  });
  notifySafe({
    userId: o.customerId,
    title: `Order ${o.code} confirmed`,
    body: `${o.restaurant.name} has received your order.`,
    link: `/orders/${o.id}`,
  });
}

// ───────────────────────── bKash ─────────────────────────

async function startBkashPayment(order: Order): Promise<string> {
  const payment = await db.payment.findUniqueOrThrow({ where: { orderId: order.id } });
  try {
    const r = await bkash.createPayment({
      amountBdt: toDecimalString(toPoisha(order.total)),
      invoice: order.code,
      payerReference: order.customerPhone.replace("+88", ""),
      callbackURL: `${env.appUrl}/api/payments/bkash/callback`,
    });
    await db.paymentTransaction.create({
      data: { paymentId: payment.id, action: "CREATE", success: r.statusCode === "0000", statusCode: r.statusCode, message: r.statusMessage, response: r as unknown as Prisma.InputJsonValue },
    });
    if (r.statusCode !== "0000" || !r.paymentID || !r.bkashURL) throw new ApiError(502, r.statusMessage ?? "bKash could not start the payment.");
    await db.payment.update({ where: { id: payment.id }, data: { providerPaymentId: r.paymentID } });
    return r.bkashURL;
  } catch (e) {
    await failPayment(order.id, e instanceof Error ? e.message : "bKash create failed");
    throw e instanceof ApiError ? e : new ApiError(502, "bKash could not start the payment. Please try again or choose Cash on Delivery.");
  }
}

async function failPayment(orderId: string, note: string, cancelled = false) {
  await db.$transaction(async (tx) => {
    const to: OrderStatus = cancelled ? "CANCELLED" : "PAYMENT_FAILED";
    const res = await tx.order.updateMany({ where: { id: orderId, status: "PAYMENT_PENDING" }, data: { status: to, paymentStatus: "FAILED" } });
    if (res.count === 1) {
      await tx.payment.update({ where: { orderId }, data: { status: "FAILED" } });
      await writeHistory(tx, orderId, "PAYMENT_PENDING", to, "SYSTEM", null, note.slice(0, 200));
      await releaseCoupon(tx, orderId);
    }
  });
}

/** Handles the bKash callback. Payment is only marked PAID after server-side execute/verify. */
export async function completeBkashPayment(paymentID: string, status: string): Promise<{ orderId: string; ok: boolean }> {
  const payment = await db.payment.findUnique({ where: { providerPaymentId: paymentID }, include: { order: true } });
  if (!payment) throw notFound("Payment not found.");
  const orderId = payment.orderId;
  if (payment.status === "PAID") return { orderId, ok: true }; // idempotent

  if (status !== "success") {
    await db.paymentTransaction.create({ data: { paymentId: payment.id, action: "CALLBACK", success: false, message: status } });
    await failPayment(orderId, `bKash ${status}`, status === "cancel");
    return { orderId, ok: false };
  }

  let r: bkash.BkashExecuteResponse;
  try {
    r = await bkash.executePayment(paymentID);
  } catch {
    r = await bkash.queryPayment(paymentID); // network failure during execute → ask bKash for the truth
  }
  if (r.transactionStatus !== "Completed") {
    // Execute may report "already executed" — confirm with a status query.
    const q = await bkash.queryPayment(paymentID);
    if (q.transactionStatus === "Completed") r = q;
  }
  const completed = r.transactionStatus === "Completed" && !!r.trxID && toPoisha(r.amount ?? "0") === toPoisha(payment.amount);
  await db.paymentTransaction.create({
    data: { paymentId: payment.id, action: "EXECUTE", success: completed, statusCode: r.statusCode, message: r.statusMessage ?? r.transactionStatus, response: r as unknown as Prisma.InputJsonValue },
  });
  if (!completed) {
    await failPayment(orderId, r.statusMessage ?? "bKash payment not completed");
    return { orderId, ok: false };
  }

  const placed = await db.$transaction(async (tx) => {
    await tx.payment.update({ where: { id: payment.id }, data: { status: "PAID", trxId: r.trxID } });
    const res = await tx.order.updateMany({
      where: { id: orderId, status: "PAYMENT_PENDING" },
      data: { status: "PLACED", paymentStatus: "PAID", placedAt: new Date() },
    });
    if (res.count === 1) await writeHistory(tx, orderId, "PAYMENT_PENDING", "PLACED", "SYSTEM", null, `bKash trx ${r.trxID}`);
    else {
      // Order was cancelled while the customer was paying → refund needed.
      await tx.order.update({ where: { id: orderId }, data: { paymentStatus: "REFUND_PENDING" } });
      await tx.refund.create({ data: { orderId, paymentId: payment.id, amount: payment.amount, reason: "Paid after cancellation" } });
    }
    return res.count === 1;
  });
  if (placed) await announcePlaced(orderId);
  return { orderId, ok: placed };
}

// ───────────────────────── Transitions ─────────────────────────

interface ActorRef {
  role: Actor;
  userId: string | null;
}

async function releaseCoupon(tx: Tx, orderId: string) {
  const red = await tx.couponRedemption.findUnique({ where: { orderId } });
  if (!red) return;
  await tx.couponRedemption.delete({ where: { id: red.id } });
  await tx.coupon.update({ where: { id: red.couponId }, data: { usedCount: { decrement: 1 } } });
}

/**
 * Apply a status change with an optimistic guard (WHERE status = from).
 * Returns the updated order or throws 409 if someone else changed it first.
 */
export async function transitionOrder(orderId: string, to: OrderStatus, actor: ActorRef, opts: { note?: string; prepTimeMins?: number } = {}) {
  const order = await db.order.findUnique({ where: { id: orderId } });
  if (!order) throw notFound("Order not found.");
  const from = order.status as OrderStatus;
  if (to === "DELIVERED") throw badRequest("Use the delivery confirmation with the customer's code.");
  if (!canTransition(from, to, actor.role))
    throw conflict(`This order is ${STATUS_LABEL[from].toLowerCase()} and can't be changed to ${STATUS_LABEL[to].toLowerCase()}.`, "INVALID_TRANSITION");
  if (from === "READY" && to === "OUT_FOR_DELIVERY" && order.deliveryMode !== "RESTAURANT" && actor.role === "RESTAURANT")
    throw forbidden("A platform rider will collect this order.");

  const updated = await db.$transaction(async (tx) => {
    const data: Prisma.OrderUpdateManyMutationInput = { status: to };
    if (to === "ACCEPTED") {
      data.acceptedAt = new Date();
      if (opts.prepTimeMins) data.prepTimeMins = opts.prepTimeMins;
    }
    if (to === "REJECTED" || to === "CANCELLED") data.cancelReason = opts.note ?? null;
    const res = await tx.order.updateMany({ where: { id: orderId, status: from }, data });
    if (res.count !== 1) throw conflict("This order was just updated by someone else. Please refresh.", "STALE");
    await writeHistory(tx, orderId, from, to, actor.role, actor.userId, opts.note);

    if (to === "REJECTED" || to === "CANCELLED" || to === "DELIVERY_FAILED") {
      await onOrderStopped(tx, order, to, opts.note ?? to);
    }
    // Food ready and a rider already accepted → rider assigned.
    if (to === "READY" && order.riderId && order.deliveryMode === "PLATFORM") {
      await tx.order.update({ where: { id: orderId }, data: { status: "RIDER_ASSIGNED" } });
      await writeHistory(tx, orderId, "READY", "RIDER_ASSIGNED", "SYSTEM", null);
    }
    return tx.order.findUniqueOrThrow({ where: { id: orderId } });
  });

  afterTransition(updated, to);
  return updated;
}

async function onOrderStopped(tx: Tx, order: Order, to: OrderStatus, reason: string) {
  if (order.paymentStatus === "PAID") {
    await tx.order.update({ where: { id: order.id }, data: { paymentStatus: "REFUND_PENDING" } });
    const payment = await tx.payment.findUnique({ where: { orderId: order.id } });
    await tx.refund.create({ data: { orderId: order.id, paymentId: payment?.id, amount: order.total, reason: reason.slice(0, 200) } });
  }
  if (to !== "DELIVERY_FAILED") await releaseCoupon(tx, order.id);
  await tx.deliveryAssignment.updateMany({ where: { orderId: order.id, status: { in: ["OFFERED"] } }, data: { status: "CANCELLED" } });
  if (order.riderId) {
    await tx.rider.updateMany({ where: { id: order.riderId, activeLoad: { gt: 0 } }, data: { activeLoad: { decrement: 1 } } });
  }
}

function afterTransition(o: Order, to: OrderStatus) {
  const link = `/orders/${o.id}`;
  const msgs: Partial<Record<OrderStatus, string>> = {
    ACCEPTED: `Your order is accepted${o.prepTimeMins ? ` — ready in about ${o.prepTimeMins} min` : ""}.`,
    PREPARING: "The restaurant is preparing your food.",
    REJECTED: `Sorry, the restaurant couldn't take your order${o.cancelReason ? `: ${o.cancelReason}` : "."}`,
    CANCELLED: "Your order has been cancelled.",
    PICKED_UP: "Your rider has picked up your food.",
    OUT_FOR_DELIVERY: "Your food is on the way!",
    DELIVERY_FAILED: "We couldn't complete your delivery. Our support team will contact you.",
  };
  const m = msgs[to];
  if (m) notifySafe({ userId: o.customerId, title: `Order ${o.code}`, body: m, link, sms: to === "REJECTED" || to === "OUT_FOR_DELIVERY" });
  if (to === "CANCELLED") {
    db.restaurant
      .findUnique({ where: { id: o.restaurantId }, select: { ownerId: true } })
      .then((r) => r && notifySafe({ userId: r.ownerId, title: `Order ${o.code} cancelled`, body: o.cancelReason ?? "Cancelled", link: "/restaurant-dashboard" }))
      .catch(() => {});
    if (o.riderId) notifyRider(o.riderId, `Order ${o.code} cancelled`, "Please do not pick up this order.");
  }
  if ((to === "ACCEPTED" || to === "READY") && o.deliveryMode === "PLATFORM" && !o.riderId) {
    getSettings()
      .then((s) => (s.autoAssign ? offerToNextRider(o.id) : undefined))
      .catch((e) => console.error("[assign]", e));
  }
}

function notifyRider(riderId: string, title: string, body: string) {
  db.rider
    .findUnique({ where: { id: riderId }, select: { userId: true } })
    .then((r) => r && notifySafe({ userId: r.userId, title, body, link: "/rider/dashboard", sms: true }))
    .catch(() => {});
}

// ───────────────────────── Rider assignment ─────────────────────────

/** Offer the order to the best available rider (one open offer at a time). */
export async function offerToNextRider(orderId: string) {
  const order = await db.order.findUnique({ where: { id: orderId }, include: { restaurant: true, assignments: true } });
  if (!order || order.riderId || order.deliveryMode !== "PLATFORM") return null;
  if (!ASSIGNABLE.includes(order.status as OrderStatus)) return null;
  const now = new Date();
  if (order.assignments.some((a) => a.status === "OFFERED" && a.expiresAt > now)) return null;

  const s = await getSettings();
  const riders = await db.rider.findMany({ where: { status: "APPROVED", isOnline: true } });
  const ranked = rankRiders(
    riders.map((r) => ({ id: r.id, isOnline: r.isOnline, approved: true, lat: r.lastLat, lng: r.lastLng, lastSeenAt: r.lastSeenAt, activeLoad: r.activeLoad, capacity: r.capacity })),
    { lat: order.restaurant.lat, lng: order.restaurant.lng },
    now,
    { ...DEFAULT_ASSIGNMENT_RULES, maxPickupKm: s.assignmentMaxPickupKm, excludeRiderIds: order.assignments.map((a) => a.riderId) },
  );
  const best = ranked[0];
  if (!best) return null;
  const a = await db.deliveryAssignment.create({
    data: { orderId, riderId: best.id, expiresAt: new Date(now.getTime() + s.assignmentOfferSeconds * 1000) },
  });
  notifyRider(best.id, "New delivery request", `${order.restaurant.name} → ${order.addressArea}. Accept within ${s.assignmentOfferSeconds}s.`);
  return a;
}

/** Expire stale offers and re-offer. Called lazily from rider/admin/tracking endpoints (no cron needed). */
/** Restaurants must accept within this many minutes, otherwise the order is cancelled and refunded. */
export const RESTAURANT_ACCEPT_MINUTES = 10;

/** Cancel orders the restaurant never accepted (Deliveroo: 10 min, Uber Eats: 12 min). Runs lazily. */
export async function sweepStaleOrders() {
  const stale = await db.order.findMany({
    where: { status: "PLACED", placedAt: { lt: new Date(Date.now() - RESTAURANT_ACCEPT_MINUTES * 60_000) } },
    select: { id: true },
    take: 50,
  });
  for (const o of stale) {
    await transitionOrder(o.id, "CANCELLED", { role: "SYSTEM", userId: null }, { note: "The restaurant did not accept the order in time." }).catch(() => {});
  }
}

export async function sweepExpiredOffers() {
  await sweepStaleOrders();
  const expired = await db.deliveryAssignment.findMany({ where: { status: "OFFERED", expiresAt: { lt: new Date() } }, select: { id: true, orderId: true } });
  if (!expired.length) return;
  await db.deliveryAssignment.updateMany({ where: { id: { in: expired.map((e) => e.id) }, status: "OFFERED" }, data: { status: "EXPIRED" } });
  const s = await getSettings();
  if (!s.autoAssign) return;
  for (const orderId of [...new Set(expired.map((e) => e.orderId))]) await offerToNextRider(orderId).catch(() => {});
}

async function attachRider(tx: Tx, orderId: string, riderId: string) {
  const res = await tx.order.updateMany({
    where: { id: orderId, riderId: null, status: { in: ASSIGNABLE }, deliveryMode: "PLATFORM" },
    data: { riderId },
  });
  if (res.count !== 1) throw conflict("This delivery has already been taken or is no longer available.", "TAKEN");
  const load = await tx.$executeRaw`UPDATE riders SET "activeLoad" = "activeLoad" + 1 WHERE id = ${riderId} AND "activeLoad" < capacity`;
  if (load !== 1) throw conflict("Rider is at full capacity.", "CAPACITY");
  const o = await tx.order.findUniqueOrThrow({ where: { id: orderId } });
  if (o.status === "READY") {
    await tx.order.update({ where: { id: orderId }, data: { status: "RIDER_ASSIGNED" } });
    await writeHistory(tx, orderId, "READY", "RIDER_ASSIGNED", "SYSTEM", null);
  }
  return o;
}

/** Rider accepts an offer. Atomic: two riders can never both win the same order. */
export async function acceptAssignment(assignmentId: string, riderId: string) {
  const order = await db.$transaction(async (tx) => {
    const a = await tx.deliveryAssignment.updateMany({
      where: { id: assignmentId, riderId, status: "OFFERED", expiresAt: { gt: new Date() } },
      data: { status: "ACCEPTED", respondedAt: new Date() },
    });
    if (a.count !== 1) throw conflict("This request has expired or was already handled.", "OFFER_GONE");
    const asg = await tx.deliveryAssignment.findUniqueOrThrow({ where: { id: assignmentId } });
    return attachRider(tx, asg.orderId, riderId);
  });
  notifySafe({ userId: order.customerId, title: `Order ${order.code}`, body: "A rider has been assigned to your order.", link: `/orders/${order.id}` });
  return order;
}

export async function rejectAssignment(assignmentId: string, riderId: string) {
  const a = await db.deliveryAssignment.updateMany({
    where: { id: assignmentId, riderId, status: "OFFERED" },
    data: { status: "REJECTED", respondedAt: new Date() },
  });
  if (a.count !== 1) throw conflict("This request was already handled.");
  const asg = await db.deliveryAssignment.findUniqueOrThrow({ where: { id: assignmentId } });
  await offerToNextRider(asg.orderId);
}

/** Admin assigns a rider directly. */
export async function manualAssign(orderId: string, riderId: string) {
  const rider = await db.rider.findUnique({ where: { id: riderId } });
  if (!rider || rider.status !== "APPROVED") throw badRequest("Rider is not approved.");
  const order = await db.$transaction(async (tx) => {
    await tx.deliveryAssignment.updateMany({ where: { orderId, status: "OFFERED" }, data: { status: "CANCELLED" } });
    const o = await attachRider(tx, orderId, riderId);
    await tx.deliveryAssignment.create({
      data: { orderId, riderId, status: "ACCEPTED", manual: true, expiresAt: new Date(), respondedAt: new Date() },
    });
    return o;
  });
  notifyRider(riderId, `Delivery assigned: ${order.code}`, "An admin has assigned you a delivery.");
  return order;
}

/** Remove the rider (e.g. rider can't continue). Order returns to the pool. */
export async function unassignRider(orderId: string, actor: ActorRef) {
  return db.$transaction(async (tx) => {
    const o = await tx.order.findUniqueOrThrow({ where: { id: orderId } });
    if (!o.riderId) throw badRequest("No rider is assigned.");
    if (!["ACCEPTED", "PREPARING", "READY", "RIDER_ASSIGNED", "RIDER_AT_RESTAURANT"].includes(o.status))
      throw conflict("The food has already been picked up.");
    const back: OrderStatus | null = o.status === "RIDER_ASSIGNED" || o.status === "RIDER_AT_RESTAURANT" ? "READY" : null;
    await tx.order.update({ where: { id: orderId }, data: { riderId: null, ...(back ? { status: back } : {}) } });
    if (back) await writeHistory(tx, orderId, o.status as OrderStatus, back, actor.role, actor.userId, "Rider unassigned");
    await tx.deliveryAssignment.updateMany({ where: { orderId, riderId: o.riderId, status: "ACCEPTED" }, data: { status: "CANCELLED" } });
    await tx.rider.updateMany({ where: { id: o.riderId, activeLoad: { gt: 0 } }, data: { activeLoad: { decrement: 1 } } });
  });
}

// ───────────────────────── Delivery completion & ledger ─────────────────────────

/** Mark delivered — only with the customer's order-specific OTP. Then complete and post the ledger. */
export async function deliverOrder(orderId: string, otp: string, actor: ActorRef & { riderId?: string; restaurantId?: string }) {
  const order = await db.order.findUnique({ where: { id: orderId } });
  if (!order) throw notFound("Order not found.");
  if (actor.role === "RIDER" && order.riderId !== actor.riderId) throw forbidden("This delivery isn't assigned to you.");
  if (actor.role === "RESTAURANT" && (order.restaurantId !== actor.restaurantId || order.deliveryMode !== "RESTAURANT"))
    throw forbidden();
  if (order.status !== "OUT_FOR_DELIVERY") throw conflict("The order must be out for delivery first.");
  const a = Buffer.from(otp.padEnd(4).slice(0, 4));
  const b = Buffer.from(order.deliveryOtp);
  if (!crypto.timingSafeEqual(a, b)) throw badRequest("Incorrect delivery code. Ask the customer for the 4-digit code shown in their app.");

  const s = await getSettings();
  const done = await db.$transaction(async (tx) => {
    const isCod = order.paymentMethod === "COD";
    const res = await tx.order.updateMany({
      where: { id: orderId, status: "OUT_FOR_DELIVERY" },
      data: { status: "DELIVERED", deliveredAt: new Date(), ...(isCod ? { codCollected: true, paymentStatus: "COD_COLLECTED" } : {}) },
    });
    if (res.count !== 1) throw conflict("This order was already completed.");
    if (isCod) await tx.payment.update({ where: { orderId }, data: { status: "COD_COLLECTED" } });
    await writeHistory(tx, orderId, "OUT_FOR_DELIVERY", "DELIVERED", actor.role, actor.userId, "Delivery code verified");
    if (order.riderId) await tx.rider.updateMany({ where: { id: order.riderId, activeLoad: { gt: 0 } }, data: { activeLoad: { decrement: 1 } } });

    // Ledger
    const discount = toPoisha(order.discount);
    const coupon = order.couponId ? await tx.coupon.findUnique({ where: { id: order.couponId } }) : null;
    const deliveryDiscount = coupon?.type === "FREE_DELIVERY" ? toPoisha(order.deliveryFee) : 0;
    const total = toPoisha(order.total);
    const split = splitOrder({
      subtotal: toPoisha(order.subtotal),
      deliveryFee: toPoisha(order.deliveryFee),
      serviceCharge: toPoisha(order.serviceCharge),
      itemDiscount: discount - deliveryDiscount,
      deliveryDiscount,
      discountFundedBy: order.discountFundedBy,
      commissionRate: Number(order.commissionRate),
      deliveryMode: order.deliveryMode,
      distanceKm: order.distanceKm,
      riderPay: { base: Math.round(s.riderBaseBdt * 100), perKm: Math.round(s.riderPerKmBdt * 100) },
      gatewayFee: order.paymentMethod === "BKASH" ? Math.round((total * s.bkashGatewayFeePercent) / 100) : 0,
    });
    const entries: Prisma.LedgerEntryCreateManyInput[] = [
      { orderId, account: "PLATFORM_COMMISSION", restaurantId: order.restaurantId, amount: toDecimalString(split.commission) },
      { orderId, account: "RESTAURANT_PAYABLE", restaurantId: order.restaurantId, amount: toDecimalString(split.restaurantShare) },
    ];
    if (order.riderId && split.riderEarning > 0)
      entries.push({ orderId, account: "RIDER_PAYABLE", riderId: order.riderId, amount: toDecimalString(split.riderEarning) });
    if (split.platformDeliveryRevenue !== 0)
      entries.push({ orderId, account: "PLATFORM_DELIVERY", amount: toDecimalString(split.platformDeliveryRevenue) });
    if (split.platformDiscountCost > 0)
      entries.push({ orderId, account: "PLATFORM_DISCOUNT_COST", amount: toDecimalString(split.platformDiscountCost) });
    if (split.gatewayFee > 0) entries.push({ orderId, account: "GATEWAY_FEE", amount: toDecimalString(split.gatewayFee) });
    if (isCod) {
      // Whoever collected the cash holds platform money until settlement.
      entries.push(
        order.deliveryMode === "PLATFORM" && order.riderId
          ? { orderId, account: "COD_HELD", riderId: order.riderId, amount: toDecimalString(total), memo: "Cash collected by rider" }
          : { orderId, account: "COD_HELD", restaurantId: order.restaurantId, amount: toDecimalString(total), memo: "Cash collected by restaurant" },
      );
    }
    await tx.ledgerEntry.createMany({ data: entries, skipDuplicates: true });

    await tx.order.update({
      where: { id: orderId },
      data: {
        status: "COMPLETED",
        commissionAmount: toDecimalString(split.commission),
        restaurantShare: toDecimalString(split.restaurantShare),
        riderEarning: toDecimalString(split.riderEarning),
      },
    });
    await writeHistory(tx, orderId, "DELIVERED", "COMPLETED", "SYSTEM", null);
    const items = await tx.orderItem.findMany({ where: { orderId }, select: { foodItemId: true, quantity: true } });
    for (const it of items)
      if (it.foodItemId) await tx.foodItem.update({ where: { id: it.foodItemId }, data: { orderCount: { increment: it.quantity } } });
    return tx.order.findUniqueOrThrow({ where: { id: orderId } });
  });

  notifySafe({ userId: done.customerId, title: `Order ${done.code} delivered`, body: "Enjoy your meal! Tap to rate your experience.", link: `/orders/${done.id}` });
  return done;
}

// ───────────────────────── Refunds ─────────────────────────

export async function processRefund(refundId: string, adminId: string, manualReference?: string) {
  const refund = await db.refund.findUnique({ where: { id: refundId }, include: { payment: true, order: true } });
  if (!refund) throw notFound();
  if (refund.status === "PROCESSED") throw conflict("Refund already processed.");
  let providerRef = manualReference ?? null;

  if (refund.payment?.method === "BKASH" && !manualReference) {
    if (!refund.payment.providerPaymentId || !refund.payment.trxId) throw badRequest("Missing bKash transaction reference.");
    const r = await bkash.refundPayment({
      paymentID: refund.payment.providerPaymentId,
      trxID: refund.payment.trxId,
      amountBdt: toDecimalString(toPoisha(refund.amount)),
      reason: refund.reason,
      sku: refund.order.code,
    });
    await db.paymentTransaction.create({
      data: { paymentId: refund.payment.id, action: "REFUND", success: r.transactionStatus === "Completed", statusCode: r.statusCode, message: r.statusMessage, response: r as unknown as Prisma.InputJsonValue },
    });
    if (r.transactionStatus !== "Completed" || !r.refundTrxID) throw new ApiError(502, `bKash refund failed: ${r.statusMessage ?? "unknown error"}`);
    providerRef = r.refundTrxID;
  }
  if (!providerRef) throw badRequest("Enter the refund transaction reference.");

  await db.$transaction(async (tx) => {
    const res = await tx.refund.updateMany({ where: { id: refundId, status: { not: "PROCESSED" } }, data: { status: "PROCESSED", providerRef, processedById: adminId } });
    if (res.count !== 1) throw conflict("Refund already processed.");
    await tx.order.update({ where: { id: refund.orderId }, data: { paymentStatus: "REFUNDED" } });
    if (refund.paymentId) await tx.payment.update({ where: { id: refund.paymentId }, data: { status: "REFUNDED" } });
    await tx.ledgerEntry.createMany({
      data: [{ orderId: refund.orderId, account: "REFUND", amount: refund.amount, memo: providerRef }],
      skipDuplicates: true,
    });
  });
  notifySafe({ userId: refund.order.customerId, title: `Refund for ${refund.order.code}`, body: `Your refund of ${formatBDT(toPoisha(refund.amount))} has been processed.`, link: `/orders/${refund.orderId}`, sms: true });
}

// ───────────────────────── Balances ─────────────────────────

export async function partyBalance(party: { restaurantId?: string; riderId?: string }) {
  const where = party.restaurantId ? { restaurantId: party.restaurantId } : { riderId: party.riderId };
  const rows = await db.ledgerEntry.groupBy({ by: ["account"], where, _sum: { amount: true } });
  const get = (a: string) => toPoisha(rows.find((r) => r.account === a)?._sum.amount ?? 0);
  const earned = party.restaurantId ? get("RESTAURANT_PAYABLE") : get("RIDER_PAYABLE");
  const codHeld = get("COD_HELD");
  const settled = get("SETTLEMENT");
  return { earned, codHeld, settled, balance: earned - codHeld - settled };
}
