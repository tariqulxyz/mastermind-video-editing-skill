#!/usr/bin/env node
// Motion selector: turns a short brief into a motion plan using catalog/techniques.json.
// No dependencies. Run from anywhere:
//
//   node scripts/select-motion.mjs --purpose course-promo --footage none --voiceover no \
//        --lang bilingual --formats 9x16,1x1 --brand demo-light --audience students
//
//   --json   print the plan as JSON instead of Markdown
//
// It recommends; the agent (or you) still decides. Gaps are listed so the agent knows
// when to research references and build a new original component.

import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const catalog = JSON.parse(readFileSync(path.join(root, "catalog/techniques.json"), "utf8"));
const cat = Object.fromEntries(catalog.categories.map((c) => [c.id, c]));

const argv = process.argv.slice(2);
const opt = (k, d) => {
  const i = argv.indexOf(`--${k}`);
  return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith("--") ? argv[i + 1] : d;
};
const brief = {
  purpose: opt("purpose", "ad"),
  audience: opt("audience", "general"),
  footage: opt("footage", "none"),
  voiceover: opt("voiceover", "no"),
  lang: opt("lang", "bilingual"),
  formats: opt("formats", "16x9,9x16,1x1").split(","),
  brand: opt("brand", "demo-light"),
  topic: opt("topic", ""),
};

const PURPOSES = {
  ad: { cats: ["advertising", "kinetic-typography", "cta"], template: "KineticPromo" },
  "course-promo": { cats: ["course-promotion", "kinetic-typography", "cta"], template: "KineticPromo" },
  "product-launch": { cats: ["saas-launch", "website-app-showcase", "infographics", "cta"], template: "WebsiteShowcase" },
  "website-showcase": { cats: ["website-app-showcase", "logo-animation", "cta"], template: "WebsiteShowcase" },
  "app-showcase": { cats: ["website-app-showcase", "saas-launch"], template: "WebsiteShowcase" },
  tutorial: { cats: ["educational", "screen-recording"], template: null },
  educational: { cats: ["educational", "infographics", "kinetic-typography"], template: "DataStory" },
  explainer: { cats: ["educational", "infographics", "premium-transitions"], template: "DataStory" },
  infographic: { cats: ["infographics"], template: "DataStory" },
  report: { cats: ["infographics", "documentary"], template: "DataStory" },
  documentary: { cats: ["documentary", "infographics"], template: "DataStory" },
  "logo-intro": { cats: ["logo-animation"], template: null },
  "3d-product": { cats: ["3d-product", "advertising"], template: null },
  code: { cats: ["code-animation", "educational"], template: null },
};

const p = PURPOSES[brief.purpose];
if (!p) {
  console.error(`Unknown --purpose "${brief.purpose}". Use one of: ${Object.keys(PURPOSES).join(", ")}`);
  process.exit(1);
}

const cats = new Set(p.cats);
const notes = [];
let handoff = null;

// Footage rules
if (brief.footage === "talking-head") {
  handoff = "talking-head edit: cut the speaker footage with scripts/reel/reel.py, then add this library's components (lower thirds, callouts, kinetic text) as extra building blocks";
  cats.add("kinetic-typography");
  notes.push("Speaker footage: keep the face clear; graphics go in framing gaps; lower third for name/title.");
} else if (brief.footage === "screen-recording") {
  cats.add("screen-recording");
  notes.push("Wrap the recording in BrowserFrame/PhoneFrame with OffthreadVideo; zoom to each action; blur private data.");
} else if (brief.footage === "product") {
  cats.add("3d-product");
  notes.push("Real product footage/photos: slow push-ins and clean cutouts beat fake 3D.");
} else if (brief.footage === "b-roll") {
  cats.add("documentary");
}
if (/code|programming|developer|api/i.test(brief.topic)) cats.add("code-animation");

// Voiceover rules
if (brief.voiceover === "yes") {
  notes.push("Voiceover: get word-level timings first (transcribe with scripts/reel/reel.py transcribe, or use your own captions file); put every cue in one timeline file; animate on word start times.");
} else {
  notes.push("No voiceover: on-screen text carries the message — hero words visible ≥1 s, 4-word lines ≥1.2 s; add music/SFX only with clear licensing.");
}

// Audience → motion personality
const personality = /kid|child|parent|health|senior|corporate|b2b/i.test(brief.audience)
  ? "calm"
  : /youth|gen ?z|social|gamer|event/i.test(brief.audience)
    ? "energetic"
    : "confident";

