// The published site: GitHub Pages serves this commit's page (version, data and script byte for byte), and the
// simulation walks there from the bay plan to the order without an error.
// Prints LIVE SITE OK. Usage: NODE_PATH=<global modules> node tests/live_site.mjs <site address>
import { readFileSync } from "node:fs";
import path from "node:path";
import { APP_ROOT, launchBrowser } from "./lib/harness.mjs";
import { PATHS, settle } from "./lib/walk.mjs";

const site = process.argv[2];
if (!site) { console.log("usage: node tests/live_site.mjs <https://owner.github.io/repository/>"); process.exit(2); }
const fails = [];
for (const f of ["index.html", "js/app.js", "js/engine.js", "data/voyage.js", "css/app.css"]) {
  let got = "";
  for (let i = 0; i < 20 && got !== readFileSync(path.join(APP_ROOT, f), "utf8"); i++) {
    const r = await fetch(new URL(f, site), { cache: "no-store" });
    got = r.ok ? await r.text() : "";
    if (got !== readFileSync(path.join(APP_ROOT, f), "utf8")) await new Promise((res) => setTimeout(res, 30000));
  }
  if (got !== readFileSync(path.join(APP_ROOT, f), "utf8")) fails.push(`${f} on the site differs from this commit`);
}
const browser = await launchBrowser();
const page = await (await browser.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
await page.goto(new URL("?guide=0", site).href);
await page.waitForSelector('html[data-boot="ready"]', { timeout: 30000 });
for (const [, act] of PATHS.main) { if (typeof act === "string") await page.click(act); await settle(page); }
const claim = await page.evaluate(() => document.querySelector("#claim").innerText);
if (!/Rotterdam/.test(claim)) fails.push(`the walk ended on "${claim}"`);
if (errors.length) fails.push(`page errors: ${errors.join(" | ")}`);
await browser.close();
for (const f of fails) console.log(`FAIL  ${f}`);
if (fails.length) process.exit(1);
console.log(`${site} serves this commit, and the simulation walks to the order.`);
console.log("LIVE SITE OK");
