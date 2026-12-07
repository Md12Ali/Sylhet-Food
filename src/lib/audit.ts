import "server-only";
import { Prisma } from "@prisma/client";
import { db } from "./db";

type Tx = Prisma.TransactionClient | typeof db;

export async function audit(
  actorId: string | null,
  action: string,
  entity: string,
  entityId: string | null,
  meta?: Record<string, unknown>,
  ip?: string,
  tx: Tx = db,
) {
  await tx.auditLog.create({
    data: { actorId, action, entity, entityId, meta: meta ? (JSON.parse(JSON.stringify(meta)) as Prisma.InputJsonValue) : undefined, ip },
  });
}
