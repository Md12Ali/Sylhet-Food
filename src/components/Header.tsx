import Link from "next/link";
import { Logo } from "./Logo";
import { CartButton, LanguageToggle, LocationSelector, UserMenu } from "./HeaderClient";
import { getClaims } from "@/lib/auth";
import { getLocale } from "@/lib/locale";
import { t } from "@/lib/i18n";

export async function Header() {
  const claims = await getClaims();
  const locale = getLocale();
  return (
    <header className="sticky top-0 z-40 border-b border-black/5 bg-white/85 backdrop-blur-md">
      <div className="container-x flex h-16 items-center gap-3">
        <Logo />
        <div className="hidden md:block">
          <LocationSelector />
        </div>
        <form action="/restaurants" className="ml-2 hidden flex-1 lg:block">
          <input name="q" placeholder={t(locale, "searchPlaceholder")} className="input !rounded-full !bg-black/[0.03]" aria-label="Search" />
        </form>
        <nav className="ml-auto flex items-center gap-1.5 sm:gap-2">
          <Link href="/restaurants" className="hidden rounded-full px-3 py-2 text-sm font-medium hover:bg-black/5 sm:block">{t(locale, "restaurants")}</Link>
          <Link href="/offers" className="hidden rounded-full px-3 py-2 text-sm font-medium hover:bg-black/5 sm:block">{t(locale, "offers")}</Link>
          <LanguageToggle />
          <CartButton />
          {claims ? (
            <UserMenu name={claims.name ?? "Account"} role={claims.role} />
          ) : (
            <Link href="/login" className="btn-primary">{t(locale, "login")}</Link>
          )}
        </nav>
      </div>
      <div className="container-x pb-2 md:hidden">
        <LocationSelector />
      </div>
    </header>
  );
}
