import type { User } from "@prisma/client";
import { requireUser } from "@/lib/auth";
import { loadOrderForViewer } from "@/server/orderView";
import { sweepExpiredOffers } from "@/server/orders";
import { isTerminal } from "@/lib/core/orderStatus";
import { ApiError } from "@/lib/api";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * Server-Sent Events stream for live order tracking. Pushes only when something changed.
 * SSE works through most proxies and reconnects automatically on weak connections.
 * For multi-instance scale, back this with Postgres LISTEN/NOTIFY or Redis pub/sub.
 */
export async function GET(req: Request, { params }: { params: { id: string } }) {
  let user: User;
  try {
    user = await requireUser();
    await loadOrderForViewer(params.id, user);
  } catch (e) {
    const status = e instanceof ApiError ? e.status : 500;
    return new Response("Unauthorized", { status });
  }
  const encoder = new TextEncoder();
  let closed = false;
  req.signal.addEventListener("abort", () => (closed = true));

  const stream = new ReadableStream({
    async start(controller) {
      let last = "";
      const started = Date.now();
      while (!closed && Date.now() - started < 10 * 60 * 1000) {
        try {
          await sweepExpiredOffers();
          const { order } = await loadOrderForViewer(params.id, user);
          const snapshot = JSON.stringify(order);
          if (snapshot !== last) {
            controller.enqueue(encoder.encode(`data: ${snapshot}\n\n`));
            last = snapshot;
          } else {
            controller.enqueue(encoder.encode(`: ping\n\n`));
          }
          if (isTerminal(order.status) && Date.now() - started > 5000) break;
        } catch {
          break;
        }
        await new Promise((r) => setTimeout(r, 4000));
      }
      try {
        controller.close();
      } catch {}
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
