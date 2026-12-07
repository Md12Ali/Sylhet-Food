"use client";

/** fetch wrapper: JSON in/out, refreshes the session once on 401, surfaces server error messages. */
export async function api<T = unknown>(url: string, init: { method?: string; body?: unknown; form?: FormData } = {}): Promise<T> {
  const doFetch = () =>
    fetch(url, {
      method: init.method ?? (init.body || init.form ? "POST" : "GET"),
      headers: init.form ? undefined : { "Content-Type": "application/json" },
      body: init.form ?? (init.body !== undefined ? JSON.stringify(init.body) : undefined),
      credentials: "same-origin",
    });
  let res = await doFetch();
  if (res.status === 401) {
    const r = await fetch("/api/auth/refresh", { method: "POST", credentials: "same-origin" });
    if (r.ok) res = await doFetch();
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((data as { error?: string }).error ?? `Request failed (${res.status})`);
  return data as T;
}

export function bdt(poisha: number) {
  const hasFraction = Math.round(poisha) % 100 !== 0;
  return "৳" + (poisha / 100).toLocaleString("en-IN", { minimumFractionDigits: hasFraction ? 2 : 0, maximumFractionDigits: 2 });
}
