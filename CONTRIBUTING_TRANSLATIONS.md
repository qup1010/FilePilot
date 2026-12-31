# Translating FilePilot

The desktop app ships all translations offline. To add an interface language:

1. Add a locale to [languages.json](frontend/src/i18n/languages.json). Use a canonical BCP 47 tag, a native display name and lowercase aliases for regional variants. Exact tags win over aliases. Keep aliases unique. The special preference `system` is reserved.
2. Copy [the English resource](frontend/src/i18n/resources/en/common.json) to `frontend/src/i18n/resources/<locale>/common.json`. Save as UTF-8 without a BOM. Translate values only. Keep interpolation variables such as `{{count}}`, line breaks, markup, paths and command names intact.
3. Set `contentLocale` to `en` or `zh-CN` for AI output and `folderLanguage` to `en` or `zh` for automatic folder naming. Explicit folder preferences take priority. Explain these defaults in the translated settings. French currently uses English for both.
4. Check plural categories with `node -p "new Intl.PluralRules('fr').resolvedOptions().pluralCategories"`, substituting your locale. Supply each required suffix, even when two forms have identical text. Use `_zero` for special zero wording if needed.
5. From `frontend/`, run `npm run check:i18n`, `npm run typecheck`, `npm test` and `npm run build`. From the repository root run `python -m pytest tests/test_settings_service.py tests/test_api_config.py`. Rebuild the bundled backend when shipping registry changes.

Test selection, saving, reopening and system detection. Check narrow windows, confirmations, long file paths, error messages and counts such as 0, 1, 2 and 1,000,000. English is the fallback for missing strings and unmatched system languages. Report wording issues with the key, suggested translation and a screenshot without private data.

## French terminology

Use *vous* for instructions and infinitives for actions. Prefer *Ranger*, *dossier*, *règle*, *stratégie*, *aperçu* and *Annuler*. Keep FilePilot and provider names unchanged. Distinguish moving files from deleting them, and previewing a plan from applying it.
