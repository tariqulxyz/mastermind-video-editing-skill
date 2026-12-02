import { linearTiming, TransitionSeries } from "@remotion/transitions";
import { wipe } from "@remotion/transitions/wipe";
import { AbsoluteFill } from "remotion";
import { Background } from "../components/Background";
import { BarChart, StatCounter, type BarDatum } from "../components/DataViz";
import { KineticText } from "../components/KineticText";
import { LowerThird } from "../components/LowerThird";
import { getBrand, type Brand } from "../lib/brand";
import { pick, useLayout } from "../lib/formats";

export type DataStat = { value: number; label: string; prefix: string; suffix: string; decimals: number };

export type DataStoryProps = {
  brandId: string;
  title: string;
  stats: DataStat[];
  chartTitle: string;
  bars: BarDatum[];
  barSuffix: string;
  source: string;
  sourceDetail: string;
  banglaDigits: boolean;
};

export const DATA_STORY_DURATION = 330;

export const dataStoryDefaults: DataStoryProps = {
  brandId: "demo-light",
  title: "What one term of practice looks like",
  stats: [
    { value: 1240, label: "Students enrolled", prefix: "", suffix: "+", decimals: 0 },
    { value: 92, label: "Course completion", prefix: "", suffix: "%", decimals: 0 },
    { value: 4.8, label: "Average rating", prefix: "", suffix: "/5", decimals: 1 },
  ],
  chartTitle: "Weekly practice minutes",
  bars: [
    { label: "Week 1", value: 45 },
    { label: "Week 4", value: 80 },
    { label: "Week 8", value: 120 },
    { label: "Week 12", value: 150 },
  ],
  barSuffix: " min",
  source: "Illustrative sample data",
  sourceDetail: "Replace with verified figures before publishing",
  banglaDigits: false,
};

const Stats: React.FC<{ brand: Brand; p: DataStoryProps }> = ({ brand, p }) => {
  const l = useLayout();
  const s = l.unit * pick(l, { landscape: 1, vertical: 1.4, square: 0.74 });
  return (
    <AbsoluteFill
      style={{
        padding: `${l.safe.top}px ${l.safe.right}px ${l.safe.bottom}px ${l.safe.left}px`,
        alignItems: "center",
        justifyContent: "center",
        flexDirection: "column",
        gap: pick(l, { landscape: 90, vertical: 110, square: 70 }) * l.unit,
      }}
    >
      <KineticText
        brand={brand}
        text={p.title}
        variant="rise"
        size={pick(l, { landscape: 76, vertical: 92, square: 64 }) * l.unit}
        maxWidth={l.width - l.safe.left - l.safe.right}
      />
      <div
        style={{
          display: "flex",
          flexDirection: l.isVertical ? "column" : "row",
          gap: pick(l, { landscape: 120, vertical: 100, square: 50 }) * l.unit,
          alignItems: "center",
        }}
      >
        {p.stats.map((st, i) => (
          <StatCounter
            key={st.label}
            brand={brand}
            {...st}
            banglaDigits={p.banglaDigits}
            delay={18 + i * 10}
            scale={s}
            colorIndex={i}
          />
        ))}
      </div>
    </AbsoluteFill>
  );
};

const Chart: React.FC<{ brand: Brand; p: DataStoryProps }> = ({ brand, p }) => {
  const l = useLayout();
  const chartW = pick(l, { landscape: 1200, vertical: 880, square: 860 }) * l.unit;
  return (
    <AbsoluteFill
      style={{
        padding: `${l.safe.top}px ${l.safe.right}px ${l.safe.bottom}px ${l.safe.left}px`,
        alignItems: "center",
        justifyContent: "center",
        flexDirection: "column",
        gap: 60 * l.unit,
      }}
    >
      <KineticText brand={brand} text={p.chartTitle} variant="mask" size={pick(l, { landscape: 64, vertical: 84, square: 58 }) * l.unit} />
      <BarChart
        brand={brand}
        data={p.bars}
        width={chartW}
        delay={14}
        suffix={p.barSuffix}
        banglaDigits={p.banglaDigits}
        scale={l.unit * pick(l, { landscape: 1, vertical: 1.4, square: 0.95 })}
      />
      <div style={{ position: "absolute", left: l.safe.left, bottom: l.safe.bottom }}>
        <LowerThird brand={brand} title={p.source} subtitle={p.sourceDetail} delay={60} scale={l.unit * pick(l, { landscape: 0.85, vertical: 1.1, square: 0.8 })} />
      </div>
    </AbsoluteFill>
  );
};

/**
 * Animated infographic / documentary data beat: title + counting stats →
 * wipe → bar chart with a source lower-third.
 */
export const DataStory: React.FC<DataStoryProps> = (props) => {
  const brand = getBrand(props.brandId);
  return (
    <AbsoluteFill>
      <Background brand={brand} intensity={0.7} />
      <TransitionSeries>
        <TransitionSeries.Sequence durationInFrames={150}>
          <Stats brand={brand} p={props} />
        </TransitionSeries.Sequence>
        <TransitionSeries.Transition
          presentation={wipe({ direction: "from-left" })}
          timing={linearTiming({ durationInFrames: 20 })}
        />
        <TransitionSeries.Sequence durationInFrames={200}>
          <Chart brand={brand} p={props} />
        </TransitionSeries.Sequence>
      </TransitionSeries>
    </AbsoluteFill>
  );
};
