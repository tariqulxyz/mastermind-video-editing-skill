import { interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { alpha, type Brand } from "../lib/brand";
import { textStyle } from "../lib/fonts";
import { enter, exit } from "../lib/motion";

type Props = {
  brand: Brand;
  title: string;
  subtitle?: string;
  delay?: number;
  /** Relative frame to start the exit. */
  outAt?: number;
  scale?: number;
};

/** Lower-third name/title bar for speakers, sources and documentary captions. */
export const LowerThird: React.FC<Props> = ({ brand, title, subtitle, delay = 0, outAt, scale = 1 }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const c = brand.colors;
  const pBar = enter(frame, fps, delay, brand.motion.personality);
  const pText = enter(frame, fps, delay + 6, "calm");
  const out = outAt === undefined ? 1 : exit(frame, outAt);

  return (
    <div style={{ display: "flex", alignItems: "stretch", gap: 18 * scale, opacity: out }}>
      <div
        style={{
          width: 8 * scale,
          borderRadius: 4 * scale,
          background: c.accent,
          transform: `scaleY(${pBar})`,
          transformOrigin: "bottom",
        }}
      />
      <div
        style={{
          padding: `${16 * scale}px ${28 * scale}px`,
          borderRadius: 14 * scale,
          background: alpha(c.surface, 0.88),
          clipPath: `inset(0 ${100 - pBar * 100}% 0 0 round ${14 * scale}px)`,
        }}
      >
        <div
          style={{
            ...textStyle(brand, title, "heading"),
            fontSize: 40 * scale,
            color: c.text,
            opacity: pText,
            transform: `translateX(${interpolate(pText, [0, 1], [-14, 0])}px)`,
          }}
        >
          {title}
        </div>
        {subtitle ? (
          <div style={{ ...textStyle(brand, subtitle), fontSize: 28 * scale, color: c.textMuted, opacity: pText }}>
            {subtitle}
          </div>
        ) : null}
      </div>
    </div>
  );
};
