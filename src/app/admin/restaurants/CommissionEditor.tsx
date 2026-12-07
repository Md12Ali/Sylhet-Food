"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/client";

export function CommissionEditor({ id, rate }: { id: string; rate: number }) {
  const [v, setV] = useState(String(rate));
  const router = useRouter();
  return (
    <form
      className="flex items-center gap-1"
      onSubmit={async (e) => {
        e.preventDefault();
        try {
          await api(`/api/admin/restaurants/${id}`, { body: { action: "update", commissionRate: Number(v) } });
          router.refresh();
        } catch (err) {
          alert(err instanceof Error ? err.message : "Failed");
        }
      }}
    >
      <label className="text-xs text-black/50">Commission %</label>
      <input className="input !w-20 !py-1" type="number" step="0.5" min={0} max={60} value={v} onChange={(e) => setV(e.target.value)} />
      {Number(v) !== rate && <button className="btn-primary btn-sm">Save</button>}
    </form>
  );
}
