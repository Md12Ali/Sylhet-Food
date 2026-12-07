import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans, Hind_Siliguri, Fraunces } from "next/font/google";
import "./globals.css";
import { Providers } from "@/components/Providers";
import { getLocale } from "@/lib/locale";

const sans = Plus_Jakarta_Sans({ subsets: ["latin"], variable: "--font-sans", display: "swap" });
const display = Fraunces({ subsets: ["latin"], variable: "--font-display", display: "swap", weight: ["600", "800"] });
const bn = Hind_Siliguri({ subsets: ["bengali", "latin"], variable: "--font-bn", weight: ["400", "600", "700"], display: "swap" });

export const metadata: Metadata = {
  title: { default: "Sylhet Food — Good Food. Fast Delivery.", template: "%s · Sylhet Food" },
  description: "Order from the best local restaurants across Sylhet and get it delivered to your doorstep. Cash on Delivery and bKash.",
  applicationName: "Sylhet Food",
};

export const viewport: Viewport = { themeColor: "#05964f", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const locale = getLocale();
  return (
    <html lang={locale} className={`${sans.variable} ${display.variable} ${bn.variable}`}>
      <body className="min-h-screen font-sans">
        <Providers locale={locale}>{children}</Providers>
      </body>
    </html>
  );
}
