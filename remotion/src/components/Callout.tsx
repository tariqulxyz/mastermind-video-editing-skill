import { interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { alpha, type Brand } from "../lib/brand";
import { textStyle } from "../lib/fonts";
import { enter } from "../lib/motion";

type Props = {
  brand: Brand;
  /** Target point in px, relative to the positioned parent. */
  x: number;
  y: number;
  label: string;
  /** Where the label sits relative to the point. */
  side?: "left" | "right";
  delay?: number;
  scale?: number;
  /** Frame (relative) at which the callout fades out. */
  outAt?: number;
};

/** Pulsing hotspot with a leader line and label pill, for UI walkthroughs. */
export const Callout: React.FC<Props> = ({
  brand,
  x,
  y,
  label,
  side = "right",
  delay = 0,
  scale = 1,
  outAt,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const c = brand.colors;
  const p = enter(frame, fps, delay, brand.motion.personality);
  const pLine = enter(frame, fps, delay + 6, "calm");
  const pLabel = enter(frame, fps, delay + 12, brand.motion.personality);
  const out =
    outAt === undefined
      ? 1
      : interpolate(frame, [outAt, outAt + 10], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const ring = ((frame - delay) % 40) / 40;
  const dot = 22 * scale;
  const lineLen = 90 * scale;
  const dir = side === "right" ? 1 : -1;

  return (
    <div style={{ position: "absolute", left: x, top: y, opacity: out, pointerEvents: "none" }}>
      <div
        style={{
          position: "absolute",
          left: -dot,
          top: -dot,
          width: dot * 2,
          height: dot * 2,
          borderRadius: "50%",
          border: `${3 * scale}px solid ${c.accent}`,
          opacity: frame > delay ? (1 - ring) * p : 0,
          transform: `scale(${0.6 + ring * 1.2})`,
        }}
      />
      <div
        style={{
          position: "absolute",
          left: -dot / 2,
          top: -dot / 2,
          width: dot,
          height: dot,
          borderRadius: "50%",
          background: c.accent,
          boxShadow: `0 0 ${20 * scale}px ${alpha(c.accent, 0.8)}`,
          transform: `scale(${p})`,
        }}
      />
      <div
        style={{
          position: "absolute",
          top: -1.5 * scale,
          left: dir > 0 ? dot / 2 : -dot / 2 - lineLen * pLine,
          width: lineLen * pLine,
          height: 3 * scale,
          background: c.accent,
        }}
      />
      <div
        style={{
          position: "absolute",
          top: 0,
          left: dir > 0 ? dot / 2 + lineLen : undefined,
          right: dir < 0 ? dot / 2 + lineLen : undefined,
          transform: `translateY(-50%) translateX(${interpolate(pLabel, [0, 1], [dir * -20, 0])}px)`,
          opacity: pLabel,
          padding: `${12 * scale}px ${24 * scale}px`,
          borderRadius: 999,
          background: c.surface,
          border: `${2 * scale}px solid ${alpha(c.accent, 0.6)}`,
          boxShadow: `0 ${10 * scale}px ${30 * scale}px ${alpha("#000000", 0.35)}`,
          whiteSpace: "nowrap",
          ...textStyle(brand, label, "heading"),
          fontSize: 32 * scale,
          color: c.text,
        }}
      >
        {label}
      </div>
    </div>
  );
};
