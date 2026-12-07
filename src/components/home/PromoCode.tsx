"use client";

import { useState } from "react";

/** Click-to-copy coupon code. Falls back silently if the clipboard is unavailable. */
export function PromoCode({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard blocked (e.g. insecure context); the code is still visible to type manually.
    }
  }

  return (
    <button
      type="button"
      onClick={copy}
      aria-label={`Copy code ${code}`}
      className="group inline-flex items-center gap-2 rounded-xl bg-white/15 px-3 py-2 font-mono text-sm font-bold tracking-wider text-white ring-1 ring-white/30 transition hover:bg-white/25"
    >
      {code}
      <span className="rounded-md bg-white/20 px-1.5 py-0.5 font-sans text-[10px] font-semibold uppercase tracking-wide">
        {copied ? "Copied" : "Copy"}
      </span>
    </button>
  );
}
