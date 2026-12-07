import { z } from "zod";
import { route, json, badRequest, clientIp } from "@/lib/api";
import { readJson } from "@/lib/http";
import { requireAdmin } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { manualAssign, offerToNextRider, transitionOrder, unassignRider } from "@/server/orders";
import { ORDER_STATUSES } from "@/lib/core/orderStatus";

const schema = z.object({
  action: z.enum(["cancel", "assign", "unassign", "auto_assign", "status"]),
  riderId: z.string().optional(),
  status: z.enum(ORDER_STATUSES).optional(),
  note: z.string().trim().max(300).optional(),
});

export const POST = route<{ params: { id: string } }>(async (req, { params }) => {
  const admin = await requireAdmin(["OPERATIONS", "SUPPORT"]);
  const b = schema.parse(await readJson(req));
  const actor = { role: "ADMIN" as const, userId: admin.id };
  switch (b.action) {
    case "cancel":
      if (!b.note) throw badRequest("A cancellation reason is required.");
      await transitionOrder(params.id, "CANCELLED", actor, { note: `Admin: ${b.note}` });
      break;
    case "assign":
      if (!b.riderId) throw badRequest("Choose a rider.");
      await manualAssign(params.id, b.riderId);
      break;
    case "unassign":
      await unassignRider(params.id, actor);
      break;
    case "auto_assign":
      if (!(await offerToNextRider(params.id))) throw badRequest("No eligible online rider nearby right now.");
      break;
    case "status":
      if (!b.status) throw badRequest("Choose a status.");
      await transitionOrder(params.id, b.status, actor, { note: b.note });
      break;
  }
  await audit(admin.id, `order.${b.action}`, "Order", params.id, b, clientIp(req));
  return json({ ok: true });
});
