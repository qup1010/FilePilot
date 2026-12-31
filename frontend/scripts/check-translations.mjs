import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const SCRIPT_DIRECTORY = path.dirname(fileURLToPath(import.meta.url));
const FRONTEND_DIRECTORY = path.resolve(SCRIPT_DIRECTORY, "..");
const PLURAL_SUFFIX = /_(zero|one|two|few|many|other)$/u;
const PLACEHOLDER = /\{\{\s*-?\s*([\w.-]+)(?:\s*,\s*[^{}]*)?\s*\}\}/gu;
const DIAGNOSTIC_MAPS = [
  { file: "src/lib/user-facing-copy.ts", name: "REQUEST_ERROR_COPY_KEYS", prefix: "diagnostics.http." },
  { file: "src/lib/user-facing-copy.ts", name: "NATIVE_COMMAND_COPY_KEYS", prefix: "" },
  { file: "src/lib/user-facing-copy.ts", name: "codeKeys", prefix: "diagnostics.sessionErrors." },
  { file: "src/lib/user-facing-copy.ts", name: "stageKeys", prefix: "diagnostics.sessionErrors." },
  { file: "src/lib/scanner-progress-view.ts", name: "messageKeys", prefix: "" },
  { file: "src/components/workspace/completion-view.tsx", name: "codeKeys", prefix: "" },
  { file: "src/i18n/diagnostics.ts", name: "SETTINGS_TEST_ERROR_KEYS", prefix: "diagnostics.settingsTests.errors." },
  { file: "src/i18n/diagnostics.ts", name: "SETTINGS_TEST_ISSUE_KEYS", prefix: "diagnostics.settingsTests.issues." },
];

const DYNAMIC_DIAGNOSTIC_KEYS = [
  "diagnostics.settingsTests.success.text",
  "diagnostics.settingsTests.success.vision",
  "diagnostics.settingsTests.success.icon_image",
  "diagnostics.settingsTests.errors.incompleteTextConfig",
  "diagnostics.settingsTests.errors.incompleteVisionConfig",
  "diagnostics.settingsTests.errors.incompleteIconConfig",
  "diagnostics.settingsTests.errors.requestFailed",
  "diagnostics.settingsTests.issues.default",
];

function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function flattenResource(value, prefix = "", entries = [], errors = [], locale = "resource") {
  if (typeof value === "string") {
    if (!prefix) errors.push(`${locale}: translation keys cannot be empty`);
    else if (!value.trim()) errors.push(`${locale}: ${prefix} is empty`);
    else entries.push([prefix, value]);
    return { entries, errors };
  }

  if (!isRecord(value)) {
    errors.push(`${locale}: ${prefix || "<root>"} must contain a string or an object`);
    return { entries, errors };
  }

  for (const [key, child] of Object.entries(value)) {
    const childPath = prefix ? `${prefix}.${key}` : key;
    flattenResource(child, childPath, entries, errors, locale);
  }
  return { entries, errors };
}

function groupResourceEntries(entries) {
  const groups = new Map();
  for (const [fullKey, value] of entries) {
    const parts = fullKey.split(".");
    const leaf = parts.at(-1);
    const suffix = leaf.match(PLURAL_SUFFIX);
    const category = suffix?.[1] ?? "base";
    if (suffix) parts[parts.length - 1] = leaf.slice(0, -suffix[0].length);
    const key = parts.join(".");
    const group = groups.get(key) ?? [];
    group.push({ category, fullKey, value });
    groups.set(key, group);
  }
  return groups;
}

function placeholderNames(value) {
  return [...value.matchAll(PLACEHOLDER)].map((match) => match[1]).sort();
}

function sameValues(left, right) {
  return left.length === right.length && left.every((value, index) => value === right[index]);
}

function validateCategories(key, entries, locale, required, errors) {
  const categories = new Set(entries.map(({ category }) => category));
  if (categories.size !== entries.length) errors.push(`${locale}: ${key} contains duplicate plural categories`);
  if (categories.has("base") && categories.size > 1) {
    errors.push(`${locale}: ${key} mixes a base key with plural-suffixed keys`);
  }
  // A single unsuffixed entry is equivalent to "other" in single-form languages.
  if (categories.delete("base")) categories.add("other");
  for (const category of categories) {
    if (category !== "zero" && !required.includes(category)) {
      errors.push(`${locale}: ${key} uses unsupported plural category "${category}"`);
    }
  }
  for (const category of required) {
    if (!categories.has(category)) errors.push(`${locale}: ${key} is missing required plural category "${category}"`);
  }
}

