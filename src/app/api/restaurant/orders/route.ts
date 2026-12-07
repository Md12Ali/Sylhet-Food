import { route, json } from "@/lib/api";
import { requireRestaurantOwner } from "@/lib/auth";
import { db } from "@/lib/db";
import { toPoisha } from "@/lib/core/money";
import { TERMINAL } from "@/lib/core/orderStatus";
import { haversineKm } from "@/lib/core/delivery";

export const dynamic = "force-dynamic";

export const GET = route(async (req) => {
  const { restaurant } = await requireRestaurantOwner();
  const scope = new URL(req.url).searchParams.get("scope") ?? "active";
  const orders = await db.order.findMany({
    where: {
      restaurantId: restaurant.id,
      status: scope === "active" ? { notIn: [...TERMINAL, "PAYMENT_PENDING", "DELIVERED"] } : { in: TERMINAL },
    },
    orderBy: { createdAt: scope === "active" ? "asc" : "desc" },
    take: scope === "active" ? 100 : 50,
    include: { items: { include: { addons: true } }, rider: { include: { user: { select: { name: true, phone: true } } } } },
  });
  return json({
    restaurant: { id: restaurant.id, isPaused: restaurant.isPaused, deliveryMode: restaurant.deliveryMode },
    orders: orders.map((o) => ({
      id: o.id,
      code: o.code,
      status: o.status,
      createdAt: o.createdAt,
      paymentMethod: o.paymentMethod,
      paymentStatus: o.paymentStatus,
      total: toPoisha(o.total),
      subtotal: toPoisha(o.subtotal),
      customerName: o.customerName,
      customerPhone: o.customerPhone,
      addressArea: o.addressArea,
      notes: o.notes,
      prepTimeMins: o.prepTimeMins,
      deliveryMode: o.deliveryMode,
      rider: o.rider
        ? {
            name: o.rider.user.name,
            phone: o.rider.user.phone,
            // Distance only: the rider's coordinates are never sent to the restaurant.
            kmAway:
              o.rider.lastLat != null && o.rider.lastLng != null && o.rider.lastSeenAt && Date.now() - o.rider.lastSeenAt.getTime() < 10 * 60_000
                ? Math.round(haversineKm({ lat: o.rider.lastLat, lng: o.rider.lastLng }, { lat: restaurant.lat, lng: restaurant.lng }) * 10) / 10
                : null,
          }
        : null,
      items: o.items.map((i) => ({ name: i.name, variantName: i.variantName, quantity: i.quantity, instructions: i.instructions, addons: i.addons.map((a) => a.name) })),
    })),
  });
});
