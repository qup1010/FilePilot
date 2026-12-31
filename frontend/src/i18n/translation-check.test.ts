import { describe, expect, it } from "vitest";

import { validateLocalePair } from "../../scripts/check-translations.mjs";

describe("translation resource validation", () => {
  it("checks French forms and every placeholder, and accepts a fourth language", () => {
    const en = { items_one: "{{count}} item", items_other: "{{count}} items" };
    const fr = { items_one: "{{count}} élément", items_other: "{{count}} éléments" };
    expect(validateLocalePair(en, fr, "fr")).toContain('fr: items is missing required plural category "many"');
    expect(validateLocalePair(en, { ...fr, items_many: "{{n}} éléments" }, "fr"))
      .toContain("items (many): interpolation parameters differ between en and fr");
    expect(validateLocalePair(en, { ...fr, items_many: fr.items_other }, "fr")).toEqual([]);
    expect(validateLocalePair(en, { items_other: "{{count}} 件" }, "ja")).toEqual([]);
    expect(validateLocalePair({ a: "Ready" }, { a: " " }, "fr")).toContain("fr: a is empty");
  });

  it("accepts locale-specific English and Chinese plural categories", () => {
    const errors = validateLocalePair(
      {
        fileCount_zero: "No files",
        fileCount_one: "{{count}} file",
        fileCount_other: "{{count}} files",
      },
      {
        fileCount_zero: "没有文件",
        fileCount_other: "{{count}} 个文件",
      },
    );

    expect(errors).toEqual([]);
  });

  it("reports missing keys, invalid Chinese plural categories, and parameter mismatches", () => {
    const errors = validateLocalePair(
      {
        fileCount_one: "{{count}} file",
        fileCount_other: "{{count}} files",
        ready: "Ready",
      },
      {
        fileCount_one: "{{total}} 个文件",
        fileCount_other: "{{total}} 个文件",
      },
    );

    expect(errors).toContain('zh-CN: fileCount uses unsupported plural category "one"');
    expect(errors).toContain("fileCount (one): interpolation parameters differ between en and zh-CN");
    expect(errors).toContain("fileCount (other): interpolation parameters differ between en and zh-CN");
    expect(errors).toContain("zh-CN: missing translation for ready");
  });
});
