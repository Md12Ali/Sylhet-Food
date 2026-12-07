import "server-only";
import { cookies } from "next/headers";
import type { Locale } from "./i18n";

export function getLocale(): Locale {
  return cookies().get("sf_lang")?.value === "bn" ? "bn" : "en";
}
