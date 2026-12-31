import languages from "./languages.json";

export type ResolvedUiLocale = keyof typeof languages;
export type UiLanguagePreference = "system" | ResolvedUiLocale;
export const UI_LOCALES = Object.keys(languages) as ResolvedUiLocale[];
export const UI_LANGUAGES = languages;

function matchLocale(language: string): ResolvedUiLocale | undefined {
  const tag = language.trim().toLowerCase().replaceAll("_", "-");
  return UI_LOCALES.find((locale) => locale.toLowerCase() === tag)
    ?? UI_LOCALES.find((locale) => languages[locale].aliases.some(
      (alias) => tag === alias || tag.startsWith(`${alias}-`),
    ));
}

export function languageDefaults(language?: string | null) {
  return languages[matchLocale(language ?? "") ?? "zh-CN"];
}

export const UI_LANGUAGE_STORAGE_KEY = "filepilot-ui-language";
export const DEFAULT_UI_LANGUAGE: UiLanguagePreference = "system";

export function isUiLanguagePreference(value: unknown): value is UiLanguagePreference {
  return value === "system" || (typeof value === "string" && Object.hasOwn(languages, value));
}

export function resolveSystemUiLocale(languages?: readonly string[] | null): ResolvedUiLocale {
  const preferences = languages?.length
    ? languages
    : typeof navigator === "undefined"
      ? []
      : navigator.languages?.length
        ? navigator.languages
        : [navigator.language];

  for (const language of preferences) {
    const locale = matchLocale(language);
    if (locale) return locale;
  }
  return "en";
}

export function resolveUiLocale(preference: UiLanguagePreference, languages?: readonly string[] | null): ResolvedUiLocale {
  return preference === "system" ? resolveSystemUiLocale(languages) : preference;
}

export function normalizeSavedUiLanguage(value: unknown): UiLanguagePreference {
  return isUiLanguagePreference(value) ? value : DEFAULT_UI_LANGUAGE;
}
