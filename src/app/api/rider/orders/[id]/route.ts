import { z } from "zod";
import { route, json, forbidden, notFound } from "@/lib/api";
import { readJson } from "@/lib/http";
import { requireRider } from "@/lib/auth";
import { db } from "@/lib/db";
import { deliverOrder, transitionOrder, unassignRider } from "@/server/orders";

const schema = z.object({
  action: z.enum(["arrived", "picked_up", "out_for_delivery", "deliver", "failed", "release"]),
  otp: z.string().regex(/^\d{4}$/).optional(),
  note: z.string().trim().max(200).optional(),
});

export const POST = route<{ params: { id: string } }>(async (req, { params }) => {
  const { user, rider } = await requireRider();
  const b = schema.parse(await readJson(req));
  const order = await db.order.findUnique({ where: { id: params.id }, select: { riderId: true } });
  if (!order) throw notFound();
  if (order.riderId !== rider.id) throw forbidden("This delivery isn't assigned to you.");
  const actor = { role: "RIDER" as const, userId: user.id };
  switch (b.action) {
    case "arrived":
      await transitionOrder(params.id, "RIDER_AT_RESTAURANT", actor);
      break;
    case "picked_up":
      await transitionOrder(params.id, "PICKED_UP", actor);
      break;
    case "out_for_delivery":
      await transitionOrder(params.id, "OUT_FOR_DELIVERY", actor);
      break;
    case "failed":
      await transitionOrder(params.id, "DELIVERY_FAILED", actor, { note: b.note ?? "Rider reported failed delivery" });
      break;
    case "release":
      await unassignRider(params.id, actor);
      break;
    case "deliver":
      await deliverOrder(params.id, b.otp ?? "", { ...actor, riderId: rider.id });
      break;
  }
  return json({ ok: true });
});
