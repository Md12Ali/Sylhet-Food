import { z } from "zod";
import { route, json, forbidden } from "@/lib/api";
import { readJson } from "@/lib/http";
import { requireRider } from "@/lib/auth";
import { acceptAssignment, rejectAssignment } from "@/server/orders";

export const POST = route<{ params: { id: string } }>(async (req, { params }) => {
  const { rider } = await requireRider();
  if (rider.status !== "APPROVED") throw forbidden();
  const { action } = z.object({ action: z.enum(["accept", "reject"]) }).parse(await readJson(req));
  if (action === "accept") {
    const o = await acceptAssignment(params.id, rider.id);
    return json({ ok: true, orderId: o.id });
  }
  await rejectAssignment(params.id, rider.id);
  return json({ ok: true });
});
