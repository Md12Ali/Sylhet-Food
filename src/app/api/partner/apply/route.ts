import { z } from "zod";
import crypto from "node:crypto";
import { route, json, badRequest, conflict } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { rateLimit } from "@/lib/rateLimit";
import { db } from "@/lib/db";
import { savePrivateFile } from "@/lib/storage";
import { notifyAdmins } from "@/lib/notify";
import { getSettings } from "@/lib/settings";
import { slugify } from "@/server/slug";
import { normalizeBdPhone } from "@/lib/core/phone";

const schema = z.object({
  name: z.string().trim().min(2).max(80),
  ownerName: z.string().trim().min(2).max(80),
  phone: z.string().trim(),
  email: z.string().trim().email(),
  address: z.string().trim().min(5).max(200),
  area: z.string().trim().min(2).max(60),
  lat: z.coerce.number().min(20).max(27),
  lng: z.coerce.number().min(88).max(93),
  cuisines: z.string().trim().min(2).max(200),
  tradeLicenceNo: z.string().trim().min(3).max(60),
  foodLicenceNo: z.string().trim().min(3).max(60),
  tinNo: z.string().trim().max(40).optional(),
  bankDetails: z.string().trim().min(5).max(300),
  logoUrl: z.string().trim().url().optional().or(z.literal("")),
  coverUrl: z.string().trim().url().optional().or(z.literal("")),
  consent: z.literal("on", { errorMap: () => ({ message: "Please accept the partner terms" }) }),
});

/** Restaurant partner application. Restaurants stay unpublished (PENDING) until an admin verifies documents. */
export const POST = route(async (req) => {
  const user = await requireUser();
  rateLimit(`partner-apply:${user.id}`, 3, 3600);
  const form = await req.formData();
  const b = schema.parse(Object.fromEntries([...form.entries()].filter(([, v]) => typeof v === "string")));
  const phone = normalizeBdPhone(b.phone);
  if (!phone) throw badRequest("Invalid restaurant phone number.");
  if (await db.restaurant.findFirst({ where: { ownerId: user.id, status: { in: ["PENDING", "APPROVED"] } } }))
    throw conflict("You already have a restaurant application.");

  const licence = form.get("tradeLicence");
  if (!(licence instanceof File) || licence.size === 0) throw badRequest("Please upload your trade licence.");
  const docs: { type: string; file: File }[] = [{ type: "TRADE_LICENCE", file: licence }];
  // BFSA food business registration/licence is mandatory for restaurants from 1 Nov 2026.
  const food = form.get("foodSafety");
  if (!(food instanceof File) || food.size === 0) throw badRequest("Please upload your BFSA food business registration or licence.");
  docs.push({ type: "FOOD_SAFETY", file: food });
  const tin = form.get("tinDoc");
  if (tin instanceof File && tin.size > 0) docs.push({ type: "TIN", file: tin });
  const saved = await Promise.all(docs.map(async (d) => ({ type: d.type, ...(await savePrivateFile(d.file, "restaurants")) })));

  const s = await getSettings();
  const restaurant = await db.$transaction(async (tx) => {
    const r = await tx.restaurant.create({
      data: {
        slug: `${slugify(b.name)}-${crypto.randomBytes(2).toString("hex")}`,
        ownerId: user.id,
        name: b.name,
        description: null,
        address: b.address,
        area: b.area,
        lat: b.lat,
        lng: b.lng,
        phone,
        email: b.email,
        logoUrl: b.logoUrl || null,
        coverUrl: b.coverUrl || null,
        cuisines: b.cuisines.split(",").map((c) => c.trim()).filter(Boolean).slice(0, 8),
        tradeLicenceNo: b.tradeLicenceNo,
        foodLicenceNo: b.foodLicenceNo,
        tinNo: b.tinNo || null,
        bankDetails: b.bankDetails,
        commissionRate: s.defaultCommissionRate,
        status: "PENDING",
        documents: { create: saved.map((d) => ({ type: d.type, storageKey: d.key, mimeType: d.mime })) },
        openingHours: { create: [0, 1, 2, 3, 4, 5, 6].map((d) => ({ dayOfWeek: d, opens: "11:00", closes: "23:00" })) },
      },
    });
    if (user.role === "CUSTOMER") await tx.user.update({ where: { id: user.id }, data: { role: "RESTAURANT_OWNER", name: user.name ?? b.ownerName } });
    return r;
  });
  await notifyAdmins("New restaurant application", b.name, `/admin/restaurants?status=PENDING`);
  return json({ ok: true, restaurantId: restaurant.id }, 201);
});
