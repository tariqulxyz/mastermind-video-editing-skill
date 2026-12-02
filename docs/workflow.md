# Workflow: brief → plan → build → QC

## 1. Brief

| Input | Drives |
|---|---|
| **Purpose** | Template and motion categories (`scripts/select-motion.mjs` → `PURPOSES`) |
| **Audience** | Motion personality: calm (kids, parents, healthcare, B2B), confident (default), energetic (youth, social, events) |
| **Footage** | none → fully animated · talking-head → cut with `scripts/reel/reel.py`, then add lower thirds and callouts from this library · screen-recording → frame + zoom + callouts · product → push-ins / 3D · b-roll → documentary treatment |
| **Voiceover** | yes → word-timed cues from a transcript · no → text carries the message, longer hold times |
| **Language** | bn / bilingual → Bangla typography rules + TypeSpecimen check |
| **Brand** | `brands/<id>.json`: colours, fonts, logo, personality |
| **Formats** | 16x9, 9x16, 1x1. Each is laid out separately; nothing is cropped. |

## 2. Plan

```bash
node scripts/select-motion.mjs --purpose course-promo --audience students --lang bilingual --formats 9x16,1x1 --brand demo-light
```

The output lists the template, techniques, components, gaps and research pointers, plus the QC commands to run.

## 3. Build

**Reuse a template with new content.** Write the props to a JSON file:

```json
{
  "brandId": "demo-light",
  "kicker": "নতুন ব্যাচ · New batch",
  "hook": "...",
  "hookHighlight": ["..."],
  "benefits": ["...", "...", "..."],
  "ctaLabel": "...",
  "ctaSubLabel": "..."
}
```

```bash
cd remotion
npx remotion render src/index.ts KineticPromo-9x16 out/promo-9x16.mp4 --props=../my-props.json
```

**Custom video.** Copy `remotion/` into the project folder and compose from `src/components/`. Keep it outside this repo unless the work is improving the library itself.

**Gap.** Research (see `catalog/references.json`), build an original component, add it to the catalog, run QC, and open a branch for review.

## 4. Preview and QC

| Step | Command | What to look at |
|---|---|---|
| Type check | `npm run typecheck` | Must be clean |
| Live preview | `npm run studio` | Scrub timing, try props |
| Stills | `npm run qc:stills` (or `node scripts/qc.mjs --stills-only --comp X --brand Y`) | `qc/<run>/<Comp>-sheet.jpg` contact sheets (6 keyframes) and `TypeSpecimen-<brand>.png` |
| Full | `npm run qc` | MP4s plus `report.md`: resolution, fps, duration, black segments ≥0.3 s, frozen segments ≥2 s |

**Manual checklist** (automated checks can't judge these):

- Every word spelled exactly as approved; Bangla conjuncts intact; no □ glyphs
- Text inside safe areas; no clipping or overlaps; readable on a phone
- Hero text visible ≥1 s; 4-word lines ≥1.2 s
- Correct brand, logo, prices, claims and CTA; sample data labelled as sample
- Audio, when present: synced, not clipping, licensed

`qc/` and `out/` are git-ignored. Don't commit renders.
