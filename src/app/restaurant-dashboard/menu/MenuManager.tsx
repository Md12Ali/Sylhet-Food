"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/client";

interface Item {
  id?: string;
  name: string;
  nameBn: string;
  description: string;
  imageUrl: string;
  price: number;
  discountPrice: number | null;
  sectionId: string | null;
  categoryId: string | null;
  prepTimeMins: number;
  isAvailable: boolean;
  variants: { name: string; priceDelta: number; isDefault: boolean }[];
  addons: { name: string; price: number }[];
}

const blank: Item = { name: "", nameBn: "", description: "", imageUrl: "", price: 0, discountPrice: null, sectionId: null, categoryId: null, prepTimeMins: 15, isAvailable: true, variants: [], addons: [] };

export function MenuManager({ sections, categories, items }: { sections: { id: string; name: string }[]; categories: { id: string; name: string }[]; items: Item[] }) {
  const router = useRouter();
  const [editing, setEditing] = useState<Item | null>(null);
  const [section, setSection] = useState("");

  const toggle = async (i: Item) => {
    await api(`/api/restaurant/menu/${i.id}`, { method: "PATCH", body: { isAvailable: !i.isAvailable } });
    router.refresh();
  };

  return (
    <div className="mt-6 space-y-6">
      <div className="flex flex-wrap items-center gap-2">
        <button className="btn-primary" onClick={() => setEditing({ ...blank, sectionId: sections[0]?.id ?? null })}>+ Add item</button>
        <form
          className="flex gap-2"
          onSubmit={async (e) => {
            e.preventDefault();
            if (!section.trim()) return;
            await api("/api/restaurant/sections", { body: { name: section } });
            setSection("");
            router.refresh();
          }}
        >
          <input className="input !py-2" placeholder="New menu section, e.g. Burgers" value={section} onChange={(e) => setSection(e.target.value)} />
          <button className="btn-ghost">Add section</button>
        </form>
      </div>

      {[...sections, { id: null as string | null, name: "No section" }].map((s) => {
        const list = items.filter((i) => i.sectionId === s.id || (s.id === null && !sections.some((x) => x.id === i.sectionId)));
        if (!list.length && s.id === null) return null;
        return (
          <section key={s.id ?? "none"} className="card overflow-hidden">
            <h2 className="border-b border-black/5 px-4 py-3 font-bold">{s.name}</h2>
            <table className="table">
              <tbody>
                {list.map((i) => (
                  <tr key={i.id}>
                    <td className="w-full">
                      <p className="font-semibold">{i.name}</p>
                      <p className="text-xs text-black/50">{i.variants.length} options · {i.addons.length} add-ons · {i.prepTimeMins} min</p>
                    </td>
                    <td className="whitespace-nowrap">
                      ৳{i.discountPrice ?? i.price}
                      {i.discountPrice && <s className="ml-1 text-xs text-black/40">৳{i.price}</s>}
                    </td>
                    <td>
                      <button onClick={() => toggle(i)} className={`chip whitespace-nowrap ${i.isAvailable ? "!bg-brand-100 !text-brand-800" : "!bg-red-100 !text-red-700"}`}>
                        {i.isAvailable ? "Available" : "Sold out"}
                      </button>
                    </td>
                    <td><button className="btn-ghost btn-sm" onClick={() => setEditing(i)}>Edit</button></td>
                  </tr>
                ))}
                {!list.length && <tr><td className="text-sm text-black/40">No items yet</td></tr>}
              </tbody>
            </table>
          </section>
        );
      })}

      {editing && <ItemEditor item={editing} sections={sections} categories={categories} onClose={() => setEditing(null)} />}
    </div>
  );
}

