import { z } from "zod";
import crypto from "node:crypto";
import { route, json, badRequest, conflict, clientIp } from "@/lib/api";
import { readJson } from "@/lib/http";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { audit } from "@/lib/audit";
import { getSettings } from "@/lib/settings";
import { slugify } from "@/server/slug";
import { normalizeBdPhone } from "@/lib/core/phone";

const schema = z.object({
  name: z.string().trim().min(2).max(80),
  ownerName: z.string().trim().min(2).max(80),
  ownerPhone: z.string().trim(),
  phone: z.string().trim(),
  email: z.string().trim().email(),
  address: z.string().trim().min(5).max(200),
  area: z.string().trim().min(2).max(60),
  lat: z.number().min(20).max(27),
  lng: z.number().min(88).max(93),
  cuisines: z.array(z.string().trim().min(1).max(40)).min(1).max(8),
  tradeLicenceNo: z.string().trim().min(3).max(60),
  foodLicenceNo: z.string().trim().min(3).max(60),
  tinNo: z.string().trim().max(40).nullish(),
  bankDetails: z.string().trim().min(5).max(300),
});

/**
 * Admin creates a restaurant on behalf of a partner. It starts PENDING like a self-serve
 * application, so it stays hidden until the documents are checked and it is approved.
 */
export const POST = route(async (req) => {
  const admin = await requireAdmin(["OPERATIONS"]);
  const b = schema.parse(await readJson(req));
  const ownerPhone = normalizeBdPhone(b.ownerPhone);
  const phone = normalizeBdPhone(b.phone);
  if (!ownerPhone) throw badRequest("Owner phone must be a Bangladeshi mobile number.");
  if (!phone) throw badRequest("Restaurant phone must be a Bangladeshi mobile number.");

  const s = await getSettings();
  const restaurant = await db.$transaction(async (tx) => {
    let owner = await tx.user.findUnique({ where: { phone: ownerPhone } });
    if (!owner) {
      owner = await tx.user.create({ data: { phone: ownerPhone, name: b.ownerName, role: "RESTAURANT_OWNER" } });
    } else if (owner.role === "CUSTOMER") {
      owner = await tx.user.update({ where: { id: owner.id }, data: { role: "RESTAURANT_OWNER", name: owner.name ?? b.ownerName } });
    } else if (owner.role !== "RESTAURANT_OWNER") {
      throw conflict("This phone number already belongs to a rider or admin account.");
    }
    if (await tx.restaurant.findFirst({ where: { ownerId: owner.id, status: { in: ["PENDING", "APPROVED"] } } }))
      throw conflict("This owner already has a restaurant application.");

    const r = await tx.restaurant.create({
      data: {
        slug: `${slugify(b.name)}-${crypto.randomBytes(2).toString("hex")}`,
        ownerId: owner.id,
        name: b.name,
        address: b.address,
        area: b.area,
        lat: b.lat,
        lng: b.lng,
        phone,
        email: b.email,
        cuisines: b.cuisines,
        tradeLicenceNo: b.tradeLicenceNo,
        foodLicenceNo: b.foodLicenceNo,
        tinNo: b.tinNo || null,
        bankDetails: b.bankDetails,
        commissionRate: s.defaultCommissionRate,
        status: "PENDING",
        openingHours: { create: [0, 1, 2, 3, 4, 5, 6].map((d) => ({ dayOfWeek: d, opens: "11:00", closes: "23:00" })) },
      },
    });
    await audit(admin.id, "restaurant.create_by_admin", "Restaurant", r.id, { name: b.name, ownerPhone }, clientIp(req), tx);
    return r;
  });
  return json({ ok: true, restaurantId: restaurant.id }, 201);
});
