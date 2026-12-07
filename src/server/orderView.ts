import "server-only";
import type { User } from "@prisma/client";
import { db } from "@/lib/db";
import { forbidden, notFound } from "@/lib/api";
import { toPoisha } from "@/lib/core/money";
import { RIDER_ACTIVE, OrderStatus } from "@/lib/core/orderStatus";

export type Viewer = "CUSTOMER" | "RESTAURANT" | "RIDER" | "ADMIN";

/** Load an order with role-based field filtering. Throws 403 for unrelated users. */
export async function loadOrderForViewer(orderId: string, user: User) {
  const o = await db.order.findUnique({
    where: { id: orderId },
    include: {
      items: { include: { addons: true } },
      history: { orderBy: { createdAt: "asc" } },
      restaurant: { select: { id: true, name: true, slug: true, phone: true, address: true, lat: true, lng: true, ownerId: true, logoUrl: true } },
      rider: { include: { user: { select: { name: true, phone: true } } } },
      review: true,
      payment: { select: { status: true, trxId: true, method: true } },
    },
  });
  if (!o) throw notFound("Order not found.");

  let viewer: Viewer | null = null;
  if (user.role === "ADMIN") viewer = "ADMIN";
  else if (o.customerId === user.id) viewer = "CUSTOMER";
  else if (o.restaurant.ownerId === user.id) viewer = "RESTAURANT";
  else if (o.rider && o.rider.userId === user.id) viewer = "RIDER";
  if (!viewer) throw forbidden();

  const status = o.status as OrderStatus;
  const trackingLive = RIDER_ACTIVE.includes(status);
  // Location privacy: rider GPS is only shared while the trip is active.
  const riderLocation =
    trackingLive && o.rider?.lastLat != null && o.rider.lastLng != null && viewer !== "RIDER"
      ? { lat: o.rider.lastLat, lng: o.rider.lastLng, updatedAt: o.rider.lastSeenAt }
      : null;

  return {
    viewer,
    order: {
      id: o.id,
      code: o.code,
      status,
      paymentMethod: o.paymentMethod,
      paymentStatus: o.paymentStatus,
      deliveryMode: o.deliveryMode,
      subtotal: toPoisha(o.subtotal),
      deliveryFee: toPoisha(o.deliveryFee),
      serviceCharge: toPoisha(o.serviceCharge),
      discount: toPoisha(o.discount),
      total: toPoisha(o.total),
      customerName: o.customerName,
      customerPhone: viewer === "CUSTOMER" || viewer === "ADMIN" || (viewer === "RIDER" && trackingLive) || viewer === "RESTAURANT" ? o.customerPhone : null,
      addressLine: o.addressLine,
      addressArea: o.addressArea,
      lat: viewer === "RESTAURANT" && o.deliveryMode === "PLATFORM" ? null : o.lat,
      lng: viewer === "RESTAURANT" && o.deliveryMode === "PLATFORM" ? null : o.lng,
      distanceKm: o.distanceKm,
      deliveryInstructions: o.deliveryInstructions,
      notes: o.notes,
      prepTimeMins: o.prepTimeMins,
      cancelReason: o.cancelReason,
      deliveryOtp: viewer === "CUSTOMER" ? o.deliveryOtp : null,
      createdAt: o.createdAt,
      acceptedAt: o.acceptedAt,
      deliveredAt: o.deliveredAt,
      items: o.items.map((i) => ({
        id: i.id,
        name: i.name,
        variantName: i.variantName,
        quantity: i.quantity,
        unitPrice: toPoisha(i.unitPrice),
        lineTotal: toPoisha(i.lineTotal),
        instructions: i.instructions,
        addons: i.addons.map((a) => a.name),
      })),
      history: o.history.map((h) => ({ to: h.to, at: h.createdAt, note: h.note })),
      restaurant: {
        id: o.restaurant.id,
        name: o.restaurant.name,
        slug: o.restaurant.slug,
        phone: o.restaurant.phone,
        address: o.restaurant.address,
        lat: o.restaurant.lat,
        lng: o.restaurant.lng,
        logoUrl: o.restaurant.logoUrl,
      },
      rider: o.rider
        ? { name: o.rider.user.name, phone: trackingLive ? o.rider.user.phone : null, vehicleType: o.rider.vehicleType }
        : null,
      riderLocation,
      reviewed: !!o.review,
      updatedAt: o.updatedAt,
    },
  };
}

export type OrderView = Awaited<ReturnType<typeof loadOrderForViewer>>["order"];
