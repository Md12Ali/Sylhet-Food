import "server-only";

export interface SmsResult {
  delivered: boolean;
  error?: string;
}

/**
 * Sends SMS through a generic HTTP gateway (most Bangladeshi SMS providers expose
 * a simple POST API — adapt the body below to your provider's spec).
 * Returns delivered=true ONLY when the provider confirms acceptance.
 */
export async function sendSms(to: string, message: string): Promise<SmsResult> {
  const url = process.env.SMS_API_URL;
  const apiKey = process.env.SMS_API_KEY;
  if (!url || !apiKey) return { delivered: false, error: "SMS provider not configured" };
  // Seeded demo accounts use +88013000000xx — never message them.
  if (/^\+88013000000\d{2}$/.test(to)) return { delivered: false, error: "Demo number — SMS skipped" };
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({ to: to.replace("+", ""), sender_id: process.env.SMS_SENDER_ID, message }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) return { delivered: false, error: `SMS provider responded ${res.status}` };
    return { delivered: true };
  } catch (e) {
    return { delivered: false, error: e instanceof Error ? e.message : "SMS send failed" };
  }
}
