const FAQS = [
  { q: "Which areas do you deliver to?", a: "We currently deliver within Sylhet City. Choose your location — if we can't reach it yet, you'll see a message before you check out." },
  { q: "How do I pay?", a: "Pay Cash on Delivery, or pay online with bKash. Online payments are confirmed with bKash before your order is sent to the restaurant." },
  { q: "Can I order from more than one restaurant at once?", a: "Not yet — each order comes from a single restaurant so your food arrives fresh and together." },
  { q: "Can I cancel my order?", a: "Yes, free of charge until the restaurant accepts it. After that, contact support from your order page. Paid bKash orders that are cancelled are refunded to your bKash account." },
  { q: "How does delivery confirmation work?", a: "Your order page shows a 4-digit delivery code. Share it with the rider only when you have received your food." },
  { q: "How are delivery fees calculated?", a: "By distance from the restaurant to your location within our delivery zones. You always see the exact fee before you confirm." },
];

export function Faq() {
  return (
    <div className="mx-auto max-w-3xl divide-y divide-black/5 rounded-2xl bg-white ring-1 ring-black/5">
      {FAQS.map((f) => (
        <details key={f.q} className="group p-5">
          <summary className="flex cursor-pointer list-none items-center justify-between font-semibold">
            {f.q}
            <span className="ml-4 text-brand-600 transition group-open:rotate-45">＋</span>
          </summary>
          <p className="mt-3 text-sm leading-relaxed text-black/65">{f.a}</p>
        </details>
      ))}
    </div>
  );
}
