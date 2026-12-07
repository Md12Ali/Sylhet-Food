"use client";

import { useState } from "react";

/** Image with graceful fallback (brand gradient) if the remote photo fails to load. */
export function SafeImg({ src, alt, className = "" }: { src?: string | null; alt: string; className?: string }) {
  const [failed, setFailed] = useState(false);
  if (!src || failed)
    return (
      <div className={`flex items-center justify-center bg-gradient-to-br from-brand-100 via-saffron-50 to-brand-50 text-3xl ${className}`} aria-label={alt}>
        🍽️
      </div>
    );
  return <img src={src} alt={alt} className={`object-cover ${className}`} loading="lazy" onError={() => setFailed(true)} />;
}
