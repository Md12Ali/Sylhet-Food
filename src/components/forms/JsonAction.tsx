"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/client";

/** Small button that POSTs JSON to an API and refreshes the page. Used across dashboards. */
export function JsonAction({
  url,
  body,
  label,
  className = "btn-ghost btn-sm",
  confirmText,
  prompt,
  method = "POST",
}: {
  url: string;
  body?: Record<string, unknown>;
  label: string;
  className?: string;
  confirmText?: string;
  /** ask for a text value (e.g. reason) and send it as body[prompt.field] */
  prompt?: { field: string; message: string; required?: boolean };
  method?: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  return (
    <button
      className={className}
      disabled={busy}
      onClick={async () => {
        if (confirmText && !confirm(confirmText)) return;
        let extra: Record<string, unknown> = {};
        if (prompt) {
          const v = window.prompt(prompt.message);
          if (v === null || (prompt.required && !v.trim())) return;
          extra = { [prompt.field]: v.trim() };
        }
        setBusy(true);
        try {
          await api(url, { method, body: { ...(body ?? {}), ...extra } });
          router.refresh();
        } catch (e) {
          alert(e instanceof Error ? e.message : "Action failed");
        } finally {
          setBusy(false);
        }
      }}
    >
      {busy ? "…" : label}
    </button>
  );
}

/** Generic JSON form: collects named inputs, converts numbers/checkboxes, POSTs, refreshes. */
export function JsonForm({
  url,
  method = "POST",
  children,
  submitLabel = "Save",
  className = "space-y-3",
  numberFields = [],
  boolFields = [],
  resetOnSuccess = false,
  onSuccessHref,
}: {
  url: string;
  method?: string;
  children: React.ReactNode;
  submitLabel?: string;
  className?: string;
  numberFields?: string[];
  boolFields?: string[];
  resetOnSuccess?: boolean;
  onSuccessHref?: string;
}) {
  const router = useRouter();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  return (
    <form
      className={className}
      onSubmit={async (e) => {
        e.preventDefault();
        const form = e.currentTarget;
        const fd = new FormData(form);
        const body: Record<string, unknown> = {};
        for (const [k, v] of fd.entries()) {
          if (typeof v !== "string") continue;
          if (numberFields.includes(k)) body[k] = v === "" ? null : Number(v);
          else body[k] = v === "" ? undefined : v;
        }
        for (const b of boolFields) body[b] = fd.get(b) === "on";
        setBusy(true);
        setMsg(null);
        try {
          await api(url, { method, body });
          setMsg({ ok: true, text: "Saved" });
          if (resetOnSuccess) form.reset();
          if (onSuccessHref) router.push(onSuccessHref);
          router.refresh();
        } catch (err) {
          setMsg({ ok: false, text: err instanceof Error ? err.message : "Failed" });
        } finally {
          setBusy(false);
        }
      }}
    >
      {children}
      <div className="flex items-center gap-3">
        <button className="btn-primary" disabled={busy}>{busy ? "Saving…" : submitLabel}</button>
        {msg && <span className={`text-sm ${msg.ok ? "text-brand-700" : "text-red-600"}`}>{msg.text}</span>}
      </div>
    </form>
  );
}
