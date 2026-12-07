import { z } from "zod";
import { route, json, notFound, clientIp } from "@/lib/api";
import { readJson } from "@/lib/http";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { audit } from "@/lib/audit";
import { notifySafe } from "@/lib/notify";

const schema = z.object({
  action: z.enum(["approve", "reject", "suspend", "reinstate", "update"]),
  note: z.string().trim().max(300).optional(),
  commissionRate: z.number().min(0).max(60).optional(),
  isFeatured: z.boolean().optional(),
  isSponsored: z.boolean().optional(),
  deliveryMode: z.enum(["PLATFORM", "RESTAURANT"]).optional(),
  zoneId: z.string().nullish(),
});

export const POST = route<{ params: { id: string } }>(async (req, { params }) => {
  const admin = await requireAdmin(["OPERATIONS"]);
  const b = schema.parse(await readJson(req));
  const r = await db.restaurant.findUnique({ where: { id: params.id }, include: { documents: true } });
  if (!r) throw notFound();
  if (b.commissionRate !== undefined && admin.adminRole !== "SUPER_ADMIN" && admin.adminRole !== "FINANCE") {
    await requireAdmin(["FINANCE"]); // commission changes need finance permission
  }
  const status =
    b.action === "approve" || b.action === "reinstate" ? "APPROVED" : b.action === "reject" ? "REJECTED" : b.action === "suspend" ? "SUSPENDED" : undefined;

  await db.$transaction(async (tx) => {
    await tx.restaurant.update({
      where: { id: r.id },
      data: {
        status,
        rejectionNote: b.action === "reject" || b.action === "suspend" ? b.note ?? null : undefined,
        commissionRate: b.commissionRate,
        isFeatured: b.isFeatured,
        isSponsored: b.isSponsored,
        deliveryMode: b.deliveryMode,
        zoneId: b.zoneId === undefined ? undefined : b.zoneId,
      },
    });
    if (b.action === "approve") {
      await tx.restaurantDocument.updateMany({ where: { restaurantId: r.id, status: "PENDING" }, data: { status: "VERIFIED", reviewedById: admin.id, reviewedAt: new Date() } });
    }
    await audit(admin.id, `restaurant.${b.action}`, "Restaurant", r.id, { ...b, previousStatus: r.status }, clientIp(req), tx);
  });

  if (b.action !== "update")
    notifySafe({
      userId: r.ownerId,
      title: `Restaurant ${status?.toLowerCase()}`,
      body: b.action === "approve" ? `${r.name} is now live on Sylhet Food.` : `${r.name}: ${b.note ?? "Please contact support for details."}`,
      link: "/restaurant-dashboard",
      sms: true,
    });
  return json({ ok: true });
});
