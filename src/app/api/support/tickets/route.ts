import { z } from "zod";
import { route, json, forbidden } from "@/lib/api";
import { readJson } from "@/lib/http";
import { requireUser } from "@/lib/auth";
import { rateLimit } from "@/lib/rateLimit";
import { db } from "@/lib/db";
import { notifyAdmins } from "@/lib/notify";

export const dynamic = "force-dynamic";

const schema = z.object({
  category: z.enum(["GENERAL", "MISSING_FOOD", "INCORRECT_FOOD", "LATE_DELIVERY", "PAYMENT", "REFUND", "RIDER", "RESTAURANT"]),
  subject: z.string().trim().min(3).max(120),
  message: z.string().trim().min(5).max(2000),
  orderId: z.string().optional(),
});

export const GET = route(async () => {
  const user = await requireUser();
  const tickets = await db.supportTicket.findMany({ where: { userId: user.id }, orderBy: { updatedAt: "desc" }, include: { messages: { orderBy: { createdAt: "asc" } } } });
  return json({ tickets });
});

export const POST = route(async (req) => {
  const user = await requireUser();
  rateLimit(`ticket:${user.id}`, 5, 3600);
  const b = schema.parse(await readJson(req));
  if (b.orderId) {
    const o = await db.order.findUnique({ where: { id: b.orderId }, select: { customerId: true } });
    if (!o || o.customerId !== user.id) throw forbidden("That order isn't yours.");
  }
  const t = await db.supportTicket.create({
    data: { userId: user.id, orderId: b.orderId, category: b.category, subject: b.subject, messages: { create: { authorId: user.id, body: b.message } } },
  });
  await notifyAdmins("New support ticket", `${b.category.replace("_", " ")}: ${b.subject}`, "/admin/support");
  return json({ ticket: t }, 201);
});
