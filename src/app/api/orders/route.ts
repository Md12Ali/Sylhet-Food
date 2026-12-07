import { route, json, clientIp } from "@/lib/api";
import { readJson } from "@/lib/http";
import { requireUser } from "@/lib/auth";
import { rateLimit } from "@/lib/rateLimit";
import { db } from "@/lib/db";
import { toPoisha } from "@/lib/core/money";
import { createOrder } from "@/server/orders";
import { getSettings } from "@/lib/settings";

export const dynamic = "force-dynamic";

export const GET = route(async () => {
  const user = await requireUser();
  const orders = await db.order.findMany({
    where: { customerId: user.id },
    orderBy: { createdAt: "desc" },
    take: 50,
    include: { restaurant: { select: { name: true, slug: true, logoUrl: true } }, items: { select: { name: true, quantity: true } } },
  });
  return json({
    orders: orders.map((o) => ({ id: o.id, code: o.code, status: o.status, total: toPoisha(o.total), createdAt: o.createdAt, restaurant: o.restaurant, items: o.items })),
  });
});

export const POST = route(async (req) => {
  const user = await requireUser();
  if ((await getSettings()).maintenanceMode) return json({ error: "Ordering is paused for maintenance. Please try again soon." }, 503);
  rateLimit(`order:${user.id}`, 10, 300);
  rateLimit(`order-ip:${clientIp(req)}`, 30, 300);
  const { order, redirectUrl } = await createOrder(user.id, await readJson(req));
  return json({ orderId: order.id, code: order.code, status: order.status, redirectUrl }, 201);
});
