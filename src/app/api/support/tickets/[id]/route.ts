import { z } from "zod";
import { route, json, forbidden, notFound } from "@/lib/api";
import { readJson } from "@/lib/http";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { notifySafe } from "@/lib/notify";
import { audit } from "@/lib/audit";

const schema = z.object({
  message: z.string().trim().min(1).max(2000).optional(),
  status: z.enum(["OPEN", "UNDER_REVIEW", "WAITING_FOR_CUSTOMER", "RESOLVED", "CLOSED"]).optional(),
});

/** Customer replies to their ticket; support admins reply and change status. */
export const POST = route<{ params: { id: string } }>(async (req, { params }) => {
  const user = await requireUser();
  const b = schema.parse(await readJson(req));
  const t = await db.supportTicket.findUnique({ where: { id: params.id } });
  if (!t) throw notFound();
  const isStaff = user.role === "ADMIN";
  if (!isStaff && t.userId !== user.id) throw forbidden();
  if (!isStaff && b.status && b.status !== "CLOSED") throw forbidden();

  await db.$transaction(async (tx) => {
    if (b.message) await tx.ticketMessage.create({ data: { ticketId: t.id, authorId: user.id, body: b.message, isStaff } });
    await tx.supportTicket.update({
      where: { id: t.id },
      data: { status: b.status ?? (isStaff ? "WAITING_FOR_CUSTOMER" : t.status === "WAITING_FOR_CUSTOMER" ? "UNDER_REVIEW" : t.status) },
    });
    if (isStaff) await audit(user.id, "ticket.update", "SupportTicket", t.id, { status: b.status }, undefined, tx);
  });
  if (isStaff) notifySafe({ userId: t.userId, title: "Support replied", body: t.subject, link: "/account/support" });
  return json({ ok: true });
});
