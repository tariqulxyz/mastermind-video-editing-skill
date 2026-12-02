import demoLight from "../../../brands/demo-light.json";

export type Personality = "calm" | "confident" | "energetic";
export type BrandFontLatin = "Inter";
export type BrandFontBangla = "Hind Siliguri" | "Noto Sans Bengali" | "Anek Bangla";

export type Brand = {
  id: string;
  name: string;
  tagline?: { en?: string; bn?: string };
  logo?: { wordmark?: string; monogram?: string; file?: string | null };
  colors: {
    background: string;
    surface: string;
    text: string;
    textMuted: string;
    primary: string;
    accent: string;
    success?: string;
    chart?: string[];
  };
  typography: {
    latin: BrandFontLatin;
    bangla: BrandFontBangla;
    banglaHeading?: BrandFontBangla;
    headingWeight?: number;
    bodyWeight?: number;
  };
  motion: { personality: Personality; cornerRadius?: number };
  voice?: { defaultLanguage?: "en" | "bn" | "bilingual" };
};

/** Register your own brand files here: copy brands/demo-light.json, edit it, import it above and add it below (see brands/_schema.json). */
export const BRANDS: Record<string, Brand> = {
  [demoLight.id]: demoLight as Brand,
};

export const BRAND_IDS = Object.keys(BRANDS);

export const getBrand = (id: string): Brand => {
  const b = BRANDS[id];
  if (!b) {
    throw new Error(`Unknown brandId "${id}". Known: ${BRAND_IDS.join(", ")}`);
  }
  return b;
};

export const chartColor = (b: Brand, i: number): string => {
  const c = b.colors.chart ?? [b.colors.primary, b.colors.accent, b.colors.success ?? b.colors.text];
  return c[i % c.length];
};

/** Adds alpha to a #RRGGBB colour. */
export const alpha = (hex: string, a: number): string => {
  const n = Math.round(Math.max(0, Math.min(1, a)) * 255)
    .toString(16)
    .padStart(2, "0");
  return `${hex.slice(0, 7)}${n}`;
};
