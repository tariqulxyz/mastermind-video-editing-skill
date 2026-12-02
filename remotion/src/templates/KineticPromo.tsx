import { linearTiming, springTiming, TransitionSeries } from "@remotion/transitions";
import { fade } from "@remotion/transitions/fade";
import { slide } from "@remotion/transitions/slide";
import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { Background } from "../components/Background";
import { CTAButton } from "../components/CTAButton";
import { KineticText } from "../components/KineticText";
import { LogoReveal } from "../components/LogoReveal";
import { alpha, getBrand, type Brand } from "../lib/brand";
import { pick, useLayout } from "../lib/formats";
import { textStyle } from "../lib/fonts";
import { enter } from "../lib/motion";

export type KineticPromoProps = {
  brandId: string;
  kicker: string;
  hook: string;
  hookHighlight: string[];
  benefits: string[];
  ctaLabel: string;
  ctaSubLabel: string;
};

export const KINETIC_PROMO_DURATION = 300;

export const kineticPromoDefaults: KineticPromoProps = {
  brandId: "demo-light",
  kicker: "আপনার কিকার · Your kicker",
  hook: "আপনার হেডলাইন এখানে",
  hookHighlight: ["হেডলাইন"],
  benefits: ["প্রথম সুবিধা · First benefit", "দ্বিতীয় সুবিধা · Second benefit", "তৃতীয় সুবিধা · Third benefit"],
  ctaLabel: "আপনার CTA এখানে",
  ctaSubLabel: "নমুনা লেখা · Sample text",
};

const Hook: React.FC<{ brand: Brand; p: KineticPromoProps }> = ({ brand, p }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const l = useLayout();
  const pk = enter(frame, fps, 0, brand.motion.personality);
  const zoom = interpolate(frame, [0, 120], [1, 1.06]);
  return (
    <AbsoluteFill
      style={{
        alignItems: "center",
        justifyContent: "center",
        padding: `${l.safe.top}px ${l.safe.right}px ${l.safe.bottom}px ${l.safe.left}px`,
        gap: 36 * l.unit,
        flexDirection: "column",
        transform: `scale(${zoom})`,
      }}
    >
      <div
        style={{
          ...textStyle(brand, p.kicker),
          fontSize: 38 * l.unit,
          color: brand.colors.accent,
          padding: `${10 * l.unit}px ${28 * l.unit}px`,
          borderRadius: 999,
          border: `2px solid ${alpha(brand.colors.accent, 0.5)}`,
          opacity: pk,
          transform: `translateY(${interpolate(pk, [0, 1], [20, 0])}px)`,
        }}
      >
        {p.kicker}
      </div>
      <KineticText
        brand={brand}
        text={p.hook}
        variant="mask"
        delay={8}
        stagger={5}
        highlight={p.hookHighlight}
        size={pick(l, { landscape: 132, vertical: 140, square: 108 }) * l.unit}
        maxWidth={l.width - l.safe.left - l.safe.right}
      />
    </AbsoluteFill>
  );
};

const Benefits: React.FC<{ brand: Brand; p: KineticPromoProps }> = ({ brand, p }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const l = useLayout();
  const size = pick(l, { landscape: 62, vertical: 74, square: 56 }) * l.unit;
  return (
    <AbsoluteFill
      style={{
        justifyContent: "center",
        alignItems: "center",
        padding: `${l.safe.top}px ${l.safe.right}px ${l.safe.bottom}px ${l.safe.left}px`,
      }}
    >
      <div style={{ display: "flex", flexDirection: "column", gap: 40 * l.unit }}>
        {p.benefits.map((b, i) => {
          const e = enter(frame, fps, 6 + i * 10, brand.motion.personality);
          const check = enter(frame, fps, 12 + i * 10, "energetic");
          return (
            <div
              key={b}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 30 * l.unit,
                opacity: e,
                transform: `translateX(${interpolate(e, [0, 1], [-60 * l.unit, 0])}px)`,
              }}
            >
              <div
                style={{
                  flexShrink: 0,
                  width: size * 1.3,
                  height: size * 1.3,
                  borderRadius: "50%",
                  background: brand.colors.success ?? brand.colors.primary,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  transform: `scale(${check})`,
                }}
              >
                <svg width={size * 0.7} height={size * 0.7} viewBox="0 0 24 24">
                  <path
                    d="M4 12.5l5 5L20 6.5"
                    fill="none"
                    stroke="#FFFFFF"
                    strokeWidth={3.2}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeDasharray={30}
                    strokeDashoffset={30 * (1 - check)}
                  />
                </svg>
              </div>
              <div style={{ ...textStyle(brand, b, "heading"), fontSize: size, color: brand.colors.text }}>{b}</div>
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};

const Cta: React.FC<{ brand: Brand; p: KineticPromoProps }> = ({ brand, p }) => {
  const l = useLayout();
  return (
    <AbsoluteFill
      style={{
        justifyContent: "center",
        alignItems: "center",
        flexDirection: "column",
        gap: pick(l, { landscape: 80, vertical: 140, square: 64 }) * l.unit,
        padding: `${l.safe.top}px ${l.safe.right}px ${l.safe.bottom}px ${l.safe.left}px`,
      }}
    >
      {/* Start after the 14-frame crossfade so the logo never overlaps the fading checklist. */}
      <LogoReveal brand={brand} delay={14} scale={pick(l, { landscape: 1.1, vertical: 1.35, square: 0.95 }) * l.unit} taglineLang="bn" />
      <CTAButton brand={brand} label={p.ctaLabel} subLabel={p.ctaSubLabel} delay={44} scale={l.unit * pick(l, { landscape: 1.25, vertical: 1.45, square: 1.15 })} />
    </AbsoluteFill>
  );
};

/**
 * Course promotion / ad: kinetic hook → benefit checklist → logo + CTA.
 * Techniques: kinetic typography (mask reveal), staggered list, logo reveal, CTA.
 */
export const KineticPromo: React.FC<KineticPromoProps> = (props) => {
  const brand = getBrand(props.brandId);
  const timing = springTiming({ config: { damping: 200 }, durationInFrames: 18 });
  return (
    <AbsoluteFill>
      <Background brand={brand} />
      <TransitionSeries>
        <TransitionSeries.Sequence durationInFrames={110}>
          <Hook brand={brand} p={props} />
        </TransitionSeries.Sequence>
        <TransitionSeries.Transition presentation={slide({ direction: "from-right" })} timing={timing} />
        <TransitionSeries.Sequence durationInFrames={110}>
          <Benefits brand={brand} p={props} />
        </TransitionSeries.Sequence>
        <TransitionSeries.Transition presentation={fade()} timing={linearTiming({ durationInFrames: 14 })} />
        <TransitionSeries.Sequence durationInFrames={112}>
          <Cta brand={brand} p={props} />
        </TransitionSeries.Sequence>
      </TransitionSeries>
    </AbsoluteFill>
  );
};