function ItemEditor({ item, sections, categories, onClose }: { item: Item; sections: { id: string; name: string }[]; categories: { id: string; name: string }[]; onClose: () => void }) {
  const router = useRouter();
  const [f, setF] = useState<Item>(item);
  const [err, setErr] = useState("");
  const set = <K extends keyof Item>(k: K, v: Item[K]) => setF((x) => ({ ...x, [k]: v }));

  const save = async () => {
    setErr("");
    try {
      const body = { ...f, discountPrice: f.discountPrice || null, id: undefined };
      if (item.id) await api(`/api/restaurant/menu/${item.id}`, { method: "PATCH", body });
      else await api("/api/restaurant/menu", { body });
      router.refresh();
      onClose();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Save failed");
    }
  };

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/50 p-4" onClick={onClose}>
      <div className="max-h-[92vh] w-full max-w-2xl overflow-auto rounded-3xl bg-white p-6" onClick={(e) => e.stopPropagation()}>
        <h2 className="text-xl font-bold">{item.id ? "Edit item" : "New item"}</h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <div><label className="label">Name</label><input className="input" value={f.name} onChange={(e) => set("name", e.target.value)} /></div>
          <div><label className="label">Name (Bangla)</label><input className="input font-bn" value={f.nameBn} onChange={(e) => set("nameBn", e.target.value)} /></div>
          <div className="sm:col-span-2"><label className="label">Description</label><textarea className="input" rows={2} value={f.description} onChange={(e) => set("description", e.target.value)} /></div>
          <div className="sm:col-span-2"><label className="label">Image URL</label><input className="input" value={f.imageUrl} onChange={(e) => set("imageUrl", e.target.value)} placeholder="https://…" /></div>
          <div><label className="label">Price (৳)</label><input type="number" min={1} className="input" value={f.price || ""} onChange={(e) => set("price", Number(e.target.value))} /></div>
          <div><label className="label">Discounted price (৳)</label><input type="number" min={0} className="input" value={f.discountPrice ?? ""} onChange={(e) => set("discountPrice", e.target.value ? Number(e.target.value) : null)} /></div>
          <div>
            <label className="label">Menu section</label>
            <select className="input" value={f.sectionId ?? ""} onChange={(e) => set("sectionId", e.target.value || null)}>
              <option value="">—</option>
              {sections.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </div>
          <div>
            <label className="label">Food category (for search)</label>
            <select className="input" value={f.categoryId ?? ""} onChange={(e) => set("categoryId", e.target.value || null)}>
              <option value="">—</option>
              {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
          <div><label className="label">Preparation time (min)</label><input type="number" min={1} className="input" value={f.prepTimeMins} onChange={(e) => set("prepTimeMins", Number(e.target.value))} /></div>
          <label className="mt-6 flex items-center gap-2 text-sm"><input type="checkbox" checked={f.isAvailable} onChange={(e) => set("isAvailable", e.target.checked)} className="accent-brand-600" /> Available</label>
        </div>

        <h3 className="mt-6 font-semibold">Options / sizes <span className="text-xs font-normal text-black/45">(price added to base, e.g. Large +60)</span></h3>
        {f.variants.map((v, i) => (
          <div key={i} className="mt-2 flex gap-2">
            <input className="input" placeholder="Regular" value={v.name} onChange={(e) => set("variants", f.variants.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} />
            <input type="number" className="input !w-28" value={v.priceDelta} onChange={(e) => set("variants", f.variants.map((x, j) => (j === i ? { ...x, priceDelta: Number(e.target.value) } : x)))} />
            <label className="flex items-center gap-1 text-xs"><input type="radio" checked={v.isDefault} onChange={() => set("variants", f.variants.map((x, j) => ({ ...x, isDefault: j === i })))} />Default</label>
            <button className="text-red-600" onClick={() => set("variants", f.variants.filter((_, j) => j !== i))}>×</button>
          </div>
        ))}
        <button className="btn-ghost btn-sm mt-2" onClick={() => set("variants", [...f.variants, { name: "", priceDelta: 0, isDefault: f.variants.length === 0 }])}>+ Option</button>

        <h3 className="mt-6 font-semibold">Extras & add-ons <span className="text-xs font-normal text-black/45">(use ৳0 for “Remove onion” etc.)</span></h3>
        {f.addons.map((a, i) => (
          <div key={i} className="mt-2 flex gap-2">
            <input className="input" placeholder="Extra cheese" value={a.name} onChange={(e) => set("addons", f.addons.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} />
            <input type="number" min={0} className="input !w-28" value={a.price} onChange={(e) => set("addons", f.addons.map((x, j) => (j === i ? { ...x, price: Number(e.target.value) } : x)))} />
            <button className="text-red-600" onClick={() => set("addons", f.addons.filter((_, j) => j !== i))}>×</button>
          </div>
        ))}
        <button className="btn-ghost btn-sm mt-2" onClick={() => set("addons", [...f.addons, { name: "", price: 0 }])}>+ Add-on</button>

        {err && <p className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">{err}</p>}
        <div className="mt-6 flex justify-between">
          {item.id ? (
            <button
              className="btn-ghost text-red-600"
              onClick={async () => {
                if (!confirm("Delete this item?")) return;
                await api(`/api/restaurant/menu/${item.id}`, { method: "DELETE" });
                router.refresh();
                onClose();
              }}
            >
              Delete
            </button>
          ) : <span />}
          <div className="flex gap-2">
            <button className="btn-ghost" onClick={onClose}>Cancel</button>
            <button className="btn-primary" onClick={save}>Save item</button>
          </div>
        </div>
      </div>
    </div>
  );
}
