import { route, json, forbidden, notFound } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { toPoisha } from "@/lib/core/money";

export const dynamic = "force-dynamic";

/** Rebuild cart lines from a past order using CURRENT menu prices and availability. */
export const GET = route<{ params: { id: string } }>(async (_req, { params }) => {
  const user = await requireUser();
  const o = await db.order.findUnique({
    where: { id: params.id },
    include: {
      restaurant: { select: { id: true, name: true, slug: true } },
      items: { include: { addons: true, foodItem: { include: { variants: true, addons: { where: { isActive: true } } } } } },
    },
  });
  if (!o) throw notFound();
  if (o.customerId !== user.id) throw forbidden();
  const lines = [];
  const skipped: string[] = [];
  for (const it of o.items) {
    const f = it.foodItem;
    if (!f || !f.isAvailable) {
      skipped.push(it.name);
      continue;
    }
    const variant = f.variants.find((v) => v.name === it.variantName) ?? null;
    const addons = f.addons.filter((a) => it.addons.some((x) => x.name === a.name));
    const base = f.discountPrice && toPoisha(f.discountPrice) < toPoisha(f.price) ? toPoisha(f.discountPrice) : toPoisha(f.price);
    const unit = base + (variant ? toPoisha(variant.priceDelta) : 0) + addons.reduce((s, a) => s + toPoisha(a.price), 0);
    lines.push({
      key: `${f.id}:${variant?.id ?? ""}:${addons.map((a) => a.id).sort().join(",")}:${it.instructions ?? ""}`,
      foodItemId: f.id,
      name: f.name,
      imageUrl: f.imageUrl,
      variantId: variant?.id ?? null,
      variantName: variant?.name ?? null,
      addonIds: addons.map((a) => a.id),
      addonNames: addons.map((a) => a.name),
      unitPrice: unit,
      quantity: it.quantity,
      instructions: it.instructions,
    });
  }
  return json({ restaurant: o.restaurant, lines, skipped });
});
