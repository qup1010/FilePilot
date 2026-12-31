import { describe, expect, it } from "vitest";

import { contentLocaleForUiLanguage } from "./content-locale";

describe("contentLocaleForUiLanguage", () => {
  it("maps UI languages to supported AI content languages", () => {
    expect(contentLocaleForUiLanguage("fr-CA")).toBe("en");
    expect(contentLocaleForUiLanguage("en")).toBe("en");
    expect(contentLocaleForUiLanguage("en-US")).toBe("en");
    expect(contentLocaleForUiLanguage("zh-CN")).toBe("zh-CN");
    expect(contentLocaleForUiLanguage(undefined)).toBe("zh-CN");
  });
});
