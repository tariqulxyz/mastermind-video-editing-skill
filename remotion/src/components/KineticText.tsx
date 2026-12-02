import type { CSSProperties } from "react";
import { interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import type { Brand } from "../lib/brand";
import { textStyle, type TextRole } from "../lib/fonts";
import { enter } from "../lib/motion";

export type KineticVariant = "rise" | "mask" | "pop" | "blur";

type Props = {
  brand: Brand;
  text: string;
  /** Font size in px (already scaled by the caller). */
  size: number;
  delay?: number;
  /** Frames between words. */
  stagger?: number;
  variant?: KineticVariant;
  role?: TextRole;
  color?: string;
  /** Words (exact match, punctuation ignored) drawn in the accent colour. */
  highlight?: string[];
  highlightColor?: string;
  align?: "left" | "center" | "right";
  maxWidth?: number;
  style?: CSSProperties;
};

const clean = (w: string) => w.replace(/[.,!?।:;"'“”‘’]/g, "");

/**
 * Word-by-word kinetic typography. Splits on spaces only, so Bangla
 * conjuncts and matras are never broken apart.
 */
export const KineticText: React.FC<Props> = ({
  brand,
  text,
  size,
  delay = 0,
  stagger = 4,
  variant = "rise",
  role = "heading",
  color,
  highlight = [],
  highlightColor,
  align = "center",
  maxWidth,
  style,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const words = text.split(/\s+/).filter(Boolean);
  const base = textStyle(brand, text, role);
  const hl = new Set(highlight.map(clean));

  return (
    <div
      style={{
        ...base,
        fontSize: size,
        color: color ?? brand.colors.text,
        display: "flex",
        flexWrap: "wrap",
        justifyContent: align === "center" ? "center" : align === "right" ? "flex-end" : "flex-start",
        columnGap: "0.28em",
        maxWidth,
        textAlign: align,
        ...style,
      }}
    >
      {words.map((w, i) => {
        const p = enter(frame, fps, delay + i * stagger, brand.motion.personality);
        const isHl = hl.has(clean(w));
        const wordColor = isHl ? highlightColor ?? brand.colors.accent : undefined;

        if (variant === "mask") {
          // Padding keeps Bangla matras and descenders inside the mask.
          return (
            <span
              key={i}
              style={{
                display: "inline-block",
                overflow: "hidden",
                padding: "0.14em 0.04em",
                margin: "-0.14em -0.04em",
              }}
            >
              <span
                style={{
                  display: "inline-block",
                  transform: `translateY(${interpolate(p, [0, 1], [115, 0])}%)`,
                  color: wordColor,
                }}
              >
                {w}
              </span>
            </span>
          );
        }

        const t: Record<Exclude<KineticVariant, "mask">, CSSProperties> = {
          rise: { transform: `translateY(${interpolate(p, [0, 1], [0.6, 0])}em)`, opacity: p },
          pop: { transform: `scale(${interpolate(p, [0, 1], [0.4, 1])})`, opacity: Math.min(1, p * 1.5) },
          blur: {
            filter: `blur(${interpolate(p, [0, 1], [12, 0])}px)`,
            opacity: p,
            transform: `scale(${interpolate(p, [0, 1], [1.08, 1])})`,
          },
        };
        return (
          <span key={i} style={{ display: "inline-block", color: wordColor, ...t[variant] }}>
            {w}
          </span>
        );
      })}
    </div>
  );
};
