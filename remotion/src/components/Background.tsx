import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import { alpha, type Brand } from "../lib/brand";
import { useLayout } from "../lib/formats";

type Props = {
  brand: Brand;
  /** 0 = flat colour, 1 = full glow and grid. */
  intensity?: number;
  showGrid?: boolean;
};

/**
 * Brand background: base colour, slowly drifting soft light orbs and an
 * optional faint grid. Something is always moving, but nothing competes
 * with foreground text.
 */
export const Background: React.FC<Props> = ({ brand, intensity = 1, showGrid = true }) => {
  const frame = useCurrentFrame();
  const { width, height, unit } = useLayout();
  const c = brand.colors;
  const drift = (speed: number, range: number, phase: number) =>
    Math.sin(frame / speed + phase) * range * unit;

  const orbs = [
    { color: c.primary, x: width * 0.2 + drift(70, 60, 0), y: height * 0.25 + drift(90, 40, 1), r: 520 },
    { color: c.accent, x: width * 0.85 + drift(80, 50, 2), y: height * 0.75 + drift(65, 60, 3), r: 460 },
    { color: c.primary, x: width * 0.6 + drift(100, 80, 4), y: height * 0.05 + drift(75, 30, 5), r: 380 },
  ];

  const gridOpacity = interpolate(frame, [0, 30], [0, 0.07 * intensity], {
    extrapolateRight: "clamp",
  });
  const gridSize = 72 * unit;

  return (
    <AbsoluteFill style={{ backgroundColor: c.background, overflow: "hidden" }}>
      {orbs.map((o, i) => (
        <div
          key={i}
          style={{
            position: "absolute",
            left: o.x - (o.r * unit) / 2,
            top: o.y - (o.r * unit) / 2,
            width: o.r * unit,
            height: o.r * unit,
            borderRadius: "50%",
            background: `radial-gradient(circle, ${alpha(o.color, 0.35 * intensity)} 0%, ${alpha(o.color, 0)} 70%)`,
            filter: `blur(${40 * unit}px)`,
          }}
        />
      ))}
      {showGrid ? (
        <AbsoluteFill
          style={{
            opacity: gridOpacity,
            backgroundImage: `linear-gradient(${c.text} 1px, transparent 1px), linear-gradient(90deg, ${c.text} 1px, transparent 1px)`,
            backgroundSize: `${gridSize}px ${gridSize}px`,
            backgroundPosition: `${(frame * 0.3) % gridSize}px 0px`,
            maskImage: "radial-gradient(ellipse at center, black 30%, transparent 75%)",
            WebkitMaskImage: "radial-gradient(ellipse at center, black 30%, transparent 75%)",
          }}
        />
      ) : null}
    </AbsoluteFill>
  );
};
