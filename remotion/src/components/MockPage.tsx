import { alpha, type Brand } from "../lib/brand";
import { textStyle } from "../lib/fonts";

type Props = {
  brand: Brand;
  width: number;
  siteName: string;
  headline: string;
  /** Narrow (phone) layout stacks columns. */
  narrow?: boolean;
};

/**
 * Generic landing page built from the brand profile. Used by the website
 * showcase when no real screenshot is supplied. Contains no third-party marks.
 */
export const MockPage: React.FC<Props> = ({ brand, width, siteName, headline, narrow = false }) => {
  const c = brand.colors;
  const u = width / (narrow ? 420 : 1200);
  const pad = 48 * u;
  const r = (brand.motion.cornerRadius ?? 14) * u;
  const line = (w: string, h = 12, o = 0.15) => (
    <div style={{ width: w, height: h * u, borderRadius: h * u, background: alpha(c.text, o) }} />
  );
  const card = (i: number) => (
    <div
      key={i}
      style={{
        flex: 1,
        minWidth: narrow ? "100%" : 0,
        padding: 28 * u,
        borderRadius: r,
        background: alpha(c.text, 0.05),
        border: `1px solid ${alpha(c.text, 0.08)}`,
        display: "flex",
        flexDirection: "column",
        gap: 14 * u,
      }}
    >
      <div
        style={{
          width: 52 * u,
          height: 52 * u,
          borderRadius: r * 0.8,
          background: [c.primary, c.accent, c.success ?? c.primary][i % 3],
        }}
      />
      {line("70%", 16, 0.3)}
      {line("95%")}
      {line("80%")}
    </div>
  );

  return (
    <div style={{ width, background: c.background, display: "flex", flexDirection: "column" }}>
      <div
        style={{
          height: 76 * u,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: `0 ${pad}px`,
          borderBottom: `1px solid ${alpha(c.text, 0.08)}`,
        }}
      >
        <span style={{ ...textStyle(brand, siteName, "heading"), fontSize: 26 * u, color: c.text }}>{siteName}</span>
        {narrow ? (
          <div style={{ display: "flex", flexDirection: "column", gap: 6 * u }}>
            {line(`${28 * u}px`, 4, 0.5)}
            {line(`${28 * u}px`, 4, 0.5)}
            {line(`${28 * u}px`, 4, 0.5)}
          </div>
        ) : (
          <div style={{ display: "flex", gap: 28 * u, alignItems: "center" }}>
            {line(`${70 * u}px`)}
            {line(`${70 * u}px`)}
            {line(`${70 * u}px`)}
            <div style={{ width: 120 * u, height: 42 * u, borderRadius: 999, background: c.primary }} />
          </div>
        )}
      </div>

      <div style={{ padding: `${90 * u}px ${pad}px`, display: "flex", flexDirection: "column", alignItems: "center", gap: 26 * u }}>
        <div
          style={{
            ...textStyle(brand, headline, "heading"),
            fontSize: (narrow ? 40 : 64) * u,
            color: c.text,
            textAlign: "center",
            maxWidth: "85%",
          }}
        >
          {headline}
        </div>
        {line("55%", 14, 0.2)}
        {line("40%", 14, 0.2)}
        <div style={{ display: "flex", gap: 18 * u, marginTop: 16 * u }}>
          <div style={{ width: 170 * u, height: 56 * u, borderRadius: 999, background: c.accent }} />
          <div style={{ width: 170 * u, height: 56 * u, borderRadius: 999, border: `2px solid ${alpha(c.text, 0.3)}` }} />
        </div>
        <div
          style={{
            marginTop: 50 * u,
            width: "100%",
            height: (narrow ? 240 : 420) * u,
            borderRadius: r * 1.4,
            background: `linear-gradient(135deg, ${alpha(c.primary, 0.55)}, ${alpha(c.accent, 0.35)})`,
            border: `1px solid ${alpha(c.text, 0.12)}`,
          }}
        />
      </div>

      <div style={{ padding: `${40 * u}px ${pad}px`, display: "flex", flexWrap: "wrap", gap: 24 * u }}>
        {[0, 1, 2].map(card)}
      </div>

      <div style={{ padding: `${60 * u}px ${pad}px`, display: "flex", flexWrap: "wrap", gap: 24 * u }}>
        {[0, 1, 2].map((i) => (
          <div
            key={i}
            style={{
              flex: 1,
              minWidth: narrow ? "100%" : 0,
              padding: 32 * u,
              borderRadius: r,
              background: i === 1 ? alpha(c.primary, 0.18) : alpha(c.text, 0.04),
              border: `2px solid ${i === 1 ? c.primary : alpha(c.text, 0.08)}`,
              display: "flex",
              flexDirection: "column",
              gap: 16 * u,
            }}
          >
            {line("40%", 14, 0.3)}
            {line("60%", 34, 0.4)}
            {line("90%")}
            {line("85%")}
            {line("70%")}
            <div style={{ height: 48 * u, borderRadius: 999, background: i === 1 ? c.primary : alpha(c.text, 0.12) }} />
          </div>
        ))}
      </div>
      <div style={{ height: 200 * u }} />
    </div>
  );
};
