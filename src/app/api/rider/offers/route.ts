import { route, json } from "@/lib/api";
import { requireRider } from "@/lib/auth";
import { db } from "@/lib/db";
import { sweepExpiredOffers } from "@/server/orders";
import { RIDER_ACTIVE } from "@/lib/core/orderStatus";
import { toPoisha } from "@/lib/core/money";

export const dynamic = "force-dynamic";

export const GET = route(async () => {
  const { rider } = await requireRider();
  await sweepExpiredOffers();
  const [offers, active] = await Promise.all([
    db.deliveryAssignment.findMany({
      where: { riderId: rider.id, status: "OFFERED", expiresAt: { gt: new Date() } },
      include: { order: { include: { restaurant: { select: { name: true, address: true, area: true } } } } },
    }),
    db.order.findMany({
      where: { riderId: rider.id, status: { in: [...RIDER_ACTIVE, "ACCEPTED", "PREPARING", "READY"] } },
      include: { restaurant: { select: { name: true, address: true, phone: true, lat: true, lng: true } }, items: { select: { name: true, quantity: true } } },
    }),
  ]);
  return json({
    rider: { id: rider.id, isOnline: rider.isOnline, status: rider.status },
    offers: offers.map((a) => ({
      id: a.id,
      expiresAt: a.expiresAt,
      orderCode: a.order.code,
      restaurant: a.order.restaurant,
      dropArea: a.order.addressArea,
      distanceKm: a.order.distanceKm,
      cod: a.order.paymentMethod === "COD" ? toPoisha(a.order.total) : 0,
    })),
    active: active.map((o) => ({
      id: o.id,
      code: o.code,
      status: o.status,
      restaurant: o.restaurant,
      customerName: o.customerName,
      customerPhone: o.customerPhone,
      addressLine: o.addressLine,
      addressArea: o.addressArea,
      lat: o.lat,
      lng: o.lng,
      deliveryInstructions: o.deliveryInstructions,
      items: o.items,
      collectCash: o.paymentMethod === "COD" ? toPoisha(o.total) : 0,
    })),
  });
});
