import { route, json, notFound, badRequest, clientIp } from "@/lib/api";
import { readJson } from "@/lib/http";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { readPrivateFile } from "@/lib/storage";
import { audit } from "@/lib/audit";
import { z } from "zod";

export const dynamic = "force-dynamic";
type Ctx = { params: { kind: string; id: string } };

async function load(kind: string, id: string) {
  if (kind === "restaurant") return db.restaurantDocument.findUnique({ where: { id } });
  if (kind === "rider") return db.riderDocument.findUnique({ where: { id } });
  throw badRequest("Unknown document kind.");
}

/** Private identity/business documents: streamed only to authorised admins, every view is audited. */
export const GET = route<Ctx>(async (req, { params }) => {
  const admin = await requireAdmin(["OPERATIONS"]);
  const doc = await load(params.kind, params.id);
  if (!doc) throw notFound();
  const buf = await readPrivateFile(doc.storageKey);
  await audit(admin.id, "document.view", `${params.kind}Document`, doc.id, { type: doc.type }, clientIp(req));
  return new Response(new Uint8Array(buf), {
    headers: {
      "Content-Type": doc.mimeType,
      "Cache-Control": "private, no-store",
      "Content-Disposition": `inline; filename="${doc.type.toLowerCase()}"`,
      "X-Content-Type-Options": "nosniff",
    },
  });
});

export const POST = route<Ctx>(async (req, { params }) => {
  const admin = await requireAdmin(["OPERATIONS"]);
  const { status } = z.object({ status: z.enum(["VERIFIED", "REJECTED"]) }).parse(await readJson(req));
  const data = { status, reviewedById: admin.id, reviewedAt: new Date() };
  if (params.kind === "restaurant") await db.restaurantDocument.update({ where: { id: params.id }, data });
  else if (params.kind === "rider") await db.riderDocument.update({ where: { id: params.id }, data });
  else throw badRequest("Unknown document kind.");
  await audit(admin.id, `document.${status.toLowerCase()}`, `${params.kind}Document`, params.id, undefined, clientIp(req));
  return json({ ok: true });
});
