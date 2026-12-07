"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useCart, lineKey } from "../cart/CartContext";
import { SafeImg } from "../SafeImg";
import { bdt } from "@/lib/client";

export interface MenuItemData {
  id: string;
  name: string;
  nameBn: string | null;
  description: string | null;
  imageUrl: string | null;
  price: number;
  discountPrice: number | null;
  isAvailable: boolean;
  sectionId: string | null;
  prepTimeMins: number;
  variants: { id: string; name: string; priceDelta: number; isDefault: boolean }[];
  addons: { id: string; name: string; price: number }[];
}

type Rest = { id: string; name: string; slug: string };

const basePrice = (i: MenuItemData) => (i.discountPrice !== null && i.discountPrice < i.price ? i.discountPrice : i.price);

export function Menu({ restaurant, sections, items, canOrder }: { restaurant: Rest; sections: { id: string; name: string }[]; items: MenuItemData[]; canOrder: boolean }) {
  const [selected, setSelected] = useState<MenuItemData | null>(null);
  const [q, setQ] = useState("");
  const cart = useCart();
  const filtered = useMemo(
    () => items.filter((i) => !q || i.name.toLowerCase().includes(q.toLowerCase()) || i.nameBn?.includes(q) || i.description?.toLowerCase().includes(q.toLowerCase())),
    [items, q],
  );
  const groups = [
    ...sections.map((s) => ({ id: s.id, name: s.name, items: filtered.filter((i) => i.sectionId === s.id) })),
    { id: "other", name: sections.length ? "More" : "Menu", items: filtered.filter((i) => !i.sectionId || !sections.some((s) => s.id === i.sectionId)) },
  ].filter((g) => g.items.length);

  return (
    <div>
      <div className="sticky top-16 z-30 -mx-4 mb-4 flex items-center gap-2 bg-[#fbfaf7]/95 px-4 py-2 backdrop-blur">
        <div className="no-scrollbar flex flex-1 gap-2 overflow-x-auto">
          {groups.map((g) => (
            <a key={g.id} href={`#sec-${g.id}`} className="chip shrink-0 hover:bg-brand-100">
              {g.name}
            </a>
          ))}
        </div>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search menu" className="input !w-40 !py-1.5 sm:!w-56" aria-label="Search menu" />
      </div>
      {!canOrder && <p className="mb-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">This restaurant is closed right now. You can browse the menu, but ordering is unavailable.</p>}
      {groups.map((g) => (
        <section key={g.id} id={`sec-${g.id}`} className="mb-8 scroll-mt-32">
          <h2 className="mb-3 text-xl font-bold">{g.name}</h2>
          <div className="grid gap-3 md:grid-cols-2">
            {g.items.map((i) => (
              <button
                id={`item-${i.id}`}
                key={i.id}
                disabled={!i.isAvailable || !canOrder}
                onClick={() => setSelected(i)}
                className="card flex scroll-mt-32 gap-3 p-3 text-left transition hover:ring-brand-400 disabled:cursor-not-allowed disabled:opacity-55"
              >
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">{i.name}</p>
                  {i.nameBn && <p className="font-bn text-xs text-black/45">{i.nameBn}</p>}
                  {i.description && <p className="mt-1 line-clamp-2 text-sm text-black/55">{i.description}</p>}
                  <p className="mt-2 text-sm">
                    <b className="text-brand-700">{bdt(basePrice(i))}</b>
                    {basePrice(i) < i.price && <s className="ml-1.5 text-black/40">{bdt(i.price)}</s>}
                    {!i.isAvailable && <span className="ml-2 text-xs font-semibold text-red-600">Sold out</span>}
                  </p>
                </div>
                <div className="relative shrink-0">
                  <SafeImg src={i.imageUrl} alt={i.name} className="h-24 w-24 rounded-xl" />
                  {i.isAvailable && canOrder && (
                    <span className="absolute -bottom-2 -right-2 grid h-8 w-8 place-items-center rounded-full bg-white text-lg font-bold text-brand-700 shadow-card ring-1 ring-black/10">+</span>
                  )}
                </div>
              </button>
            ))}
          </div>
        </section>
      ))}
      {!groups.length && <p className="text-sm text-black/50">No menu items found.</p>}

      {cart.count > 0 && cart.restaurant?.id === restaurant.id && (
        <Link href="/cart" className="btn-primary fixed bottom-4 left-1/2 z-40 w-[min(92vw,420px)] -translate-x-1/2 justify-between !py-3.5 shadow-xl">
          <span className="rounded-full bg-white/20 px-2">{cart.count}</span>
          <span>View cart</span>
          <span>{bdt(cart.estimate)}</span>
        </Link>
      )}

      {selected && <ItemDialog item={selected} restaurant={restaurant} onClose={() => setSelected(null)} />}
    </div>
  );
}

