// The page icon is one icon everywhere: Vici's cube in the band and on the loading screen, and the favicon
// draws Vici's own cube path (src/icons/cube.svg at the pinned commit) on Vici's merlot tile. The cube is the
// icon proposed for Reefer Watch's card on Victor's website (the "For the website" list).
// Prints PAGE ICON OK. Usage: node tests/page-icon.mjs
import { readFileSync } from "node:fs";
import path from "node:path";
import { APP_ROOT, viciDir } from "./lib/harness.mjs";

export const ICON = "cube";
const fails = [];
const html = readFileSync(path.join(APP_ROOT, "index.html"), "utf8");
const brand = (html.match(/class="vc-header__brand"><span class="vc-icon vc-icon--([a-z-]+)"/) || [])[1];
const boot = (html.match(/class="boot-brand"><span class="vc-icon vc-icon--([a-z-]+)/) || [])[1];
if (brand !== ICON) fails.push(`the band shows "${brand}"`);
if (boot !== ICON) fails.push(`the loading screen shows "${boot}"`);
if (!/<link rel="icon" href="favicon\.svg" type="image\/svg\+xml">/.test(html)) fails.push("the page links no favicon.svg");
const fav = readFileSync(path.join(APP_ROOT, "favicon.svg"), "utf8");
const vici = viciDir();
const d = vici ? (readFileSync(path.join(vici, "src", "icons", `${ICON}.svg`), "utf8").match(/<path d="([^"]+)"/) || [])[1] : null;
if (!d) fails.push("Vici's cube icon was not found");
else if (!fav.includes(`d="${d}"`)) fails.push("the favicon does not draw Vici's cube path");
if (!fav.includes('fill="#250010"') || !fav.includes('stroke="#f3ebe7"')) fails.push("the favicon is not on Vici's merlot tile with the cream icon");
const css = readFileSync(path.join(APP_ROOT, "vici", "dist", "vici.css"), "utf8");
if (!css.includes(`.vc-icon--${ICON}`)) fails.push(`Vici 2.0 has no vc-icon--${ICON}`);
for (const f of fails) console.log(`FAIL  ${f}`);
if (fails.length) process.exit(1);
console.log("PAGE ICON OK");
