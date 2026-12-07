import Link from "next/link";
import { Logo } from "../Logo";
import { LogoutButton } from "../HeaderClient";

export function DashShell({ title, nav, active, children, badge }: { title: string; nav: [string, string][]; active: string; children: React.ReactNode; badge?: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-[#f6f5f1] lg:grid lg:grid-cols-[240px_1fr]">
      <aside className="border-b border-black/5 bg-white lg:sticky lg:top-0 lg:h-screen lg:border-b-0 lg:border-r">
        <div className="flex items-center justify-between p-4 lg:block">
          <Logo />
          <p className="mt-1 hidden text-xs font-semibold uppercase tracking-widest text-black/40 lg:block">{title}</p>
        </div>
        <nav className="no-scrollbar flex gap-1 overflow-x-auto px-3 pb-3 lg:flex-col lg:overflow-visible">
          {nav.map(([href, label]) => (
            <Link key={href} href={href} className={`shrink-0 rounded-xl px-3 py-2 text-sm font-medium ${active === href ? "bg-brand-600 text-white" : "hover:bg-black/5"}`}>
              {label}
            </Link>
          ))}
          <Link href="/" className="shrink-0 rounded-xl px-3 py-2 text-sm text-black/50 hover:bg-black/5">← Customer site</Link>
          <div className="hidden lg:block"><LogoutButton /></div>
        </nav>
      </aside>
      <main className="p-4 sm:p-6 lg:p-8">
        {badge}
        {children}
      </main>
    </div>
  );
}

export function Stat({ label, value, hint }: { label: string; value: React.ReactNode; hint?: string }) {
  return (
    <div className="card p-4">
      <p className="text-xs font-semibold uppercase tracking-wide text-black/45">{label}</p>
      <p className="mt-1 text-2xl font-extrabold">{value}</p>
      {hint && <p className="text-xs text-black/45">{hint}</p>}
    </div>
  );
}
