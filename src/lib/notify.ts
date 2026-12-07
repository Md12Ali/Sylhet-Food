import "server-only";
import { db } from "./db";
import { sendSms } from "./sms";

interface NotifyInput {
  userId: string;
  title: string;
  body: string;
  link?: string;
  /** also send an SMS (only marked SENT if the provider confirms) */
  sms?: boolean;
}

/**
 * Records an in-app notification (always) and optionally an SMS.
 * In-app rows are SENT on write (the app reads them). SMS rows reflect the provider's real result.
 */
export async function notify(n: NotifyInput) {
  await db.notification.create({
    data: { userId: n.userId, title: n.title, body: n.body, link: n.link, channel: "IN_APP", status: "SENT" },
  });
  if (!n.sms) return;
  const user = await db.user.findUnique({ where: { id: n.userId }, select: { phone: true } });
  if (!user) return;
  const r = await sendSms(user.phone, `${n.title}: ${n.body}`);
  await db.notification.create({
    data: {
      userId: n.userId,
      title: n.title,
      body: n.body,
      channel: "SMS",
      status: r.delivered ? "SENT" : /not configured|skipped/i.test(r.error ?? "") ? "SKIPPED" : "FAILED",
      error: r.error,
      readAt: new Date(), // SMS copies don't appear as unread in-app
    },
  });
}

/** Fire-and-forget wrapper: notification failures must never break an order flow. */
export function notifySafe(n: NotifyInput) {
  notify(n).catch((e) => console.error("[notify] failed", e));
}

export async function notifyAdmins(title: string, body: string, link?: string) {
  const admins = await db.user.findMany({ where: { role: "ADMIN", status: "ACTIVE" }, select: { id: true } });
  await Promise.all(admins.map((a) => notify({ userId: a.id, title, body, link })));
}
