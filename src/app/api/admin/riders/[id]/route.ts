import { z } from "zod";
import { route, json, notFound, clientIp } from "@/lib/api";
import { readJson } from "@/lib/http";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { audit } from "@/lib/audit";
import { notifySafe } from "@/lib/notify";

const schema = z.object({
  action: z.enum(["approve", "reject", "suspend", "reinstate", "capacity"]),
  note: z.string().trim().max(300).optional(),
  capacity: z.number().int().min(1).max(4).optional(),
});

export const POST = route<{ params: { id: string } }>(async (req, { params }) => {
  const admin = await requireAdmin(["OPERATIONS"]);
  const b = schema.parse(await readJson(req));
  const r = await db.rider.findUnique({ where: { id: params.id } });
  if (!r) throw notFound();
  const status =
    b.action === "approve" || b.action === "reinstate" ? "APPROVED" : b.action === "reject" ? "REJECTED" : b.action === "suspend" ? "SUSPENDED" : undefined;
  await db.$transaction(async (tx) => {
    await tx.rider.update({
      where: { id: r.id },
      data: { status, capacity: b.capacity, ...(status && status !== "APPROVED" ? { isOnline: false } : {}) },
    });
    if (b.action === "approve")
      await tx.riderDocument.updateMany({ where: { riderId: r.id, status: "PENDING" }, data: { status: "VERIFIED", reviewedById: admin.id, reviewedAt: new Date() } });
    await audit(admin.id, `rider.${b.action}`, "Rider", r.id, { ...b, previousStatus: r.status }, clientIp(req), tx);
  });
  if (status)
    notifySafe({
      userId: r.userId,
      title: `Rider account ${status.toLowerCase()}`,
      body: status === "APPROVED" ? "You can now go online and receive deliveries." : b.note ?? "Please contact support.",
      link: "/rider/dashboard",
      sms: true,
    });
  return json({ ok: true });
});
