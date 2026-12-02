import { useVideoConfig } from "remotion";

export const FPS = 30;

export const FORMATS = {
  "16x9": { width: 1920, height: 1080, label: "16:9 landscape (YouTube, web, presentations)" },
  "9x16": { width: 1080, height: 1920, label: "9:16 vertical (Reels, Shorts, TikTok, Stories)" },
  "1x1": { width: 1080, height: 1080, label: "1:1 square (feed posts, ads)" },
} as const;

export type FormatId = keyof typeof FORMATS;
export const FORMAT_IDS = Object.keys(FORMATS) as FormatId[];

/**
 * Safe areas as fractions of the canvas. 9:16 keeps clear of platform UI
 * (captions/profile at the bottom, header at the top).
 */
const SAFE: Record<FormatId, { top: number; bottom: number; side: number }> = {
  "16x9": { top: 0.06, bottom: 0.08, side: 0.05 },
  "9x16": { top: 0.12, bottom: 0.2, side: 0.07 },
  "1x1": { top: 0.07, bottom: 0.08, side: 0.07 },
};

export type Layout = {
  format: FormatId;
  width: number;
  height: number;
  isVertical: boolean;
  isSquare: boolean;
  isLandscape: boolean;
  /** 1 at 1080px on the short side. Multiply pixel sizes by this. */
  unit: number;
  safe: { top: number; bottom: number; left: number; right: number };
};

export const formatFromSize = (width: number, height: number): FormatId => {
  const r = width / height;
  if (r > 1.2) return "16x9";
  if (r < 0.8) return "9x16";
  return "1x1";
};

export const useLayout = (): Layout => {
  const { width, height } = useVideoConfig();
  const format = formatFromSize(width, height);
  const s = SAFE[format];
  return {
    format,
    width,
    height,
    isVertical: format === "9x16",
    isSquare: format === "1x1",
    isLandscape: format === "16x9",
    unit: Math.min(width, height) / 1080,
    safe: {
      top: Math.round(height * s.top),
      bottom: Math.round(height * s.bottom),
      left: Math.round(width * s.side),
      right: Math.round(width * s.side),
    },
  };
};

/** Pick a value per format: `pick(layout, { landscape: 120, vertical: 96, square: 100 })`. */
export const pick = <T,>(l: Layout, v: { landscape: T; vertical: T; square: T }): T =>
  l.isVertical ? v.vertical : l.isSquare ? v.square : v.landscape;
