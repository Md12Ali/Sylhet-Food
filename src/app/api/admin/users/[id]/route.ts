import { z } from "zod";
import { route, json, badRequest, clientIp } from "@/lib/api";
import { readJson } from "@/lib/http";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { audit } from "@/lib/audit";

const schema = z.object({
  action: z.enum(["suspend", "reinstate", "make_admin", "remove_admin"]),
  adminRole: z.enum(["SUPER_ADMIN", "OPERATIONS", "FINANCE", "SUPPORT"]).optional(),
  note: z.string().trim().max(300).optional(),
});

export const POST = route<{ params: { id: string } }>(async (req, { params }) => {
  const b = schema.parse(await readJson(req));
  const admin = await requireAdmin(b.action === "make_admin" || b.action === "remove_admin" ? ["SUPER_ADMIN"] : ["SUPPORT", "OPERATIONS"]);
  if (params.id === admin.id) throw badRequest("You can't change your own account here.");
  await db.$transaction(async (tx) => {
    if (b.action === "suspend") {
      await tx.user.update({ where: { id: params.id }, data: { status: "SUSPENDED" } });
      await tx.session.updateMany({ where: { userId: params.id, revokedAt: null }, data: { revokedAt: new Date() } });
    } else if (b.action === "reinstate") await tx.user.update({ where: { id: params.id }, data: { status: "ACTIVE" } });
    else if (b.action === "make_admin") await tx.user.update({ where: { id: params.id }, data: { role: "ADMIN", adminRole: b.adminRole ?? "SUPPORT" } });
    else await tx.user.update({ where: { id: params.id }, data: { role: "CUSTOMER", adminRole: null } });
    await audit(admin.id, `user.${b.action}`, "User", params.id, b, clientIp(req), tx);
  });
  return json({ ok: true });
});
