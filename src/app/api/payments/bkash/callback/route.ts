import { NextResponse } from "next/server";
import { completeBkashPayment } from "@/server/orders";

export const dynamic = "force-dynamic";

/**
 * bKash redirects the customer here after the payment page.
 * The query string is NOT trusted — we execute and verify the payment server-to-server.
 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const paymentID = url.searchParams.get("paymentID");
  const status = url.searchParams.get("status") ?? "failure";
  if (!paymentID) return NextResponse.redirect(new URL("/account?payment=invalid", url));
  try {
    const r = await completeBkashPayment(paymentID, status);
    return NextResponse.redirect(new URL(`/orders/${r.orderId}?payment=${r.ok ? "success" : status === "cancel" ? "cancelled" : "failed"}`, url));
  } catch (e) {
    console.error("[bkash callback]", e);
    return NextResponse.redirect(new URL("/account?payment=error", url));
  }
}
