"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/client";

export function MultipartForm({ url, children, submitLabel, successHref, successText }: { url: string; children: React.ReactNode; submitLabel: string; successHref: string; successText: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  if (done)
    return (
      <div className="rounded-2xl bg-brand-50 p-6 text-brand-800">
        <p className="text-lg font-semibold">Application received ✓</p>
        <p className="mt-1 text-sm">{successText}</p>
        <button className="btn-primary mt-4" onClick={() => { router.push(successHref); router.refresh(); }}>Continue</button>
      </div>
    );
  return (
    <form
      className="space-y-4"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setError("");
        try {
          await api(url, { form: new FormData(e.currentTarget) });
          setDone(true);
        } catch (err) {
          setError(err instanceof Error ? err.message : "Submission failed");
        } finally {
          setBusy(false);
        }
      }}
    >
      {children}
      {error && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700" role="alert">{error}</p>}
      <button className="btn-primary w-full !py-3" disabled={busy}>{busy ? "Uploading…" : submitLabel}</button>
    </form>
  );
}

export function Field({ label, name, type = "text", required = true, placeholder, defaultValue, hint }: { label: string; name: string; type?: string; required?: boolean; placeholder?: string; defaultValue?: string; hint?: string }) {
  return (
    <div>
      <label className="label" htmlFor={name}>{label}{!required && " (optional)"}</label>
      <input id={name} name={name} type={type} required={required} placeholder={placeholder} defaultValue={defaultValue} className="input" step={type === "number" ? "any" : undefined} />
      {hint && <p className="mt-1 text-xs text-black/45">{hint}</p>}
    </div>
  );
}

export function FileField({ label, name, required = true }: { label: string; name: string; required?: boolean }) {
  return (
    <div>
      <label className="label" htmlFor={name}>{label}{!required && " (optional)"}</label>
      <input id={name} name={name} type="file" required={required} accept="image/jpeg,image/png,image/webp,application/pdf" className="block w-full text-sm file:mr-3 file:rounded-full file:border-0 file:bg-brand-50 file:px-4 file:py-2 file:text-sm file:font-semibold file:text-brand-700" />
      <p className="mt-1 text-xs text-black/40">JPG, PNG, WEBP or PDF · max 5 MB · stored privately</p>
    </div>
  );
}
