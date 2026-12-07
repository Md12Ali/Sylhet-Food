import { z } from "zod";
import { Prisma } from "@prisma/client";
import { route, json, forbidden, notFound, conflict, badRequest } from "@/lib/api";
import { readJson } from "@/lib/http";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { notifySafe } from "@/lib/notify";

const star = z.number().int().min(1).max(5);
const schema = z.object({
  foodRating: star,
  serviceRating: star,
  deliveryRating: star.optional(),
  riderRating: star.optional(),
  comment: z.string().trim().max(600).optional(),
});

/** Only completed orders, one review per order (unique constraint). */
export const POST = route<{ params: { id: string } }>(async (req, { params }) => {
  const user = await requireUser();
  const b = schema.parse(await readJson(req));
  const o = await db.order.findUnique({ where: { id: params.id }, include: { restaurant: { select: { ownerId: true } } } });
  if (!o) throw notFound();
  if (o.customerId !== user.id) throw forbidden();
  if (o.status !== "COMPLETED") throw badRequest("You can review an order once it has been delivered.");
  try {
    await db.$transaction(async (tx) => {
      await tx.review.create({
        data: {
          orderId: o.id, userId: user.id, restaurantId: o.restaurantId, riderId: o.riderId,
          foodRating: b.foodRating, serviceRating: b.serviceRating,
          deliveryRating: b.deliveryRating, riderRating: o.riderId ? b.riderRating : null, comment: b.comment || null,
        },
      });
      const agg = await tx.review.aggregate({ where: { restaurantId: o.restaurantId, status: "VISIBLE" }, _avg: { foodRating: true, serviceRating: true }, _count: true });
      await tx.restaurant.update({
        where: { id: o.restaurantId },
        data: { ratingAvg: Math.round((((agg._avg.foodRating ?? 0) + (agg._avg.serviceRating ?? 0)) / 2) * 10) / 10, ratingCount: agg._count },
      });
      if (o.riderId && b.riderRating) {
        const ra = await tx.review.aggregate({ where: { riderId: o.riderId, riderRating: { not: null } }, _avg: { riderRating: true }, _count: { riderRating: true } });
        await tx.rider.update({ where: { id: o.riderId }, data: { ratingAvg: Math.round((ra._avg.riderRating ?? 0) * 10) / 10, ratingCount: ra._count.riderRating } });
      }
    });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") throw conflict("You've already reviewed this order.");
    throw e;
  }
  notifySafe({ userId: o.restaurant.ownerId, title: "New review", body: `Order ${o.code} received ${b.foodRating}★ for food.`, link: "/restaurant-dashboard/reviews" });
  return json({ ok: true }, 201);
});
