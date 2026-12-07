import { z } from "zod";
import { route, json } from "@/lib/api";
import { readJson } from "@/lib/http";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

const schema = z.object({
  label: z.enum(["HOME", "OFFICE", "OTHER"]),
  line1: z.string().trim().min(5).max(200),
  area: z.string().trim().min(2).max(80),
  lat: z.number().min(20).max(27),
  lng: z.number().min(88).max(93),
  instructions: z.string().trim().max(200).nullish(),
  isDefault: z.boolean().optional(),
});

export const GET = route(async () => {
  const user = await requireUser();
  const addresses = await db.customerAddress.findMany({ where: { userId: user.id }, orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }] });
  return json({ addresses });
});

export const POST = route(async (req) => {
  const user = await requireUser();
  const b = schema.parse(await readJson(req));
  const count = await db.customerAddress.count({ where: { userId: user.id } });
  if (count >= 10) return json({ error: "You can save up to 10 addresses." }, 400);
  const makeDefault = b.isDefault || count === 0;
  const address = await db.$transaction(async (tx) => {
    if (makeDefault) await tx.customerAddress.updateMany({ where: { userId: user.id }, data: { isDefault: false } });
    return tx.customerAddress.create({ data: { ...b, instructions: b.instructions ?? null, isDefault: makeDefault, userId: user.id } });
  });
  return json({ address }, 201);
});
