import { z } from "zod";
import { route, json, badRequest, conflict } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { rateLimit } from "@/lib/rateLimit";
import { db } from "@/lib/db";
import { savePrivateFile } from "@/lib/storage";
import { notifyAdmins } from "@/lib/notify";

const schema = z.object({
  fullName: z.string().trim().min(2).max(80),
  address: z.string().trim().min(5).max(200),
  nidNumber: z.string().trim().regex(/^(\d{10}|\d{13}|\d{17})$/, "NID must be 10, 13 or 17 digits"),
  vehicleType: z.enum(["BICYCLE", "MOTORBIKE", "SCOOTER", "WALKING"]),
  registrationNo: z.string().trim().max(40).optional(),
  licenceNo: z.string().trim().max(40).optional(),
  consent: z.literal("on", { errorMap: () => ({ message: "Please give consent to verify your documents" }) }),
});

/** Rider application — requires admin approval before activation. Only last 4 NID digits are stored in plain columns. */
export const POST = route(async (req) => {
  const user = await requireUser();
  rateLimit(`rider-apply:${user.id}`, 3, 3600);
  const form = await req.formData();
  const b = schema.parse(Object.fromEntries([...form.entries()].filter(([, v]) => typeof v === "string")));
  if (await db.rider.findUnique({ where: { userId: user.id } })) throw conflict("You have already applied.");
  if (user.role !== "CUSTOMER") throw badRequest("This account already has another role. Please use a separate phone number.");
  if ((b.vehicleType === "MOTORBIKE" || b.vehicleType === "SCOOTER") && (!b.registrationNo || !b.licenceNo))
    throw badRequest("Motorbike/scooter riders must provide vehicle registration and driving licence numbers.");

  const required: [string, string][] = [["PHOTO", "photo"], ["NID_FRONT", "nidFront"], ["NID_BACK", "nidBack"]];
  if (b.vehicleType === "MOTORBIKE" || b.vehicleType === "SCOOTER") required.push(["DRIVING_LICENCE", "licenceDoc"], ["VEHICLE_REG", "regDoc"]);
  const saved: { type: string; key: string; mime: string }[] = [];
  for (const [type, field] of required) {
    const f = form.get(field);
    if (!(f instanceof File) || f.size === 0) throw badRequest(`Please upload: ${type.replace("_", " ").toLowerCase()}.`);
    saved.push({ type, ...(await savePrivateFile(f, "riders")) });
  }

  await db.$transaction(async (tx) => {
    await tx.rider.create({
      data: {
        userId: user.id,
        address: b.address,
        nidLast4: b.nidNumber.slice(-4),
        vehicleType: b.vehicleType,
        consentAt: new Date(),
        vehicles: { create: { type: b.vehicleType, registrationNo: b.registrationNo || null, licenceNo: b.licenceNo || null } },
        documents: { create: saved.map((d) => ({ type: d.type, storageKey: d.key, mimeType: d.mime })) },
      },
    });
    await tx.user.update({ where: { id: user.id }, data: { role: "RIDER", name: b.fullName } });
  });
  await notifyAdmins("New rider application", b.fullName, "/admin/riders?status=PENDING");
  return json({ ok: true }, 201);
});
