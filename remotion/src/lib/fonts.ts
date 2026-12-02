// Fonts are bundled locally from @fontsource (SIL OFL 1.1), so renders work
// offline and never depend on a font CDN.
import "@fontsource/inter/400.css";
import "@fontsource/inter/500.css";
import "@fontsource/inter/700.css";
import "@fontsource/inter/800.css";
import "@fontsource/hind-siliguri/400.css";
import "@fontsource/hind-siliguri/500.css";
import "@fontsource/hind-siliguri/700.css";
import "@fontsource/anek-bangla/500.css";
import "@fontsource/anek-bangla/700.css";
import "@fontsource/anek-bangla/800.css";
import "@fontsource/noto-sans-bengali/400.css";
import "@fontsource/noto-sans-bengali/700.css";
import type { CSSProperties } from "react";
import { cancelRender, continueRender, delayRender } from "remotion";
import type { Brand } from "./brand";

const BANGLA_RE = /[ঀ-৿]/;
export const hasBangla = (text: string): boolean => BANGLA_RE.test(text);

const BN_DIGITS = ["০", "১", "২", "৩", "৪", "৫", "৬", "৭", "৮", "৯"];
export const toBanglaDigits = (s: string | number): string =>
  String(s).replace(/[0-9]/g, (d) => BN_DIGITS[Number(d)]);

// Load every face before any frame is captured. The Bangla sample includes
// conjuncts so the Bengali unicode-range subset is fetched too.
const SAMPLE = "Aa ক্ষ ত্র ঙ্গ ড়ি ৳১২৩";
const SPECS = [
  "400 48px Inter",
  "500 48px Inter",
  "700 48px Inter",
  "800 48px Inter",
  '400 48px "Hind Siliguri"',
  '500 48px "Hind Siliguri"',
  '700 48px "Hind Siliguri"',
  '500 48px "Anek Bangla"',
  '700 48px "Anek Bangla"',
  '800 48px "Anek Bangla"',
  '400 48px "Noto Sans Bengali"',
  '700 48px "Noto Sans Bengali"',
];

if (typeof document !== "undefined" && document.fonts) {
  const handle = delayRender("Loading brand fonts");
  Promise.all(SPECS.map((s) => document.fonts.load(s, SAMPLE)))
    .then(() => continueRender(handle))
    .catch((err) => cancelRender(err));
}

export type TextRole = "heading" | "body";

/**
 * Font stack: Latin face first, then the brand's Bangla face. Bangla glyphs
 * fall through to the Bangla face, so mixed Bangla + English lines work.
 */
export const fontFamily = (brand: Brand, role: TextRole = "body"): string => {
  const bn =
    role === "heading"
      ? brand.typography.banglaHeading ?? brand.typography.bangla
      : brand.typography.bangla;
  return `"${brand.typography.latin}", "${bn}", "Noto Sans Bengali", system-ui, sans-serif`;
};

/**
 * Typographic defaults per script. Bangla needs a taller line-height for
 * matras and conjuncts, and must never get negative letter-spacing.
 */
export const textStyle = (brand: Brand, text: string, role: TextRole = "body"): CSSProperties => {
  const bn = hasBangla(text);
  return {
    fontFamily: fontFamily(brand, role),
    fontWeight:
      role === "heading" ? brand.typography.headingWeight ?? 800 : brand.typography.bodyWeight ?? 500,
    lineHeight: bn ? (role === "heading" ? 1.3 : 1.45) : role === "heading" ? 1.08 : 1.35,
    letterSpacing: bn ? 0 : role === "heading" ? "-0.02em" : 0,
  };
};
