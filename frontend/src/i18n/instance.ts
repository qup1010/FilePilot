import i18n from "i18next";
import { initReactI18next } from "react-i18next";

import { UI_LOCALES } from "./locales";

// Webpack bundles the matching local JSON files synchronously for offline startup.
const resources = Object.fromEntries(UI_LOCALES.map((locale) => [
  locale, { common: require(`./resources/${locale}/common.json`) },
]));

void i18n.use(initReactI18next).init({
  resources,
  lng: "zh-CN",
  fallbackLng: "en",
  defaultNS: "common",
  interpolation: { escapeValue: false },
  returnNull: false,
  returnEmptyString: false,
});

export default i18n;
