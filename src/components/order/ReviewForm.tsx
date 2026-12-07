"use client";

import { useState } from "react";
import { api } from "@/lib/client";

function Stars({ value, onChange, label }: { value: number; onChange: (n: number) => void; label: string }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-sm">{label}</span>
      <div className="flex gap-1" role="radiogroup" aria-label={label}>
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} type="button" onClick={() => onChange(n)} className={`text-2xl ${n <= value ? "text-saffron-500" : "text-black/15"}`} aria-label={`${n} stars`} aria-checked={n === value} role="radio">
            ★
          </button>
        ))}
      </div>
    </div>
  );
}

export function ReviewForm({ orderId, hasRider }: { orderId: string; hasRider: boolean }) {
  const [food, setFood] = useState(0);
  const [service, setService] = useState(0);
  const [delivery, setDelivery] = useState(0);
  const [rider, setRider] = useState(0);
  const [comment, setComment] = useState("");
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");
  if (done) return <div className="card p-5 text-sm text-brand-700">Thanks for your review! 🙏</div>;
  return (
    <form
      className="card space-y-3 p-5"
      onSubmit={async (e) => {
        e.preventDefault();
        try {
          await api(`/api/orders/${orderId}/review`, {
            body: { foodRating: food, serviceRating: service, deliveryRating: delivery || undefined, riderRating: rider || undefined, comment: comment || undefined },
          });
          setDone(true);
        } catch (err) {
          setError(err instanceof Error ? err.message : "Could not submit");
        }
      }}
    >
      <h2 className="font-semibold">Rate your order</h2>
      <Stars label="Food quality" value={food} onChange={setFood} />
      <Stars label="Restaurant service" value={service} onChange={setService} />
      <Stars label="Delivery experience" value={delivery} onChange={setDelivery} />
      {hasRider && <Stars label="Rider" value={rider} onChange={setRider} />}
      <textarea className="input" rows={3} placeholder="Tell others about your experience (optional)" value={comment} onChange={(e) => setComment(e.target.value)} maxLength={600} />
      {error && <p className="text-sm text-red-600">{error}</p>}
      <button className="btn-primary" disabled={!food || !service}>Submit review</button>
    </form>
  );
}
