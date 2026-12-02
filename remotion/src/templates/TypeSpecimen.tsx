import { AbsoluteFill } from "remotion";
import { getBrand } from "../lib/brand";
import { fontFamily, textStyle } from "../lib/fonts";

export type TypeSpecimenProps = { brandId: string };

const LINES = [
  "ক্ষ ত্র জ্ঞ ঙ্গ ন্ত্র স্ক্র ক্ত হ্ম ড়ি ঢ়",
  "শিক্ষার্থীদের জন্য প্রযুক্তি ও উদ্ভাবন",
  "৳১২,৫০০ · ০১২৩৪৫৬৭৮৯ · ১০০%",
  "Mixed: Video Editing শিখুন সহজে",
  "The quick brown fox jumps over 1234567890",
];

/**
 * QC still: renders Bangla conjuncts, digits and mixed-script lines in the
 * brand's heading and body faces. Check for broken conjuncts, tofu (□) and
 * clipped matras before using a new font or brand.
 */
export const TypeSpecimen: React.FC<TypeSpecimenProps> = ({ brandId }) => {
  const brand = getBrand(brandId);
  const c = brand.colors;
  return (
    <AbsoluteFill style={{ background: c.background, padding: 70, gap: 18, color: c.text }}>
      <div style={{ fontFamily: fontFamily(brand), fontSize: 26, color: c.textMuted }}>
        {brand.name} · heading: {brand.typography.banglaHeading ?? brand.typography.bangla} · body: {brand.typography.bangla} · latin: {brand.typography.latin}
      </div>
      {LINES.map((t) => (
        <div key={t} style={{ ...textStyle(brand, t, "heading"), fontSize: 64 }}>
          {t}
        </div>
      ))}
      {LINES.slice(1, 4).map((t) => (
        <div key={`b-${t}`} style={{ ...textStyle(brand, t, "body"), fontSize: 38, color: c.textMuted }}>
          {t}
        </div>
      ))}
    </AbsoluteFill>
  );
};
