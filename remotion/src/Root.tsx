import { Composition, Folder, Still } from "remotion";
import "./lib/fonts";
import { BRAND_IDS } from "./lib/brand";
import { FORMAT_IDS, FORMATS, FPS } from "./lib/formats";
import { DATA_STORY_DURATION, DataStory, dataStoryDefaults } from "./templates/DataStory";
import { KINETIC_PROMO_DURATION, KineticPromo, kineticPromoDefaults } from "./templates/KineticPromo";
import { TypeSpecimen } from "./templates/TypeSpecimen";
import {
  WEBSITE_SHOWCASE_DURATION,
  WebsiteShowcase,
  websiteShowcaseDefaults,
} from "./templates/WebsiteShowcase";

/**
 * Every template is registered once per format: <Template>-16x9, -9x16, -1x1.
 * Override any prop at render time with --props='{"brandId":"demo-light"}'.
 */
export const RemotionRoot: React.FC = () => (
  <>
    {FORMAT_IDS.map((f) => (
      <Folder key={f} name={`format-${f}`}>
        <Composition
          id={`KineticPromo-${f}`}
          component={KineticPromo}
          durationInFrames={KINETIC_PROMO_DURATION}
          fps={FPS}
          width={FORMATS[f].width}
          height={FORMATS[f].height}
          defaultProps={kineticPromoDefaults}
        />
        <Composition
          id={`WebsiteShowcase-${f}`}
          component={WebsiteShowcase}
          durationInFrames={WEBSITE_SHOWCASE_DURATION}
          fps={FPS}
          width={FORMATS[f].width}
          height={FORMATS[f].height}
          defaultProps={websiteShowcaseDefaults}
        />
        <Composition
          id={`DataStory-${f}`}
          component={DataStory}
          durationInFrames={DATA_STORY_DURATION}
          fps={FPS}
          width={FORMATS[f].width}
          height={FORMATS[f].height}
          defaultProps={dataStoryDefaults}
        />
      </Folder>
    ))}
    <Folder name="qc">
      {BRAND_IDS.map((b) => (
        <Still key={b} id={`TypeSpecimen-${b}`} component={TypeSpecimen} width={1920} height={1080} defaultProps={{ brandId: b }} />
      ))}
    </Folder>
  </>
);
