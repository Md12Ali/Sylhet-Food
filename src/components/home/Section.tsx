import Link from "next/link";

export function Section({ id, title, subtitle, href, children, className = "" }: { id?: string; title: string; subtitle?: string; href?: string; children: React.ReactNode; className?: string }) {
  return (
    <section id={id} className={`container-x mt-16 ${className}`}>
      <div className="mb-5 flex items-end justify-between gap-4">
        <div>
          <h2 className="section-title">{title}</h2>
          {subtitle && <p className="mt-1 text-sm text-black/55">{subtitle}</p>}
        </div>
        {href && (
          <Link href={href} className="shrink-0 text-sm font-semibold text-brand-700 hover:underline">
            View all →
          </Link>
        )}
      </div>
      {children}
    </section>
  );
}

export function Empty({ children }: { children: React.ReactNode }) {
  return <div className="rounded-2xl border border-dashed border-black/15 p-8 text-center text-sm text-black/50">{children}</div>;
}
