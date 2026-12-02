#!/usr/bin/env node
// Installs/updates the mastermind-video-editing skill into Claude Code's skills folder.
//
//   node scripts/install-skill.mjs                 # ~/.claude/skills/mastermind-video-editing
//   node scripts/install-skill.mjs --target <dir>  # another agent's skills folder
//   node scripts/install-skill.mjs --check         # report whether the installed copy is in sync
//
// It only touches <target>/mastermind-video-editing/SKILL.md and backs up a differing copy first.

import { copyFileSync, existsSync, mkdirSync, readFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const src = path.join(root, "skills", "mastermind-video-editing", "SKILL.md");
const args = process.argv.slice(2);
const ti = args.indexOf("--target");
const targetRoot = ti >= 0 ? path.resolve(args[ti + 1]) : path.join(os.homedir(), ".claude", "skills");
const dest = path.join(targetRoot, "mastermind-video-editing", "SKILL.md");

const same = existsSync(dest) && readFileSync(dest, "utf8") === readFileSync(src, "utf8");

if (args.includes("--check")) {
  console.log(same ? `In sync: ${dest}` : existsSync(dest) ? `OUT OF SYNC: ${dest}` : `Not installed: ${dest}`);
  process.exit(same ? 0 : 1);
}
if (same) {
  console.log(`Already up to date: ${dest}`);
  process.exit(0);
}
mkdirSync(path.dirname(dest), { recursive: true });
if (existsSync(dest)) {
  const backup = `${dest}.bak-${new Date().toISOString().replace(/[:.]/g, "-")}`;
  copyFileSync(dest, backup);
  console.log(`Backed up previous copy -> ${backup}`);
}
copyFileSync(src, dest);
console.log(`Installed ${src} -> ${dest}`);
console.log(`\nNext: tell Claude Code where this folder is (optional), or keep it at ${root}.`);
console.log(`Set MVES_HOME=${root} if you move it.`);