function ItemDialog({ item, restaurant, onClose }: { item: MenuItemData; restaurant: Rest; onClose: () => void }) {
  const cart = useCart();
  const [variantId, setVariantId] = useState<string | null>(item.variants.find((v) => v.isDefault)?.id ?? item.variants[0]?.id ?? null);
  const [addonIds, setAddonIds] = useState<string[]>([]);
  const [qty, setQty] = useState(1);
  const [note, setNote] = useState("");
  const [conflict, setConflict] = useState(false);

  const variant = item.variants.find((v) => v.id === variantId) ?? null;
  const addons = item.addons.filter((a) => addonIds.includes(a.id));
  const unit = basePrice(item) + (variant?.priceDelta ?? 0) + addons.reduce((s, a) => s + a.price, 0);

  const line = {
    foodItemId: item.id,
    name: item.name,
    imageUrl: item.imageUrl,
    variantId,
    variantName: variant?.name ?? null,
    addonIds,
    addonNames: addons.map((a) => a.name),
    unitPrice: unit,
    quantity: qty,
    instructions: note.trim() || null,
  };

  const add = () => {
    if (!cart.add(restaurant, line)) return setConflict(true);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 sm:items-center" role="dialog" aria-modal="true" aria-label={item.name} onClick={onClose}>
      <div className="max-h-[92vh] w-full max-w-lg overflow-auto rounded-t-3xl bg-white sm:rounded-3xl" onClick={(e) => e.stopPropagation()}>
        <SafeImg src={item.imageUrl} alt={item.name} className="h-56 w-full" />
        <div className="p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="text-xl font-bold">{item.name}</h3>
              {item.description && <p className="mt-1 text-sm text-black/60">{item.description}</p>}
            </div>
            <button onClick={onClose} className="text-2xl leading-none text-black/40" aria-label="Close">×</button>
          </div>

          {item.variants.length > 0 && (
            <fieldset className="mt-5">
              <legend className="label">Choose size / option · required</legend>
              <div className="space-y-2">
                {item.variants.map((v) => (
                  <label key={v.id} className={`flex cursor-pointer items-center justify-between rounded-xl border p-3 text-sm ${variantId === v.id ? "border-brand-500 bg-brand-50" : "border-black/10"}`}>
                    <span className="flex items-center gap-2">
                      <input type="radio" name="variant" checked={variantId === v.id} onChange={() => setVariantId(v.id)} className="accent-brand-600" />
                      {v.name}
                    </span>
                    <span className="text-black/60">{v.priceDelta === 0 ? "—" : `${v.priceDelta > 0 ? "+" : "−"}${bdt(Math.abs(v.priceDelta))}`}</span>
                  </label>
                ))}
              </div>
            </fieldset>
          )}

          {item.addons.length > 0 && (
            <fieldset className="mt-5">
              <legend className="label">Extras & add-ons · optional</legend>
              <div className="space-y-2">
                {item.addons.map((a) => (
                  <label key={a.id} className={`flex cursor-pointer items-center justify-between rounded-xl border p-3 text-sm ${addonIds.includes(a.id) ? "border-brand-500 bg-brand-50" : "border-black/10"}`}>
                    <span className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={addonIds.includes(a.id)}
                        onChange={(e) => setAddonIds((s) => (e.target.checked ? [...s, a.id] : s.filter((x) => x !== a.id)))}
                        className="accent-brand-600"
                      />
                      {a.name}
                    </span>
                    <span className="text-black/60">{a.price ? `+${bdt(a.price)}` : "Free"}</span>
                  </label>
                ))}
              </div>
            </fieldset>
          )}

          <label className="label mt-5" htmlFor="note">Special instructions</label>
          <textarea id="note" value={note} onChange={(e) => setNote(e.target.value.slice(0, 200))} rows={2} className="input" placeholder="e.g. less spicy, no ice" />

          {conflict ? (
            <div className="mt-5 rounded-2xl bg-saffron-50 p-4 text-sm">
              <p className="font-semibold">Start a new order?</p>
              <p className="mt-1 text-black/65">
                Your cart has items from <b>{cart.restaurant?.name}</b>. Orders can only contain food from one restaurant. Clear your cart to add this item.
              </p>
              <div className="mt-3 flex gap-2">
                <button className="btn-primary" onClick={() => { cart.replaceWith(restaurant, [{ ...line, key: lineKey(line) }]); onClose(); }}>
                  Clear cart & add
                </button>
                <button className="btn-ghost" onClick={() => setConflict(false)}>Keep current cart</button>
              </div>
            </div>
          ) : (
            <div className="mt-5 flex items-center gap-3">
              <div className="flex items-center rounded-full ring-1 ring-black/10">
                <button className="h-10 w-10 text-lg" onClick={() => setQty((q) => Math.max(1, q - 1))} aria-label="Decrease">−</button>
                <span className="w-8 text-center font-semibold">{qty}</span>
                <button className="h-10 w-10 text-lg" onClick={() => setQty((q) => Math.min(50, q + 1))} aria-label="Increase">+</button>
              </div>
              <button onClick={add} className="btn-primary flex-1 justify-between !py-3">
                <span>Add to cart</span>
                <span>{bdt(unit * qty)}</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
