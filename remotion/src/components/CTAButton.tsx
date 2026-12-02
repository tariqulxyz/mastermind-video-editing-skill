import { interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { alpha, type Brand } from "../lib/brand";
import { textStyle } from "../lib/fonts";
import { enter } from "../lib/motion";

type Props = {
  brand: Brand;
  label: string;
  /** Small line under the button, e.g. a URL or phone number. */
  subLabel?: string;
  delay?: number;
  scale?: number;
};

/**
 * Call-to-action button: springs in, then breathes gently with a
 * repeating shine so the eye returns to it. Keep `label` to ≤4 words.
 */
export const CTAButton: React.FC<Props> = ({ brand, label, subLabel, delay = 0, scale = 1 }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const c = brand.colors;
  const p = enter(frame, fps, delay, brand.motion.personality);
  const local = Math.max(0, frame - delay - 20);
  const pulse = 1 + Math.sin(local / 9) * 0.02 * Math.min(1, local / 15);
  const shineCycle = (local % 60) / 60;
  const pSub = enter(frame, fps, delay + 14, "calm");

  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 22 * scale }}>
      <div
        style={{
          position: "relative",
          overflow: "hidden",
          padding: `${26 * scale}px ${64 * scale}px`,
          borderRadius: 999,
          background: `linear-gradient(135deg, ${c.accent}, ${c.primary})`,
          boxShadow: `0 ${18 * scale}px ${50 * scale}px ${alpha(c.accent, 0.4)}`,
          transform: `scale(${p * pulse})`,
          opacity: Math.min(1, p * 1.4),
        }}
      >
        <span
          style={{
            ...textStyle(brand, label, "heading"),
            fontSize: 52 * scale,
            color: "#FFFFFF",
            whiteSpace: "nowrap",
            position: "relative",
          }}
        >
          {label}
        </span>
        <div
          style={{
            position: "absolute",
            inset: 0,
            background: "linear-gradient(100deg, transparent 40%, rgba(255,255,255,0.45) 50%, transparent 60%)",
            transform: `translateX(${interpolate(shineCycle, [0, 0.5, 1], [-150, 150, 150])}%)`,
          }}
        />
      </div>
      {subLabel ? (
        <div
          style={{
            ...textStyle(brand, subLabel),
            fontSize: 34 * scale,
            color: c.textMuted,
            opacity: pSub,
          }}
        >
          {subLabel}
        </div>
      ) : null}
    </div>
  );
};
