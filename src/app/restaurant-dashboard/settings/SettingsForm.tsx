"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/client";
import { DAY_NAMES } from "@/lib/core/hours";

interface S {
  isPaused: boolean;
  prepTimeMins: number;
  minOrder: number;
  description: string;
  logoUrl: string;
  coverUrl: string;
  hours: { dayOfWeek: number; opens: string; closes: string; closed: boolean }[];
}

export function SettingsForm({ initial, deliveryMode, commissionRate }: { initial: S; deliveryMode: string; commissionRate: number }) {
  const router = useRouter();
  const [s, setS] = useState(initial);
  const [msg, setMsg] = useState("");
  const save = async (patch?: Partial<S>) => {
    const body = { ...s, ...patch };
    try {
      await api("/api/restaurant/settings", { method: "PATCH", body });
      setS(body);
      setMsg("Saved ✓");
      router.refresh();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Failed");
    }
  };
  return (
    <div className="card space-y-5 p-5">
      <div className="flex items-center justify-between rounded-2xl bg-black/[0.03] p-4">
        <div>
          <p className="font-semibold">{s.isPaused ? "Orders paused" : "Accepting orders"}</p>
          <p className="text-xs text-black/50">Temporarily stop new orders when the kitchen is busy.</p>
        </div>
        <button className={s.isPaused ? "btn-primary" : "btn-danger"} onClick={() => save({ isPaused: !s.isPaused })}>
          {s.isPaused ? "Resume orders" : "Pause orders"}
        </button>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div><label className="label">Default prep time (min)</label><input type="number" className="input" value={s.prepTimeMins} onChange={(e) => setS({ ...s, prepTimeMins: Number(e.target.value) })} /></div>
        <div><label className="label">Minimum order (৳)</label><input type="number" className="input" value={s.minOrder} onChange={(e) => setS({ ...s, minOrder: Number(e.target.value) })} /></div>
        <div className="sm:col-span-2"><label className="label">Description</label><textarea className="input" rows={2} value={s.description} onChange={(e) => setS({ ...s, description: e.target.value })} /></div>
        <div><label className="label">Logo URL</label><input className="input" value={s.logoUrl} onChange={(e) => setS({ ...s, logoUrl: e.target.value })} /></div>
        <div><label className="label">Cover URL</label><input className="input" value={s.coverUrl} onChange={(e) => setS({ ...s, coverUrl: e.target.value })} /></div>
      </div>
      <div>
        <p className="label">Opening hours (Asia/Dhaka)</p>
        <div className="space-y-2">
          {s.hours.map((h, i) => (
            <div key={h.dayOfWeek} className="flex items-center gap-2 text-sm">
              <span className="w-24">{DAY_NAMES[h.dayOfWeek]}</span>
              <input type="time" disabled={h.closed} className="input !w-auto !py-1.5" value={h.opens} onChange={(e) => setS({ ...s, hours: s.hours.map((x, j) => (j === i ? { ...x, opens: e.target.value } : x)) })} />
              <span>–</span>
              <input type="time" disabled={h.closed} className="input !w-auto !py-1.5" value={h.closes} onChange={(e) => setS({ ...s, hours: s.hours.map((x, j) => (j === i ? { ...x, closes: e.target.value } : x)) })} />
              <label className="flex items-center gap-1 text-xs"><input type="checkbox" checked={h.closed} onChange={(e) => setS({ ...s, hours: s.hours.map((x, j) => (j === i ? { ...x, closed: e.target.checked } : x)) })} /> Closed</label>
            </div>
          ))}
        </div>
      </div>
      <p className="text-xs text-black/50">Delivery: {deliveryMode === "PLATFORM" ? "Sylhet Food riders" : "your own delivery staff"} · Commission {commissionRate}% (set by contract — contact us to change).</p>
      <div className="flex items-center gap-3">
        <button className="btn-primary" onClick={() => save()}>Save settings</button>
        {msg && <span className="text-sm text-brand-700">{msg}</span>}
      </div>
    </div>
  );
}
