import { z } from "zod";
import { route, json, forbidden } from "@/lib/api";
import { readJson } from "@/lib/http";
import { requireRider } from "@/lib/auth";
import { db } from "@/lib/db";
import { RIDER_ACTIVE } from "@/lib/core/orderStatus";
import { haversineKm } from "@/lib/core/delivery";
import { notify } from "@/lib/notify";

const NEARBY_KM = 0.2; // customer is told once when the rider is within ~200 m

const schema = z.object({ lat: z.number().min(20).max(27), lng: z.number().min(88).max(93) });
const MIN_INTERVAL_MS = 10_000; // throttle to control load/cost

/** GPS updates are accepted only while the rider is online (operationally necessary). */
export const POST = route(async (req) => {
  const { rider } = await requireRider();
  if (rider.status !== "APPROVED") throw forbidden();
  if (!rider.isOnline) return json({ ok: false, reason: "offline" });
  const { lat, lng } = schema.parse(await readJson(req));
  if (rider.lastSeenAt && Date.now() - rider.lastSeenAt.getTime() < MIN_INTERVAL_MS) return json({ ok: true, throttled: true });
  await db.rider.update({ where: { id: rider.id }, data: { lastLat: lat, lastLng: lng, lastSeenAt: new Date() } });
  const active = await db.order.findMany({
    where: { riderId: rider.id, status: { in: RIDER_ACTIVE } },
    select: { id: true, customerId: true, lat: true, lng: true, riderNearbyAt: true },
  });
  if (active.length) await db.deliveryLocation.createMany({ data: active.map((o) => ({ orderId: o.id, riderId: rider.id, lat, lng })) });
  for (const o of active) {
    if (o.riderNearbyAt || haversineKm({ lat, lng }, { lat: o.lat, lng: o.lng }) > NEARBY_KM) continue;
    // Claim the flag first so a second GPS ping cannot send the message twice.
    const claimed = await db.order.updateMany({ where: { id: o.id, riderNearbyAt: null }, data: { riderNearbyAt: new Date() } });
    if (claimed.count === 1) {
      await notify({
        userId: o.customerId,
        title: "Your rider is nearby",
        body: "আপনার রাইডার কাছাকাছি এসে গেছেন। অনুগ্রহ করে বের হয়ে আসুন। Your rider is almost there.",
        link: `/orders/${o.id}`,
        sms: true,
      }).catch(() => undefined);
    }
  }
  return json({ ok: true });
});
