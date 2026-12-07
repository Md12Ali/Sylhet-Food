import { z } from "zod";
import { route, json, forbidden, notFound } from "@/lib/api";
import { readJson } from "@/lib/http";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { transitionOrder } from "@/server/orders";

const schema = z.object({ reason: z.string().trim().max(200).optional() });

// Cancellation policy: customers may cancel until the restaurant accepts the order.
export const POST = route<{ params: { id: string } }>(async (req, { params }) => {
  const user = await requireUser();
  const { reason } = schema.parse(await readJson(req).catch(() => ({})));
  const order = await db.order.findUnique({ where: { id: params.id }, select: { customerId: true } });
  if (!order) throw notFound();
  if (order.customerId !== user.id) throw forbidden();
  const o = await transitionOrder(params.id, "CANCELLED", { role: "CUSTOMER", userId: user.id }, { note: reason ? `Customer: ${reason}` : "Cancelled by customer" });
  return json({ ok: true, status: o.status, paymentStatus: o.paymentStatus });
});
