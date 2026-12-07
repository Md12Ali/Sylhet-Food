import { z } from "zod";
import { route, json } from "@/lib/api";
import { readJson } from "@/lib/http";
import { requireUser, setAuthCookies } from "@/lib/auth";
import { db } from "@/lib/db";

const schema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  email: z.string().trim().email().max(120).or(z.literal("")).optional(),
  locale: z.enum(["en", "bn"]).optional(),
});

export const PATCH = route(async (req) => {
  const user = await requireUser();
  const b = schema.parse(await readJson(req));
  const u = await db.user.update({
    where: { id: user.id },
    data: { name: b.name, email: b.email === "" ? null : b.email, locale: b.locale },
  });
  await setAuthCookies(u);
  return json({ ok: true });
});
