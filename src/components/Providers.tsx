"use client";

import { createContext, useContext } from "react";
import type { Locale } from "@/lib/i18n";
import { CartProvider } from "./cart/CartContext";
import { LocationProvider } from "./LocationContext";

const LocaleContext = createContext<Locale>("en");
export const useLocale = () => useContext(LocaleContext);

export function Providers({ locale, children }: { locale: Locale; children: React.ReactNode }) {
  return (
    <LocaleContext.Provider value={locale}>
      <LocationProvider>
        <CartProvider>{children}</CartProvider>
      </LocationProvider>
    </LocaleContext.Provider>
  );
}
