import type { ReactNode } from "react";
import { alpha, type Brand } from "../lib/brand";
import { fontFamily } from "../lib/fonts";

type FrameProps = {
  brand: Brand;
  width: number;
  height: number;
  children: ReactNode;
};

/** Generic desktop browser window (no real browser branding). */
export const BrowserFrame: React.FC<FrameProps & { url?: string }> = ({
  brand,
  width,
  height,
  url = "example.com",
  children,
}) => {
  const bar = Math.round(height * 0.065);
  const c = brand.colors;
  return (
    <div
      style={{
        width,
        height,
        borderRadius: bar * 0.45,
        overflow: "hidden",
        background: c.surface,
        boxShadow: `0 ${bar * 0.8}px ${bar * 2.5}px ${alpha("#000000", 0.45)}, 0 0 0 1px ${alpha(c.text, 0.08)}`,
        display: "flex",
        flexDirection: "column",
      }}
    >
      <div
        style={{
          height: bar,
          flexShrink: 0,
          display: "flex",
          alignItems: "center",
          gap: bar * 0.22,
          padding: `0 ${bar * 0.4}px`,
          background: alpha(c.text, 0.06),
          borderBottom: `1px solid ${alpha(c.text, 0.08)}`,
        }}
      >
        {["#FF5F57", "#FEBC2E", "#28C840"].map((col) => (
          <div key={col} style={{ width: bar * 0.24, height: bar * 0.24, borderRadius: "50%", background: col }} />
        ))}
        <div
          style={{
            marginLeft: bar * 0.4,
            flex: 1,
            height: bar * 0.56,
            borderRadius: bar * 0.28,
            background: alpha(c.text, 0.07),
            display: "flex",
            alignItems: "center",
            padding: `0 ${bar * 0.35}px`,
            fontFamily: fontFamily(brand),
            fontSize: bar * 0.3,
            color: c.textMuted,
          }}
        >
          {url}
        </div>
      </div>
      <div style={{ position: "relative", flex: 1, overflow: "hidden" }}>{children}</div>
    </div>
  );
};

/** Generic phone (no real device branding). Width:height should be about 9:19.5. */
export const PhoneFrame: React.FC<FrameProps> = ({ brand, width, height, children }) => {
  const bezel = width * 0.035;
  return (
    <div
      style={{
        width,
        height,
        borderRadius: width * 0.13,
        padding: bezel,
        background: "#0A0A0C",
        boxShadow: `0 ${width * 0.08}px ${width * 0.2}px ${alpha("#000000", 0.5)}, 0 0 0 ${width * 0.008}px #3A3A40`,
      }}
    >
      <div
        style={{
          position: "relative",
          width: "100%",
          height: "100%",
          borderRadius: width * 0.1,
          overflow: "hidden",
          background: brand.colors.surface,
        }}
      >
        {children}
        <div
          style={{
            position: "absolute",
            top: width * 0.03,
            left: "50%",
            width: width * 0.3,
            height: width * 0.075,
            transform: "translateX(-50%)",
            borderRadius: 999,
            background: "#0A0A0C",
          }}
        />
      </div>
    </div>
  );
};
