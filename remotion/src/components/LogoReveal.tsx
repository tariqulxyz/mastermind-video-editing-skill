import { Img, interpolate, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { alpha, type Brand } from "../lib/brand";
import { textStyle } from "../lib/fonts";
import { enter, progress } from "../lib/motion";

type Props = {
  brand: Brand;
  /** Scale factor; 1 ≈ 140px monogram tile. */
  scale?: number;
  delay?: number;
  showTagline?: boolean;
  taglineLang?: "en" | "bn";
  direction?: "row" | "column";
};

/**
 * Logo reveal: monogram tile springs in with a light sweep, the wordmark
 * wipes in beside it, then the tagline fades up. Uses `logo.file` from the
 * brand profile when present, otherwise the text wordmark.
 */
export const LogoReveal: React.FC<Props> = ({
  brand,
  scale = 1,
  delay = 0,
  showTagline = true,
  taglineLang = "en",
  direction = "row",
}) => {
  const frame = useCurrentFrame();
  const { fps, width } = useVideoConfig();
  const c = brand.colors;
  const tile = 140 * scale;
  const radius = (brand.motion.cornerRadius ?? 18) * scale * 1.4;

  const pTile = enter(frame, fps, delay, brand.motion.personality);
  const sweep = progress(frame, delay + 8, delay + 30);
  const wipe = progress(frame, delay + 10, delay + 32);
  const pTag = enter(frame, fps, delay + 26, "calm");

  const wordmark = brand.logo?.wordmark ?? brand.name;
  const tagline = brand.tagline?.[taglineLang] ?? "";
  // Fit long wordmarks ("A Long Brand Name") inside the frame: heavy Latin glyphs measure ≈0.53 em; 0.56 keeps a margin.
  const safeWidth = width * 0.86;
  const wordAvail = safeWidth - (direction === "row" ? tile + 36 * scale : 0);
  const wordSize = 120 * scale * Math.min(1, wordAvail / (wordmark.length * 0.56 * 120 * scale));

  if (brand.logo?.file) {
    return (
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 24 * scale }}>
        <Img
          src={staticFile(brand.logo.file)}
          style={{
            height: tile * 1.8, // image logos carry their own padding; width is capped below
            maxWidth: safeWidth,
            objectFit: "contain",
            opacity: pTile,
            transform: `scale(${interpolate(pTile, [0, 1], [0.7, 1])})`,
          }}
        />
        {showTagline && tagline ? (
          <div style={{ ...textStyle(brand, tagline), fontSize: 40 * scale, color: c.textMuted, opacity: pTag, maxWidth: safeWidth, textAlign: "center" }}>
            {tagline}
          </div>
        ) : null}
      </div>
    );
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 28 * scale }}>
      <div style={{ display: "flex", flexDirection: direction, alignItems: "center", gap: 36 * scale }}>
        <div
          style={{
            position: "relative",
            width: tile,
            height: tile,
            borderRadius: radius,
            overflow: "hidden",
            background: `linear-gradient(135deg, ${c.primary}, ${c.accent})`,
            boxShadow: `0 ${20 * scale}px ${60 * scale}px ${alpha(c.primary, 0.45)}`,
            transform: `scale(${pTile}) rotate(${interpolate(pTile, [0, 1], [-25, 0])}deg)`,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <span style={{ ...textStyle(brand, "M", "heading"), fontSize: 84 * scale, color: "#FFFFFF" }}>
            {brand.logo?.monogram ?? wordmark.slice(0, 1)}
          </span>
          <div
            style={{
              position: "absolute",
              inset: 0,
              background: "linear-gradient(110deg, transparent 35%, rgba(255,255,255,0.55) 50%, transparent 65%)",
              transform: `translateX(${interpolate(sweep, [0, 1], [-120, 120])}%)`,
            }}
          />
        </div>
        <div style={{ clipPath: `inset(-20% ${100 - wipe * 100}% -20% 0)` }}>
          <span
            style={{
              ...textStyle(brand, wordmark, "heading"),
              fontSize: wordSize,
              color: c.text,
              display: "inline-block",
              whiteSpace: "nowrap",
              transform: `translateX(${interpolate(wipe, [0, 1], [-30 * scale, 0])}px)`,
            }}
          >
            {wordmark}
          </span>
        </div>
      </div>
      {showTagline && tagline ? (
        <div
          style={{
            ...textStyle(brand, tagline),
            fontSize: 40 * scale,
            color: c.textMuted,
            opacity: pTag,
            maxWidth: safeWidth,
            textAlign: "center",
            transform: `translateY(${interpolate(pTag, [0, 1], [16, 0])}px)`,
          }}
        >
          {tagline}
        </div>
      ) : null}
    </div>
  );
};
