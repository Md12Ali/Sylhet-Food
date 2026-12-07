import { route, json } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";

export const DELETE = route<{ params: { id: string } }>(async (_req, { params }) => {
  const user = await requireUser();
  await db.customerAddress.deleteMany({ where: { id: params.id, userId: user.id } });
  return json({ ok: true });
});
