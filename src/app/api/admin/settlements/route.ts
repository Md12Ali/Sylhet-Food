import { z } from "zod";
import { route, json, badRequest, clientIp } from "@/lib/api";
import { readJson } from "@/lib/http";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { audit } from "@/lib/audit";
import { partyBalance } from "@/server/orders";
import { toDecimalString } from "@/lib/core/money";
import { notifySafe } from "@/lib/notify";

const schema = z.object({
  partyType: z.enum(["RESTAURANT", "RIDER"]),
  partyId: z.string(),
  reference: z.string().trim().min(3).max(80),
});

/**
 * Records a settlement for the party's full outstanding balance (positive = platform paid them,
 * negative = they paid the platform, e.g. riders depositing collected cash).
 * The payment itself happens outside the system (bank / bKash merchant disbursement); the reference is stored.
 */
export const POST = route(async (req) => {
  const admin = await requireAdmin(["FINANCE"]);
  const b = schema.parse(await readJson(req));
  const party = b.partyType === "RESTAURANT" ? { restaurantId: b.partyId } : { riderId: b.partyId };
  const { balance } = await partyBalance(party);
  if (balance === 0) throw badRequest("Nothing to settle.");
  const s = await db.$transaction(async (tx) => {
    const st = await tx.settlement.create({
      data: { partyType: b.partyType, ...party, amount: toDecimalString(balance), status: "PAID", reference: b.reference, createdById: admin.id, paidAt: new Date() },
    });
    await tx.ledgerEntry.create({ data: { account: "SETTLEMENT", ...party, settlementId: st.id, amount: toDecimalString(balance), memo: b.reference } });
    await audit(admin.id, "settlement.create", "Settlement", st.id, { ...b, amount: balance }, clientIp(req), tx);
    return st;
  });
  const ownerId =
    b.partyType === "RESTAURANT"
      ? (await db.restaurant.findUnique({ where: { id: b.partyId }, select: { ownerId: true } }))?.ownerId
      : (await db.rider.findUnique({ where: { id: b.partyId }, select: { userId: true } }))?.userId;
  if (ownerId) notifySafe({ userId: ownerId, title: "Settlement recorded", body: `Reference ${b.reference}`, sms: true });
  return json({ settlement: s }, 201);
});
