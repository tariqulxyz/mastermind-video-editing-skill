import { interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { alpha, chartColor, type Brand } from "../lib/brand";
import { textStyle, toBanglaDigits } from "../lib/fonts";
import { enter, progress } from "../lib/motion";

const formatNumber = (n: number, decimals: number, bangla: boolean): string => {
  const s = n.toLocaleString("en-US", { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
  return bangla ? toBanglaDigits(s) : s;
};

type StatProps = {
  brand: Brand;
  value: number;
  label: string;
  prefix?: string;
  suffix?: string;
  decimals?: number;
  banglaDigits?: boolean;
  delay?: number;
  /** Frames to count from 0 to value. */
  duration?: number;
  scale?: number;
  colorIndex?: number;
};

/** Big number that counts up, with a label. Supports Bangla digits (০-৯). */
export const StatCounter: React.FC<StatProps> = ({
  brand,
  value,
  label,
  prefix = "",
  suffix = "",
  decimals = 0,
  banglaDigits = false,
  delay = 0,
  duration = 40,
  scale = 1,
  colorIndex = 0,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const p = enter(frame, fps, delay, brand.motion.personality);
  const count = progress(frame, delay, delay + duration);
  const shown = formatNumber(value * count, decimals, banglaDigits);
  const color = chartColor(brand, colorIndex);
  const full = `${prefix}${shown}${suffix}`;

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap: 8 * scale,
        opacity: p,
        transform: `translateY(${interpolate(p, [0, 1], [30 * scale, 0])}px)`,
      }}
    >
      <div
        style={{
          ...textStyle(brand, full, "heading"),
          fontSize: 110 * scale,
          color,
          fontVariantNumeric: "tabular-nums",
          whiteSpace: "nowrap",
        }}
      >
        {full}
      </div>
      <div style={{ ...textStyle(brand, label), fontSize: 34 * scale, color: brand.colors.textMuted, textAlign: "center" }}>
        {label}
      </div>
    </div>
  );
};

export type BarDatum = { label: string; value: number };

type BarProps = {
  brand: Brand;
  data: BarDatum[];
  width: number;
  delay?: number;
  stagger?: number;
  suffix?: string;
  banglaDigits?: boolean;
  scale?: number;
};

/**
 * Horizontal bar chart. Horizontal bars keep long (and Bangla) labels
 * readable in every aspect ratio. Bars share one scale starting at zero.
 */
export const BarChart: React.FC<BarProps> = ({
  brand,
  data,
  width,
  delay = 0,
  stagger = 6,
  suffix = "",
  banglaDigits = false,
  scale = 1,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const max = Math.max(...data.map((d) => d.value), 1);
  const barH = 46 * scale;

  return (
    <div style={{ width, display: "flex", flexDirection: "column", gap: 30 * scale }}>
      {data.map((d, i) => {
        const start = delay + i * stagger;
        const pRow = enter(frame, fps, start, "calm");
        const grow = progress(frame, start + 4, start + 34);
        const color = chartColor(brand, i);
        const val = formatNumber(d.value * grow, 0, banglaDigits) + suffix;
        return (
          <div key={d.label} style={{ display: "flex", flexDirection: "column", gap: 10 * scale, opacity: pRow }}>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                ...textStyle(brand, d.label),
                fontSize: 32 * scale,
                color: brand.colors.text,
              }}
            >
              <span>{d.label}</span>
              <span style={{ ...textStyle(brand, val, "heading"), color, fontVariantNumeric: "tabular-nums" }}>{val}</span>
            </div>
            <div style={{ height: barH, borderRadius: barH / 2, background: alpha(brand.colors.text, 0.08), overflow: "hidden" }}>
              <div
                style={{
                  height: "100%",
                  width: `${(d.value / max) * 100 * grow}%`,
                  borderRadius: barH / 2,
                  background: `linear-gradient(90deg, ${alpha(color, 0.75)}, ${color})`,
                }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
};
