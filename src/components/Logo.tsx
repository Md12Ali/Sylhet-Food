import Link from "next/link";

/** Original mark: a tea leaf folded into a delivery pin. */
export function Logo({ light = false }: { light?: boolean }) {
  return (
    <Link href="/" className="flex items-center gap-2" aria-label="Sylhet Food home">
      <svg width="34" height="34" viewBox="0 0 40 40" aria-hidden>
        <path d="M20 3C11 3 5 9.6 5 17.6 5 28 20 37 20 37s15-9 15-19.4C35 9.6 29 3 20 3z" fill="#05964f" />
        <path d="M13 21c0-6 4.5-10.5 12-11-0.5 7.5-5 12-11 12" fill="#ffad2e" />
        <path d="M14 22c3-3 6-5.5 10-8" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" fill="none" />
      </svg>
      <span className={`font-display text-xl font-extrabold tracking-tight ${light ? "text-white" : "text-ink"}`}>
        Sylhet<span className="text-brand-600">Food</span>
      </span>
    </Link>
  );
}
