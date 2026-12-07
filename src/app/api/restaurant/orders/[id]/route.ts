import { z } from "zod";
import { route, json, forbidden, notFound } from "@/lib/api";
import { readJson } from "@/lib/http";
import { requireRestaurantOwner } from "@/lib/auth";
import { db } from "@/lib/db";
import { deliverOrder, transitionOrder } from "@/server/orders";

const schema = z.object({
  action: z.enum(["accept", "reject", "preparing", "ready", "out_for_delivery", "deliver"]),
  prepTimeMins: z.number().int().min(5).max(120).optional(),
  note: z.string().trim().max(200).optional(),
  otp: z.string().regex(/^\d{4}$/).optional(),
});

export const POST = route<{ params: { id: string } }>(async (req, { params }) => {
  const { user, restaurant } = await requireRestaurantOwner();
  const b = schema.parse(await readJson(req));
  const order = await db.order.findUnique({ where: { id: params.id }, select: { restaurantId: true } });
  if (!order) throw notFound();
  if (order.restaurantId !== restaurant.id) throw forbidden();
  const actor = { role: "RESTAURANT" as const, userId: user.id };
  switch (b.action) {
    case "accept":
      await transitionOrder(params.id, "ACCEPTED", actor, { prepTimeMins: b.prepTimeMins ?? restaurant.prepTimeMins });
      break;
    case "reject":
      await transitionOrder(params.id, "REJECTED", actor, { note: b.note ?? "Restaurant unable to fulfil" });
      break;
    case "preparing":
      await transitionOrder(params.id, "PREPARING", actor);
      break;
    case "ready":
      await transitionOrder(params.id, "READY", actor);
      break;
    case "out_for_delivery":
      await transitionOrder(params.id, "OUT_FOR_DELIVERY", actor);
      break;
    case "deliver":
      await deliverOrder(params.id, b.otp ?? "", { ...actor, restaurantId: restaurant.id });
      break;
  }
  return json({ ok: true });
});
