"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/client";

const FIELDS: { name: string; label: string; required?: boolean; type?: string; hint?: string }[] = [
  { name: "name", label: "Restaurant name", required: true },
  { name: "ownerName", label: "Owner name", required: true },
  { name: "ownerPhone", label: "Owner phone (BD)", required: true, hint: "01XXXXXXXXX or +8801XXXXXXXXX" },
  { name: "phone", label: "Restaurant phone (BD)", required: true },
  { name: "email", label: "Email", required: true, type: "email" },
  { name: "address", label: "Full address", required: true },
  { name: "area", label: "Area", required: true, hint: "e.g. Zindabazar" },
  { name: "lat", label: "Latitude", required: true, hint: "Exact pin, e.g. 24.8998" },
  { name: "lng", label: "Longitude", required: true, hint: "Exact pin, e.g. 91.8717" },
  { name: "cuisines", label: "Cuisines", required: true, hint: "Comma separated, up to 8" },
  { name: "tradeLicenceNo", label: "Trade licence number", required: true },
  { name: "foodLicenceNo", label: "BFSA licence number", required: true },
  { name: "tinNo", label: "TIN (optional)" },
  { name: "bankDetails", label: "Bank / bKash payout details", required: true },
];

/** Admin adds a restaurant for a partner. It is created PENDING; documents are checked before approval. */
export function AddRestaurantForm() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setDone(null);
    const f = new FormData(e.currentTarget);
    const str = (k: string) => String(f.get(k) ?? "").trim();
    const num = (k: string) => Number(str(k));
    setBusy(true);
    try {
      await api("/api/admin/restaurants", {
        body: {
          name: str("name"),
          ownerName: str("ownerName"),
          ownerPhone: str("ownerPhone"),
          phone: str("phone"),
          email: str("email"),
          address: str("address"),
          area: str("area"),
          lat: num("lat"),
          lng: num("lng"),
          cuisines: str("cuisines").split(",").map((c) => c.trim()).filter(Boolean),
          tradeLicenceNo: str("tradeLicenceNo"),
          foodLicenceNo: str("foodLicenceNo"),
          tinNo: str("tinNo") || null,
          bankDetails: str("bankDetails"),
        },
      });
      setDone("Restaurant added as PENDING. Check its documents, then approve it.");
      (e.target as HTMLFormElement).reset();
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add the restaurant.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="card p-4">
      <button type="button" className="btn-primary btn-sm" onClick={() => setOpen(!open)}>
        {open ? "Close form" : "+ Add restaurant"}
      </button>
      {done && <p className="mt-3 text-sm text-green-700">{done}</p>}
      {open && (
        <form onSubmit={submit} className="mt-4 grid gap-3 sm:grid-cols-2">
          {FIELDS.map((f) => (
            <label key={f.name} className="text-sm">
              <span className="font-semibold">{f.label}{f.required ? " *" : ""}</span>
              <input name={f.name} type={f.type ?? "text"} step={f.name === "lat" || f.name === "lng" ? "any" : undefined} required={f.required} className="input mt-1 w-full" />
              {f.hint && <span className="block text-xs text-black/50">{f.hint}</span>}
            </label>
          ))}
          <div className="sm:col-span-2">
            {error && <p className="mb-2 text-sm text-red-600">{error}</p>}
            <button disabled={busy} className="btn-primary">{busy ? "Saving…" : "Save restaurant"}</button>
            <p className="mt-2 text-xs text-black/50">The restaurant stays hidden until you approve it. This form does not upload documents: check the trade licence and BFSA certificate offline before approving.</p>
          </div>
        </form>
      )}
    </div>
  );
}
