import { route, json, badRequest, clientIp } from "@/lib/api";
import { readJson } from "@/lib/http";
import { getClaims } from "@/lib/auth";
import { rateLimit } from "@/lib/rateLimit";
import { priceCart, quoteRequestSchema } from "@/server/quote";

export const POST = route(async (req) => {
  rateLimit(`quote:${clientIp(req)}`, 120, 60);
  const input = quoteRequestSchema.parse(await readJson(req));
  const claims = await getClaims();
  try {
    return json(await priceCart(input, claims?.sub ?? null));
  } catch (e) {
    if (e instanceof Error && e.message === "RESTAURANT_UNAVAILABLE") throw badRequest("This restaurant is not available.");
    throw e;
  }
});
