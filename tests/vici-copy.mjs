// vici/dist and vici/assets are ViciDesign's, byte for byte, at the pinned commit; and the page's own files
// load nothing from another host (every src and href of the page's stylesheets, scripts, images and icon is a
// relative path into this folder).
// Control: a changed byte in a copy of one Vici file must be caught.
// Prints VICI COPY OK. Usage: node tests/vici-copy.mjs (with ViciDesign at ../ViciDesign or VICI_DIR)
import { readFileSync, readdirSync, statSync, existsSync } from "node:fs";
import { execFileSync } from "node:child_process";
import path from "node:path";
import { APP_ROOT, viciDir } from "./lib/harness.mjs";

export const PIN = "bc5a0e6c168528a2f8efdf2c28bbffa9fde5f235";
const VICI = viciDir();
if (!VICI) { console.log("FAIL  no ViciDesign checkout"); process.exit(1); }
const fails = [];
let head = "";
try { head = execFileSync("git", ["-C", VICI, "rev-parse", "HEAD"], { encoding: "utf8" }).trim(); } catch { /* not a git clone */ }
if (head !== PIN) fails.push(`ViciDesign checkout is at ${head || "an unknown commit"}, not the pin ${PIN}`);
const files = (dir) => readdirSync(dir).flatMap((f) => { const p = path.join(dir, f); return statSync(p).isDirectory() ? files(p) : [p]; });
const same = (a, b) => existsSync(b) && readFileSync(a).equals(readFileSync(b));
let count = 0;
for (const part of ["dist", "assets"]) {
  const theirs = files(path.join(VICI, part)).map((f) => path.relative(VICI, f)).sort();
  const ours = files(path.join(APP_ROOT, "vici", part)).map((f) => path.relative(path.join(APP_ROOT, "vici"), f)).sort();
  if (JSON.stringify(theirs) !== JSON.stringify(ours)) fails.push(`vici/${part} holds other files than ViciDesign's ${part}`);
  for (const f of theirs) { count += 1; if (!same(path.join(VICI, f), path.join(APP_ROOT, "vici", f))) fails.push(`vici/${f} differs from ViciDesign's`); }
}
// control: one byte changed must not compare equal
const probe = path.join(APP_ROOT, "vici", "dist", "vici.css");
const changed = Buffer.from(readFileSync(probe)); changed[10] ^= 1;
if (changed.equals(readFileSync(path.join(VICI, "dist", "vici.css")))) fails.push("control: a changed byte was not caught");
// nothing from another host
const html = readFileSync(path.join(APP_ROOT, "index.html"), "utf8").replace(/<!--[\s\S]*?-->/g, "");
for (const m of html.matchAll(/<(script|link|img)\b[^>]*\b(?:src|href)="([^"]+)"/g)) {
  if (/^[a-z]+:|^\/\//i.test(m[2])) fails.push(`<${m[1]}> loads ${m[2]} from another host`);
}
for (const f of [...files(path.join(APP_ROOT, "js")), ...files(path.join(APP_ROOT, "css"))]) {
  const t = readFileSync(f, "utf8");
  if (/\b(fetch|XMLHttpRequest|WebSocket|EventSource|sendBeacon)\b/.test(t) || /url\(\s*["']?(https?:)?\/\//.test(t)) fails.push(`${path.relative(APP_ROOT, f)} reaches out to the network`);
}
for (const f of fails) console.log(`FAIL  ${f}`);
console.log(`${count} Vici files compared with ViciDesign ${PIN.slice(0, 7)}.`);
if (fails.length) process.exit(1);
console.log("VICI COPY OK");
