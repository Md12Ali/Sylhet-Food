import "server-only";
import { env } from "./env";
import { ApiError } from "./api";

/**
 * bKash Tokenized Checkout client (server-side only).
 * Follows the official merchant API flow: grant token → create → (customer pays on bKash page)
 * → callback → execute → verify via payment status. Secrets never reach the browser.
 *
 * BKASH_MODE=disabled  → bKash is hidden at checkout (no fake payments, ever).
 * BKASH_MODE=sandbox   → uses bKash's sandbox host with your sandbox merchant credentials.
 * BKASH_MODE=live      → production credentials from your approved merchant account.
 */

let cachedToken: { idToken: string; expiresAt: number } | null = null;

function cfg() {
  const c = {
    base: process.env.BKASH_BASE_URL ?? "",
    appKey: process.env.BKASH_APP_KEY ?? "",
    appSecret: process.env.BKASH_APP_SECRET ?? "",
    username: process.env.BKASH_USERNAME ?? "",
    password: process.env.BKASH_PASSWORD ?? "",
  };
  if (env.bkashMode === "disabled" || Object.values(c).some((v) => !v)) {
    throw new ApiError(503, "bKash payments are not available right now. Please choose Cash on Delivery.", "BKASH_DISABLED");
  }
  return c;
}

export function bkashEnabled() {
  if (env.bkashMode === "disabled") return false;
  return ["BKASH_BASE_URL", "BKASH_APP_KEY", "BKASH_APP_SECRET", "BKASH_USERNAME", "BKASH_PASSWORD"].every(
    (k) => !!process.env[k],
  );
}

async function call<T>(path: string, body: unknown, headers: Record<string, string>): Promise<T> {
  const c = cfg();
  const res = await fetch(`${c.base}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json", ...headers },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(30_000),
    cache: "no-store",
  });
  const text = await res.text();
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new ApiError(502, "Unexpected response from bKash.", "BKASH_BAD_RESPONSE");
  }
  return data as T;
}

async function token(): Promise<string> {
  if (cachedToken && cachedToken.expiresAt > Date.now() + 60_000) return cachedToken.idToken;
  const c = cfg();
  const r = await call<{ id_token?: string; expires_in?: number; statusCode?: string; statusMessage?: string }>(
    "/tokenized/checkout/token/grant",
    { app_key: c.appKey, app_secret: c.appSecret },
    { username: c.username, password: c.password },
  );
  if (!r.id_token) throw new ApiError(502, `bKash authentication failed: ${r.statusMessage ?? "unknown"}`, "BKASH_AUTH");
  cachedToken = { idToken: r.id_token, expiresAt: Date.now() + (r.expires_in ?? 3600) * 1000 };
  return r.id_token;
}

async function authed<T>(path: string, body: unknown): Promise<T> {
  const c = cfg();
  return call<T>(path, body, { Authorization: await token(), "X-APP-Key": c.appKey });
}

export interface BkashCreateResponse {
  paymentID?: string;
  bkashURL?: string;
  statusCode?: string;
  statusMessage?: string;
  [k: string]: unknown;
}

export interface BkashExecuteResponse {
  paymentID?: string;
  trxID?: string;
  transactionStatus?: string;
  amount?: string;
  statusCode?: string;
  statusMessage?: string;
  [k: string]: unknown;
}

export function createPayment(input: { amountBdt: string; invoice: string; payerReference: string; callbackURL: string }) {
  return authed<BkashCreateResponse>("/tokenized/checkout/create", {
    mode: "0011",
    payerReference: input.payerReference,
    callbackURL: input.callbackURL,
    amount: input.amountBdt,
    currency: "BDT",
    intent: "sale",
    merchantInvoiceNumber: input.invoice,
  });
}

export function executePayment(paymentID: string) {
  return authed<BkashExecuteResponse>("/tokenized/checkout/execute", { paymentID });
}

export function queryPayment(paymentID: string) {
  return authed<BkashExecuteResponse>("/tokenized/checkout/payment/status", { paymentID });
}

export function refundPayment(input: { paymentID: string; trxID: string; amountBdt: string; reason: string; sku: string }) {
  return authed<{ refundTrxID?: string; transactionStatus?: string; statusCode?: string; statusMessage?: string }>(
    "/tokenized/checkout/payment/refund",
    { paymentID: input.paymentID, trxID: input.trxID, amount: input.amountBdt, reason: input.reason.slice(0, 250), sku: input.sku },
  );
}
