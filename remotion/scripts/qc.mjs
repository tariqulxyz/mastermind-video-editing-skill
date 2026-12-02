#!/usr/bin/env node
// Visual QC for the Mastermind Video Editing Skill templates.
//
//   node scripts/qc.mjs                       # all templates × all formats, stills + video
//   node scripts/qc.mjs --stills-only         # fast: keyframe stills + contact sheets only
//   node scripts/qc.mjs --comp KineticPromo-9x16 --brand demo-light
//   node scripts/qc.mjs --props '{"hook":"..."}'
//
// Output: remotion/qc/<run-id>/ with stills, contact sheets, MP4s and report.md/json.
// Checks: resolution, fps, duration, black segments, frozen segments, render errors.

import { bundle } from "@remotion/bundler";
import { getCompositions, renderMedia, renderStill } from "@remotion/renderer";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const args = process.argv.slice(2);
const flag = (name) => args.includes(`--${name}`);
const opt = (name) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : undefined;
};

const stillsOnly = flag("stills-only");
const brand = opt("brand");
const compFilter = opt("comp");
const extraProps = opt("props") ? JSON.parse(opt("props")) : {};
const inputProps = { ...(brand ? { brandId: brand } : {}), ...extraProps };
const runId = opt("run") ?? new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19) + (brand ? `-${brand}` : "");
const outDir = path.join(root, "qc", runId);
mkdirSync(outDir, { recursive: true });

const KEYFRAMES = [0.08, 0.25, 0.45, 0.65, 0.85, 0.98];

const ffprobe = (file) =>
  JSON.parse(
    execFileSync("ffprobe", ["-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height,r_frame_rate,nb_frames:format=duration", "-of", "json", file], {
      encoding: "utf8",
    }),
  );

// ffmpeg writes detection filter logs to stderr.
const runDetect = (file, filter) =>
  spawnSync("ffmpeg", ["-hide_banner", "-nostats", "-i", file, "-vf", filter, "-an", "-f", "null", "-"], { encoding: "utf8" }).stderr ?? "";

console.log(`Bundling ${path.join(root, "src/index.ts")} …`);
const serveUrl = await bundle({ entryPoint: path.join(root, "src/index.ts") });
const all = await getCompositions(serveUrl, { inputProps });
const comps = all.filter((c) => (compFilter ? c.id === compFilter : !c.id.startsWith("TypeSpecimen")));
if (comps.length === 0) {
  console.error(`No composition matches "${compFilter}". Available: ${all.map((c) => c.id).join(", ")}`);
  process.exit(1);
}

const results = [];

// Typography specimen for the chosen brand (or all brands).
for (const c of all.filter((c) => c.id.startsWith("TypeSpecimen") && (!brand || c.id === `TypeSpecimen-${brand}`))) {
  const file = path.join(outDir, `${c.id}.png`);
  await renderStill({ composition: c, serveUrl, output: file, imageFormat: "png", inputProps: c.props });
  console.log(`  ✓ ${c.id} → ${path.relative(root, file)}`);
  results.push({ id: c.id, type: "specimen", still: path.relative(outDir, file), issues: [] });
}

