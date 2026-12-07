"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/client";

export function AssignRider({ orderId, riders }: { orderId: string; riders: { id: string; label: string }[] }) {
  const [riderId, setRiderId] = useState("");
  const router = useRouter();
  return (
    <form
      className="flex gap-1"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!riderId) return;
        try {
          await api(`/api/admin/orders/${orderId}`, { body: { action: "assign", riderId } });
          router.refresh();
        } catch (err) {
          alert(err instanceof Error ? err.message : "Failed");
        }
      }}
    >
      <select className="input !w-auto !py-1 text-xs" value={riderId} onChange={(e) => setRiderId(e.target.value)} aria-label="Rider">
        <option value="">Assign rider…</option>
        {riders.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}
      </select>
      <button className="btn-primary btn-sm" disabled={!riderId}>Assign</button>
    </form>
  );
}
