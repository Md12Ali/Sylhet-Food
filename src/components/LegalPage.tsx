import { Shell } from "./Shell";

export function LegalPage({ title, updated, children }: { title: string; updated: string; children: React.ReactNode }) {
  return (
    <Shell>
      <article className="container-x max-w-3xl py-10 [&_h2]:mt-8 [&_h2]:text-lg [&_h2]:font-bold [&_li]:ml-5 [&_li]:list-disc [&_p]:mt-3 [&_p]:text-black/70 [&_ul]:mt-2 [&_ul]:space-y-1 [&_ul]:text-black/70">
        <h1 className="section-title">{title}</h1>
        <p className="!mt-1 text-xs !text-black/40">Last updated {updated} · Draft for legal review before commercial launch</p>
        {children}
      </article>
    </Shell>
  );
}
