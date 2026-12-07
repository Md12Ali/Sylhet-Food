import { route, json } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { loadOrderForViewer } from "@/server/orderView";

export const dynamic = "force-dynamic";

export const GET = route<{ params: { id: string } }>(async (_req, { params }) => {
  const user = await requireUser();
  return json(await loadOrderForViewer(params.id, user));
});