export function validateLocalePair(english, target, locale = "zh-CN") {
  const errors = [];
  const source = groupResourceEntries(flattenResource(english, "", [], errors, "en").entries);
  const translated = groupResourceEntries(flattenResource(target, "", [], errors, locale).entries);
  const sourceForms = new Intl.PluralRules("en").resolvedOptions().pluralCategories;
  const targetForms = new Intl.PluralRules(locale).resolvedOptions().pluralCategories;

  for (const key of new Set([...source.keys(), ...translated.keys()])) {
    const originals = source.get(key);
    const entries = translated.get(key);
    if (!originals || !entries) {
      errors.push(`${originals ? locale : "en"}: missing translation for ${key}`);
      continue;
    }
    const plural = [...originals, ...entries].some(({ category }) => category !== "base");
    if (plural) {
      validateCategories(key, originals, "en", sourceForms, errors);
      validateCategories(key, entries, locale, targetForms, errors);
    } else if (originals.length !== 1 || entries.length !== 1) {
      errors.push(`${key}: duplicate base translation entries`);
    }
    const categories = new Set([...originals, ...entries].map(({ category }) => category));
    for (const category of categories) {
      if (category === "zero" && !targetForms.includes("zero") &&
          !entries.some((entry) => entry.category === "zero")) continue;
      const select = (forms) => forms.find((entry) => entry.category === category)
        ?? forms.find((entry) => entry.category === "other" || entry.category === "base");
      const original = select(originals);
      const translation = select(entries);
      if (original && translation && !sameValues(placeholderNames(original.value), placeholderNames(translation.value))) {
        const label = plural ? `${key} (${category})` : key;
        errors.push(`${label}: interpolation parameters differ between en and ${locale}`);
      }
    }
  }
  return errors;
}

function readLocaleFile(locale) {
  const file = path.join(FRONTEND_DIRECTORY, "src", "i18n", "resources", locale, "common.json");
  const buffer = fs.readFileSync(file);
  if (buffer.length >= 3 && buffer[0] === 0xef && buffer[1] === 0xbb && buffer[2] === 0xbf) {
    throw new Error(`${path.relative(FRONTEND_DIRECTORY, file)} has a UTF-8 BOM`);
  }

  let text;
  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(buffer);
  } catch {
    throw new Error(`${path.relative(FRONTEND_DIRECTORY, file)} is not valid UTF-8`);
  }

  try {
    return JSON.parse(text);
  } catch (error) {
    throw new Error(`${path.relative(FRONTEND_DIRECTORY, file)} is not valid JSON: ${error.message}`);
  }
}

function readStringMap(file, name) {
  const source = fs.readFileSync(path.join(FRONTEND_DIRECTORY, file), "utf8");
  const sourceFile = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true);
  let declaration;
  function visit(node) {
    if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.name.text === name) {
      declaration = node;
    }
    ts.forEachChild(node, visit);
  }
  visit(sourceFile);

  if (!declaration || !declaration.initializer || !ts.isObjectLiteralExpression(declaration.initializer)) {
    throw new Error(`${file}: could not find a static object map named ${name}`);
  }

  const values = [];
  for (const property of declaration.initializer.properties) {
    if (!ts.isPropertyAssignment(property) || !ts.isStringLiteralLike(property.initializer)) {
      throw new Error(`${file}: ${name} must contain only static string values`);
    }
    values.push(property.initializer.text);
  }
  return values;
}

function validateDiagnosticMappings(groups, errors) {
  const translationKeys = new Set(groups.keys());
  for (const mapping of DIAGNOSTIC_MAPS) {
    let values;
    try {
      values = readStringMap(mapping.file, mapping.name);
    } catch (error) {
      errors.push(error.message);
      continue;
    }
    for (const value of values) {
      const key = `${mapping.prefix}${value}`;
      if (!translationKeys.has(key)) {
        errors.push(`${mapping.file}: diagnostic mapping ${mapping.name} references missing translation key ${key}`);
      }
    }
  }

  for (const key of DYNAMIC_DIAGNOSTIC_KEYS) {
    if (!translationKeys.has(key)) errors.push(`diagnostic code path references missing translation key ${key}`);
  }
}

export function checkTranslations() {
  const errors = [];
  try {
    const registry = JSON.parse(fs.readFileSync(path.join(FRONTEND_DIRECTORY, "src/i18n/languages.json"), "utf8"));
    const english = readLocaleFile("en");
    validateDiagnosticMappings(groupResourceEntries(flattenResource(english).entries), errors);
    for (const required of ["en", "zh-CN"]) {
      if (!Object.hasOwn(registry, required)) errors.push(`Missing required locale: ${required}`);
    }
    for (const [locale, metadata] of Object.entries(registry)) {
      if (locale === "system" || !Intl.PluralRules.supportedLocalesOf(locale).length ||
          !metadata.name?.trim() || !Array.isArray(metadata.aliases) ||
          !["en", "zh-CN"].includes(metadata.contentLocale) || !["en", "zh"].includes(metadata.folderLanguage)) {
        errors.push(`Invalid language registration: ${locale}`);
        continue;
      }
      if (locale !== "en") errors.push(...validateLocalePair(english, readLocaleFile(locale), locale));
    }
  } catch (error) {
    errors.push(error.message);
  }
  return errors;
}

const isMainModule = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMainModule) {
  const errors = checkTranslations();
  if (errors.length) {
    console.error(`Translation resource check failed with ${errors.length} issue(s):`);
    for (const error of errors) console.error(`- ${error}`);
    process.exitCode = 1;
  } else {
    console.log("Translation resources passed: keys, plural categories, interpolation parameters, diagnostic mappings, and UTF-8 encoding are valid.");
  }
}