// Language
const typography =
  brief.lang === "en"
    ? "Latin: Inter. Negative tracking allowed on headlines only."
    : "Bangla: Anek Bangla (headlines) / Hind Siliguri (body) via brand profile; line-height ≥1.3; no negative letter-spacing; split animation by words, never by characters; render TypeSpecimen still and check conjuncts.";

// Brand
const brandFile = path.join(root, "brands", `${brief.brand}.json`);
const brandOk = existsSync(brandFile);
if (!brandOk) notes.push(`Brand "${brief.brand}" not found in brands/. Copy brands/demo-light.json, edit it and register it in remotion/src/lib/brand.ts before building.`);

const chosen = [...cats].map((id) => cat[id]).filter(Boolean);
const components = [...new Set(chosen.flatMap((c) => c.components))];
const gaps = chosen.flatMap((c) =>
  c.status === "planned" ? [`${c.name}: not built yet — ${c.notes ?? "research and build an original component"}`] : (c.gaps ?? []).map((g) => `${c.name}: ${g}`),
);
// Registry resources to consult per category when it has gaps (see docs/research-system.md).
const RESEARCH_MAP = {
  "logo-animation": ["codepen", "remotion-docs"],
  "3d-product": ["threejs", "remotion-docs"],
  "saas-launch": ["motion-dev", "remotion-skills"],
  "screen-recording": ["remotion-docs", "remotion-skills"],
  educational: ["manim", "lottiefiles", "remotion-docs"],
  "code-animation": ["codepen", "remotion-docs"],
  infographics: ["codepen", "remotion-docs"],
  "premium-transitions": ["motion-dev", "gsap", "remotion-docs"],
  documentary: ["remotion-docs", "lottiefiles"],
};
const registry = JSON.parse(readFileSync(path.join(root, "catalog/resource-registry.json"), "utf8"));
const reg = Object.fromEntries(registry.resources.map((r) => [r.id, r]));
const research = chosen
  .filter((c) => c.status !== "available")
  .flatMap((c) => [
    ...(c.prompt_motion_category ? [`${c.name}: Prompt Motion "${c.prompt_motion_category}" (inspiration)`] : []),
    ...(RESEARCH_MAP[c.id] ?? []).map((id) => `${c.name}: ${id} ${reg[id]?.url ?? ""} (${reg[id]?.role}; ${reg[id]?.approval})`),
  ]);
if (research.length) research.unshift("First check catalog/references.json research_log for an entry under 180 days old");

const plan = {
  brief,
  template: p.template ? `${p.template} (${catalog.templates[p.template].beats.join(" → ")})` : "No ready template — compose from components",
  compositions: p.template ? brief.formats.map((f) => `${p.template}-${f}`) : [],
  handoff,
  categories: chosen.map((c) => `${c.name} [${c.status}]`),
  techniques: [...new Set(chosen.flatMap((c) => c.techniques))],
  components,
  personality: `${personality} (suggested from audience; the brand profile's personality wins unless the brief says otherwise)`,
  typography,
  brand: brandOk ? `brands/${brief.brand}.json` : `MISSING: brands/${brief.brand}.json`,
  gaps,
  research,
  notes,
  qc: [
    "cd remotion && npm run typecheck",
    `cd remotion && node scripts/qc.mjs --stills-only --brand ${brief.brand}${p.template ? ` --comp ${p.template}-${brief.formats[0]}` : ""}`,
    "Look at every contact sheet and the TypeSpecimen still; fix; then run without --stills-only and check report.md",
  ],
};

if (argv.includes("--json")) {
  console.log(JSON.stringify(plan, null, 2));
} else {
  const list = (a) => (a.length ? a.map((x) => `- ${x}`).join("\n") : "- none");
  console.log(`# Motion plan

**Brief:** purpose=${brief.purpose} · audience=${brief.audience} · footage=${brief.footage} · voiceover=${brief.voiceover} · lang=${brief.lang} · formats=${brief.formats.join(", ")} · brand=${brief.brand}

**Start from:** ${plan.template}
${plan.compositions.length ? `**Compositions:** ${plan.compositions.join(", ")}\n` : ""}${handoff ? `**Hand off to:** ${handoff}\n` : ""}
**Categories:**
${list(plan.categories)}

**Techniques:**
${list(plan.techniques)}

**Library components:** ${components.join(", ") || "none"}

**Motion personality:** ${plan.personality}

**Typography:** ${typography}

**Brand:** ${plan.brand}

**Gaps (build original components if the video needs them):**
${list(gaps)}

**Research if needed:**
${list(research)}

**Notes:**
${list(notes)}

**QC:**
${list(plan.qc)}`);
}
