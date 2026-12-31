import { languageDefaults } from "@/i18n/locales";
import type { ContentLocale } from "@/types/session";

export function contentLocaleForUiLanguage(language: string | null | undefined): ContentLocale {
  return languageDefaults(language).contentLocale as ContentLocale;
}
