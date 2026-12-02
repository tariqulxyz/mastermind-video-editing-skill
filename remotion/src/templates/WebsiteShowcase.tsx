import { AbsoluteFill, Img, interpolate, Sequence, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { Background } from "../components/Background";
import { Callout } from "../components/Callout";
import { BrowserFrame, PhoneFrame } from "../components/DeviceFrames";
import { KineticText } from "../components/KineticText";
import { LogoReveal } from "../components/LogoReveal";
import { MockPage } from "../components/MockPage";
import { getBrand, type Brand } from "../lib/brand";
import { pick, useLayout } from "../lib/formats";
import { textStyle } from "../lib/fonts";
import { EASE, enter, exit, progress } from "../lib/motion";

export type ShowcaseCallout = {
  label: string;
  /** Position inside the visible device screen, 0–1. */
  x: number;
  y: number;
  side: "left" | "right";
  /** Frame the callout appears. */
  at: number;
};

export type WebsiteShowcaseProps = {
  brandId: string;
  headline: string;
  siteName: string;
  url: string;
  pageHeadline: string;
  /** Optional full-page screenshot in remotion/public/, e.g. "showcase/home.png". */
  screenshot: string | null;
  callouts: ShowcaseCallout[];
};

export const WEBSITE_SHOWCASE_DURATION = 360;

export const websiteShowcaseDefaults: WebsiteShowcaseProps = {
  brandId: "demo-light",
  headline: "Your new website, built to convert",
  siteName: "Brightpath",
  url: "brightpath.example",
  pageHeadline: "Learn faster with guided projects",
  screenshot: null,
  callouts: [
    { label: "Clear hero message", x: 0.5, y: 0.3, side: "right", at: 95 },
    { label: "দ্রুত লোড · Fast load", x: 0.25, y: 0.55, side: "right", at: 150 },
    { label: "Simple pricing", x: 0.72, y: 0.5, side: "left", at: 205 },
  ],
};

const SCROLL_START = 90;
const SCROLL_END = 250;
const OUTRO = 270;

const DeviceScene: React.FC<{ brand: Brand; p: WebsiteShowcaseProps }> = ({ brand, p }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const l = useLayout();

  const dev = pick(l, {
    landscape: { w: 1440, h: 820 },
    vertical: { w: 760, h: 1560 },
    square: { w: 900, h: 640 },
  });
  const w = dev.w * l.unit;
  const h = dev.h * l.unit;
  const inner = l.isVertical ? { w: w * 0.93, h: h * 0.955 } : { w, h: h * 0.935 };

  // Device entrance: tilted in 3D, settles flat.
  const pIn = enter(frame, fps, 20, "calm", 45);
  const tilt = interpolate(pIn, [0, 1], [24, 0]);
  const rise = interpolate(pIn, [0, 1], [220 * l.unit, 0]);
  const scrollP = progress(frame, SCROLL_START, SCROLL_END, EASE.inOut);
  const pageH = inner.h * (l.isVertical ? 3.2 : 2.6);
  const scrollY = scrollP * (pageH - inner.h);
  const out = exit(frame, OUTRO - 18, 18);
  const titleOut = exit(frame, 70, 14);

  const page = p.screenshot ? (
    <Img src={staticFile(p.screenshot)} style={{ width: "100%", transform: `translateY(${-scrollY}px)` }} />
  ) : (
    <div style={{ transform: `translateY(${-scrollY}px)` }}>
      <MockPage brand={brand} width={inner.w} siteName={p.siteName} headline={p.pageHeadline} narrow={l.isVertical} />
    </div>
  );

  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", opacity: out }}>
      <div
        style={{
          position: "absolute",
          top: l.safe.top,
          left: l.safe.left,
          right: l.safe.right,
          opacity: titleOut,
          zIndex: 2,
        }}
      >
        <KineticText
          brand={brand}
          text={p.headline}
          size={pick(l, { landscape: 64, vertical: 78, square: 56 }) * l.unit}
          variant="blur"
          stagger={3}
        />
      </div>
      <div style={{ perspective: 2000 * l.unit, marginTop: pick(l, { landscape: 90, vertical: 60, square: 120 }) * l.unit }}>
        <div
          style={{
            position: "relative",
            transform: `translateY(${rise}px) rotateX(${tilt}deg)`,
            opacity: Math.min(1, pIn * 1.5),
          }}
        >
          {l.isVertical ? (
            <PhoneFrame brand={brand} width={w} height={h}>
              {page}
            </PhoneFrame>
          ) : (
            <BrowserFrame brand={brand} width={w} height={h} url={p.url}>
              {page}
            </BrowserFrame>
          )}
          {p.callouts.map((c) => (
            <Callout
              key={c.label}
              brand={brand}
              x={c.x * w}
              y={(1 - inner.h / h) * h + c.y * inner.h}
              label={c.label}
              side={c.side}
              delay={c.at}
              outAt={c.at + 50}
              scale={l.unit * pick(l, { landscape: 1, vertical: 1.05, square: 0.9 })}
            />
          ))}
        </div>
      </div>
    </AbsoluteFill>
  );
};

const Outro: React.FC<{ brand: Brand; p: WebsiteShowcaseProps }> = ({ brand, p }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const l = useLayout();
  const pu = enter(frame, fps, 30, "calm");
  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", flexDirection: "column", gap: 50 * l.unit }}>
      <LogoReveal brand={brand} scale={l.unit * pick(l, { landscape: 1.15, vertical: 1.35, square: 0.95 })} />
      <div style={{ ...textStyle(brand, p.url), fontSize: pick(l, { landscape: 44, vertical: 56, square: 42 }) * l.unit, color: brand.colors.accent, opacity: pu }}>{p.url}</div>
    </AbsoluteFill>
  );
};

/**
 * Website / app showcase: 3D device entrance → smooth scroll → callouts → logo end card.
 * Pass a real `screenshot` (full-page PNG in public/) or it uses a generic mock page.
 */
export const WebsiteShowcase: React.FC<WebsiteShowcaseProps> = (props) => {
  const brand = getBrand(props.brandId);
  return (
    <AbsoluteFill>
      <Background brand={brand} intensity={0.8} />
      <Sequence durationInFrames={OUTRO}>
        <DeviceScene brand={brand} p={props} />
      </Sequence>
      <Sequence from={OUTRO - 6}>
        <Outro brand={brand} p={props} />
      </Sequence>
    </AbsoluteFill>
  );
};
