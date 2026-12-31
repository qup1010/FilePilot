import { describe, expect, it } from "vitest";

import i18n from "./instance";
import { UI_LOCALES } from "./locales";

describe("offline UI translations", () => {
  it.each(UI_LOCALES)("loads the registered %s resource without fallback", async (locale) => {
    await i18n.changeLanguage(locale);
    expect(i18n.resolvedLanguage).toBe(locale);
    expect(i18n.getResource(locale, "common", "navigation.settings")).toBeTruthy();
  });

  it("switches between three languages and falls back to English for a missing French key", async () => {
    for (const [locale, label] of [["zh-CN", "设置"], ["en", "Settings"], ["fr", "Paramètres"]]) {
      await i18n.changeLanguage(locale);
      expect(i18n.t("navigation.settings")).toBe(label);
    }
    const key = "navigation.settings";
    const original = i18n.getResource("fr", "common", key);
    try {
      i18n.addResource("fr", "common", key, "");
      expect(i18n.t(key)).toBe("Settings");
    } finally {
      i18n.addResource("fr", "common", key, original);
    }
  });
});
