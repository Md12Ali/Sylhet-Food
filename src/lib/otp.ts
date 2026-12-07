import "server-only";
import crypto from "node:crypto";
import { db } from "./db";
import { env } from "./env";
import { sendSms } from "./sms";
import { badRequest, ApiError } from "./api";

const OTP_TTL_MS = 5 * 60 * 1000;
const MAX_ATTEMPTS = 5;

function hashCode(phone: string, code: string) {
  return crypto.createHmac("sha256", env.otpSecret).update(`${phone}:${code}`).digest("hex");
}

export async function issueOtp(phone: string): Promise<{ devCode?: string }> {
  const recent = await db.otpCode.findFirst({ where: { phone }, orderBy: { createdAt: "desc" } });
  if (recent && Date.now() - recent.createdAt.getTime() < 45_000) {
    throw new ApiError(429, "Please wait a moment before requesting another code.", "OTP_COOLDOWN");
  }
  const code = String(crypto.randomInt(0, 1_000_000)).padStart(6, "0");
  await db.otpCode.create({
    data: { phone, codeHash: hashCode(phone, code), expiresAt: new Date(Date.now() + OTP_TTL_MS) },
  });

  if (env.otpDevMode) return { devCode: code };

  const sms = await sendSms(phone, `Your Sylhet Food verification code is ${code}. It expires in 5 minutes. Never share this code.`);
  if (!sms.delivered) throw new ApiError(503, "We couldn't send the SMS right now. Please try again shortly.", "SMS_FAILED");
  return {};
}

export async function verifyOtp(phone: string, code: string): Promise<void> {
  const otp = await db.otpCode.findFirst({
    where: { phone, consumedAt: null, expiresAt: { gt: new Date() } },
    orderBy: { createdAt: "desc" },
  });
  if (!otp) throw badRequest("This code has expired. Please request a new one.", "OTP_EXPIRED");
  if (otp.attempts >= MAX_ATTEMPTS) throw badRequest("Too many wrong attempts. Please request a new code.", "OTP_LOCKED");

  const ok = crypto.timingSafeEqual(Buffer.from(otp.codeHash), Buffer.from(hashCode(phone, code)));
  if (!ok) {
    await db.otpCode.update({ where: { id: otp.id }, data: { attempts: { increment: 1 } } });
    throw badRequest("That code is incorrect.", "OTP_INVALID");
  }
  // Conditional update so the same code can't be consumed twice concurrently.
  const consumed = await db.otpCode.updateMany({ where: { id: otp.id, consumedAt: null }, data: { consumedAt: new Date() } });
  if (consumed.count !== 1) throw badRequest("This code has already been used.", "OTP_USED");
}