for (const comp of comps) {
  const t0 = Date.now();
  const dir = path.join(outDir, comp.id);
  mkdirSync(dir, { recursive: true });
  const props = { ...comp.props, ...inputProps };
  const issues = [];
  const entry = { id: comp.id, width: comp.width, height: comp.height, fps: comp.fps, durationInFrames: comp.durationInFrames, props, issues };

  try {
    const frames = KEYFRAMES.map((k) => Math.min(comp.durationInFrames - 1, Math.round(k * comp.durationInFrames)));
    for (const [i, frame] of frames.entries()) {
      await renderStill({ composition: comp, serveUrl, frame, output: path.join(dir, `f${String(i).padStart(2, "0")}.jpg`), imageFormat: "jpeg", jpegQuality: 85, inputProps: props });
    }
    entry.keyframes = frames;
    const sheet = path.join(outDir, `${comp.id}-sheet.jpg`);
    execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-framerate", "1", "-i", path.join(dir, "f%02d.jpg"), "-vf", `scale=-2:360,tile=${frames.length}x1:padding=8:margin=8:color=0x808080`, "-frames:v", "1", sheet]);
    entry.sheet = path.relative(outDir, sheet);

    if (!stillsOnly) {
      const mp4 = path.join(outDir, `${comp.id}.mp4`);
      await renderMedia({ composition: comp, serveUrl, codec: "h264", outputLocation: mp4, inputProps: props, logLevel: "error" });
      entry.video = path.relative(outDir, mp4);

      const probe = ffprobe(mp4);
      const s = probe.streams[0];
      const [num, den] = s.r_frame_rate.split("/").map(Number);
      const fps = num / den;
      const duration = Number(probe.format.duration);
      const expected = comp.durationInFrames / comp.fps;
      entry.probe = { width: s.width, height: s.height, fps, duration: Number(duration.toFixed(3)) };
      if (s.width !== comp.width || s.height !== comp.height) issues.push(`Resolution ${s.width}x${s.height}, expected ${comp.width}x${comp.height}`);
      if (Math.abs(fps - comp.fps) > 0.01) issues.push(`FPS ${fps}, expected ${comp.fps}`);
      if (Math.abs(duration - expected) > 0.1) issues.push(`Duration ${duration.toFixed(2)}s, expected ${expected.toFixed(2)}s`);

      const black = [...runDetect(mp4, "blackdetect=d=0.3:pix_th=0.06").matchAll(/black_start:([\d.]+) black_end:([\d.]+)/g)].map((m) => [Number(m[1]), Number(m[2])]);
      if (black.length) issues.push(`Black segments: ${black.map(([a, b]) => `${a}s–${b}s`).join(", ")}`);
      const frozen = [...runDetect(mp4, "freezedetect=n=0.001:d=2").matchAll(/freeze_start: ([\d.]+)[\s\S]*?freeze_duration: ([\d.]+)/g)].map((m) => [Number(m[1]), Number(m[2])]);
      if (frozen.length) issues.push(`Frozen (≥2s, no motion): ${frozen.map(([a, d]) => `${a}s for ${d}s`).join(", ")}`);
    }
  } catch (err) {
    issues.push(`Render error: ${err instanceof Error ? err.message : String(err)}`);
  }

  entry.seconds = Number(((Date.now() - t0) / 1000).toFixed(1));
  results.push(entry);
  console.log(`  ${issues.length ? "✗" : "✓"} ${comp.id} (${entry.seconds}s)${issues.length ? "\n      - " + issues.join("\n      - ") : ""}`);
}

const failed = results.filter((r) => r.issues.length);
writeFileSync(path.join(outDir, "report.json"), JSON.stringify({ runId, inputProps, stillsOnly, results }, null, 2));
const md = [
  `# QC report ${runId}`,
  "",
  `Mode: ${stillsOnly ? "stills only" : "stills + video"} · Props override: \`${JSON.stringify(inputProps)}\``,
  "",
  "| Composition | Size | Duration | Result | Contact sheet |",
  "|---|---|---|---|---|",
  ...results
    .filter((r) => r.type !== "specimen")
    .map((r) => `| ${r.id} | ${r.width}×${r.height} @${r.fps} | ${r.probe ? r.probe.duration + "s" : (r.durationInFrames / r.fps).toFixed(1) + "s (planned)"} | ${r.issues.length ? "✗ " + r.issues.join("; ") : "✓ pass"} | ${r.sheet ?? ""} |`),
  "",
  "## Manual review still required",
  "",
  "Automated checks can't judge taste. Open every contact sheet and confirm:",
  "- Every on-screen word is spelled correctly; Bangla conjuncts render (no □, no broken যুক্তাক্ষর).",
  "- Text stays inside safe areas and nothing is clipped or overlapping.",
  "- Hero lines stay readable ≥1 s; CTA is legible on a phone.",
  "- Brand colours, logo and claims are correct and approved.",
  "",
].join("\n");
writeFileSync(path.join(outDir, "report.md"), md);
console.log(`\n${results.length - failed.length}/${results.length} passed automated checks. Report: ${path.relative(root, path.join(outDir, "report.md"))}`);
process.exit(failed.length ? 1 : 0);
