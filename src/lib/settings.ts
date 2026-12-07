import "server-only";
import { Prisma } from "@prisma/client";
import { db } from "./db";

/** Admin-configurable platform settings with safe defaults. Money values in BDT. */
export interface PlatformSettings {
  serviceChargeRate: number; // percent of subtotal
  serviceChargeCapBdt: number;
  riderBaseBdt: number;
  riderPerKmBdt: number;
  defaultCommissionRate: number;
  assignmentOfferSeconds: number;
  assignmentMaxPickupKm: number;
  autoAssign: boolean;
  bkashGatewayFeePercent: number; // MDR agreed with bKash — set from your merchant agreement
  maintenanceMode: boolean;
  supportPhone: string;
  supportEmail: string;
  homepageBanner: string;
}

export const DEFAULT_SETTINGS: PlatformSettings = {
  serviceChargeRate: 0,
  serviceChargeCapBdt: 0,
  riderBaseBdt: 0, // set by admin — not invented here
  riderPerKmBdt: 0,
  defaultCommissionRate: 15,
  assignmentOfferSeconds: 60,
  assignmentMaxPickupKm: 6,
  autoAssign: true,
  bkashGatewayFeePercent: 0,
  maintenanceMode: false,
  supportPhone: "",
  supportEmail: "",
  homepageBanner: "",
};

export async function getSettings(): Promise<PlatformSettings> {
  const row = await db.systemSetting.findUnique({ where: { key: "platform" } });
  return { ...DEFAULT_SETTINGS, ...((row?.value as unknown as Partial<PlatformSettings> | undefined) ?? {}) };
}

export async function saveSettings(patch: Partial<PlatformSettings>) {
  const current = await getSettings();
  const value = { ...current, ...patch };
  const json = value as unknown as Prisma.InputJsonValue;
  await db.systemSetting.upsert({ where: { key: "platform" }, create: { key: "platform", value: json }, update: { value: json } });
  return value;
}
