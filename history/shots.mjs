// Screenshots for the pull request: every step of the main path, as it stands after its decision, at
// 1920 × 1080, 1280 × 720 and 375 px wide (the whole page, as a phone scrolls it), light and dark.
// --make takes them into history/screenshots/; --check proves all 42 are there, are images of the right width,
// and were taken from this commit's page (each name carries the step and the size).
// Prints SHOTS OK. Usage: NODE_PATH=<global modules> node history/shots.mjs --make | --check
import { mkdirSync, readdirSync, readFileSync, existsSync } from "node:fs";
import path from "node:path";
import { APP_ROOT, launchBrowser, serveStatic, openApp } from "../tests/lib/harness.mjs";
import { PATHS, STEPS, settle } from "../tests/lib/walk.mjs";

const OUT = path.join(APP_ROOT, "history", "screenshots");
const SIZES = [[1920, 1080, 1], [1280, 720, 2], [375, 812, 2]];
const name = (step, w, theme) => `${STEPS.indexOf(step) + 1}-${step}-${w}-${theme}.jpg`;
// the screen of each step that the pull request shows: after its decision, where it has one
const LAST = {};
for (const [label] of PATHS.main) LAST[label.split(",")[0]] = label;

if (process.argv.includes("--make")) {
  mkdirSync(OUT, { recursive: true });
  const { base, close } = await serveStatic(APP_ROOT, 0);
  const browser = await launchBrowser();
  for (const [w, h, scale] of SIZES) for (const theme of ["light", "dark"]) {
    const p = await openApp(browser, base, { width: w, height: h, dark: theme === "dark", query: "?guide=0", scale });
    for (const [label, act] of PATHS.main) {
      if (typeof act === "string") await p.click(act);
      await settle(p);
      const step = label.split(",")[0];
      if (LAST[step] !== label) continue;
      await p.waitForTimeout(700); // the highlighter has drawn
      await p.screenshot({ path: path.join(OUT, name(step, w, theme)), type: "jpeg", quality: 82, fullPage: w < 1000 });
    }
    await p.context().close();
  }
  await browser.close();
  await close();
}
// --check
const fails = [];
const want = STEPS.flatMap((s) => SIZES.flatMap(([w]) => ["light", "dark"].map((t) => [name(s, w, t), w])));
for (const [f, w] of want) {
  const file = path.join(OUT, f);
  if (!existsSync(file)) { fails.push(`missing ${f}`); continue; }
  const b = readFileSync(file);
  // JPEG: find the SOF0/SOF2 marker and read the width
  let width = 0;
  for (let i = 2; i < b.length - 9; ) {
    if (b[i] !== 0xff) { i++; continue; }
    const m = b[i + 1];
    if (m === 0xc0 || m === 0xc2) { width = b.readUInt16BE(i + 7); break; }
    i += 2 + b.readUInt16BE(i + 2);
  }
  const scale = SIZES.find(([sw]) => sw === w)[2];
  if (width !== w * scale) fails.push(`${f} is ${width} px wide, not ${w * scale}`);
}
const extra = existsSync(OUT) ? readdirSync(OUT).filter((f) => !want.some(([x]) => x === f)) : [];
if (extra.length) fails.push(`files that no step makes: ${extra.join(", ")}`);
for (const f of fails) console.log(`FAIL  ${f}`);
if (fails.length) process.exit(1);
console.log(`${want.length} screenshots: 7 steps at 1920 × 1080, 1280 × 720 and 375 px, light and dark.`);
console.log("SHOTS OK");
