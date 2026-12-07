import { z } from "zod";
import { route, json } from "@/lib/api";
import { readJson } from "@/lib/http";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

export const GET = route(async () => {
  const user = await requireUser();
  const [items, unread] = await Promise.all([
    db.notification.findMany({ where: { userId: user.id, channel: "IN_APP" }, orderBy: { createdAt: "desc" }, take: 30 }),
    db.notification.count({ where: { userId: user.id, channel: "IN_APP", readAt: null } }),
  ]);
  return json({ items, unread });
});

export const POST = route(async (req) => {
  const user = await requireUser();
  const { ids } = z.object({ ids: z.array(z.string()).max(100).optional() }).parse(await readJson(req));
  await db.notification.updateMany({ where: { userId: user.id, readAt: null, ...(ids ? { id: { in: ids } } : {}) }, data: { readAt: new Date() } });
  return json({ ok: true });
});
