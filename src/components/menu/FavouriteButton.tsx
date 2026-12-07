"use client";

import { useState } from "react";
import { api } from "@/lib/client";

export function FavouriteButton({ restaurantId, initial }: { restaurantId: string; initial: boolean }) {
  const [fav, setFav] = useState(initial);
  return (
    <button
      className="btn-ghost"
      onClick={async () => {
        const r = await api<{ favourite: boolean }>("/api/favourites", { body: { restaurantId } });
        setFav(r.favourite);
      }}
      aria-pressed={fav}
    >
      {fav ? "♥ Saved" : "♡ Save"}
    </button>
  );
}
