// Runs every suite and gate oracle one after another (browser suites collide side by side) and prints one line.
// Usage: NODE_PATH="$(npm root -g)" node tests/run-all.mjs   (CI runs the same; IDLE_MS shortens the idle gate)
import { spawnSync } from "node:child_process";
import path from "node:path";
import { APP_ROOT, viciDir } from "./lib/harness.mjs";

const VICI = viciDir();
const SUITES = [
  ["Vici's page check", [path.join(VICI || "../ViciDesign", "integrations/claude/skills/vici/scripts/check-page.mjs"), "index.html"], "PAGE OK"],
  ["Vici copy", ["tests/vici-copy.mjs"], "VICI COPY OK"],
  ["engine", ["tests/engine.mjs"], "ENGINE OK"],
  ["story", ["tests/story.mjs"], "STORY OK"],
  ["simulation only", ["tests/simulation-only.mjs"], "SIMULATION ONLY OK"],
  ["page icon", ["tests/page-icon.mjs"], "PAGE ICON OK"],
  ["docs", ["tests/docs.mjs"], "DOCS OK"],
  ["screens", ["history/run-checks.mjs"], "RUN CHECKS OK"],
  ["layout", ["history/layout.mjs"], "LAYOUT OK"],
  ["guide", ["history/guide-check.mjs"], "GUIDE BEHAVIOUR OK"],
  ["keyboard, motion, contrast", ["history/a11y.mjs"], "A11Y OK"],
  ["words", ["history/words.mjs"], "WORDS OK"],
  ["idle", ["history/idle-gate.mjs"], "IDLE GATE OK"]
];
let passed = 0;
for (const [name, args, token] of SUITES) {
  const r = spawnSync(process.execPath, args, { cwd: APP_ROOT, env: process.env, encoding: "utf8" });
  const out = `${r.stdout}${r.stderr}`;
  const ok = r.status === 0 && out.includes(token);
  passed += ok ? 1 : 0;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}`);
  if (!ok) console.log(out.split("\n").slice(-25).join("\n"));
}
console.log(passed === SUITES.length ? `ALL SUITES PASSED (${passed} of ${SUITES.length})` : `${SUITES.length - passed} of ${SUITES.length} suites failed`);
process.exit(passed === SUITES.length ? 0 : 1);
