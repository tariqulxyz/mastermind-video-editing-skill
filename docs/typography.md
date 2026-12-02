# Bangla and English typography

| Role | Latin | Bangla | Source |
|---|---|---|---|
| Headline | Inter 700/800 | Anek Bangla 700/800 (brand `banglaHeading`) | @fontsource, OFL 1.1 |
| Body / labels | Inter 400/500 | Hind Siliguri 400/500/700 (brand `bangla`) | @fontsource, OFL 1.1 |
| Fallback | — | Noto Sans Bengali 400/700 | @fontsource, OFL 1.1 |

Fonts are bundled in `node_modules`, so renders need no network. `src/lib/fonts.ts` blocks rendering until every face has loaded, including the Bengali subset.

## Rules

1. **Font stack order:** Latin first, then Bangla. Mixed lines such as "Web Development শিখুন" pick the right face for each glyph automatically.
2. **Animate by word.** `KineticText` splits on spaces only. Splitting by character breaks conjuncts (ক্ষ, ন্ত্র) and detaches vowel signs.
3. **Line-height:** Bangla headings 1.3 and body 1.45. Latin headings 1.08 and body 1.35. `textStyle()` applies these.
4. **No negative letter-spacing on Bangla.** Latin headings may use −0.02em.
5. **Masks:** mask reveals pad ±0.14em so matras and descenders aren't clipped. Keep that padding in new mask effects.
6. **Digits:** use `toBanglaDigits()` only when the approved copy uses Bangla numerals. Don't mix numeral systems in one line.
7. **Exact wording:** never "fix" the user's Bangla or English copy without asking.
8. **Check:** every QC run renders `TypeSpecimen-<brand>.png` (only that brand with `--brand`, otherwise all brands). Inspect it after any font or brand change.

This library loads Anek Bangla and Hind Siliguri from local `@fontsource` packages instead of `@remotion/google-fonts`, so renders need no network access.
