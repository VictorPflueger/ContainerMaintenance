// Gate oracle: the screen as Vici's layout guideline sets it, on every screen of both paths.
// At 1280 × 720 (a projector) and 1024 × 768, in light and dark:
//   - the band keeps one row, and the page neither scrolls nor runs wider than the window;
//   - the claim takes two lines at most, with its figure marked;
//   - the decision bar and the byline are in view, and the exhibits end above the bar (they scroll inside the body);
//   - at 1280 × 720, where the person picks a port, every port's cost stands in full above the bar.
// At 375 × 812 and 320 × 640 (phones, reflow): nothing runs wider than the screen, every action in the bar sits
// inside the screen's width, the stepper (which scrolls sideways, as Vici draws it) shows the current step,
// the decision bar is pinned to the bottom of the screen and takes 30 % of it at most, and no text is cut off sideways.
// Control: the same probe on a page whose port rows are made taller must report them under the bar.
// Prints LAYOUT OK. Usage: NODE_PATH=<global modules> node history/layout.mjs
import { APP_ROOT, launchBrowser, serveStatic, openApp } from "../tests/lib/harness.mjs";
import { PATHS, settle } from "../tests/lib/walk.mjs";

const desk = () => {
  const out = [];
  const root = document.documentElement;
  if (root.scrollWidth > innerWidth + 1) out.push(`the page is ${root.scrollWidth} px wide`);
  if (root.scrollHeight > innerHeight + 1) out.push(`the page scrolls to ${root.scrollHeight} px`);
  const mids = [".vc-header__brand", "#mode-tag", "#steps", "[data-vc-guide-open]", "[data-vc-theme-toggle]"].map((s) => { const r = document.querySelector(s).getBoundingClientRect(); return (r.top + r.bottom) / 2; });
  if (Math.max(...mids) - Math.min(...mids) > 16) out.push("the band runs to a second row");
  const claim = document.querySelector("#claim");
  const lines = Math.round(claim.getBoundingClientRect().height / parseFloat(getComputedStyle(claim).lineHeight));
  if (lines > 2) out.push(`the claim takes ${lines} lines ("${claim.innerText.trim()}")`);
  if (!claim.querySelector("mark")) out.push("the claim has no mark");
  const bar = document.querySelector("#move").getBoundingClientRect();
  const foot = document.querySelector(".vc-screen__foot").getBoundingClientRect();
  if (bar.top < 0 || bar.bottom > innerHeight + 1) out.push("the decision bar is out of view");
  if (foot.bottom > innerHeight + 1) out.push("the byline is out of view");
  const body = document.querySelector(".vc-screen__body").getBoundingClientRect();
  if (body.bottom > bar.top + 1) out.push("the exhibits run under the bar");
  for (const b of document.querySelectorAll("#move button")) { const r = b.getBoundingClientRect(); if (r.right > innerWidth + 1 || r.bottom > innerHeight + 1) out.push(`bar button "${b.innerText.trim()}" outside the window`); }
  if (innerWidth >= 1200 && document.body.dataset.step === "resupply") {
    const rows = [...document.querySelectorAll(".story-body .vc-bars__row")];
    const low = rows.filter((r) => r.getBoundingClientRect().bottom > bar.top + 1 || r.getBoundingClientRect().top < body.top - 1);
    if (!rows.length) out.push("no ports to pick from");
    if (low.length) out.push(`${low.length} of ${rows.length} ports not in full above the bar`);
  }
  return out;
};
const phone = () => {
  const out = [];
  const root = document.documentElement;
  if (root.scrollWidth > innerWidth + 1) out.push(`the page is ${root.scrollWidth} px wide on a ${innerWidth} px screen`);
  for (const b of document.querySelectorAll("#move button")) { const r = b.getBoundingClientRect(); if (r.width && (r.left < -1 || r.right > innerWidth + 1)) out.push(`"${b.innerText.trim()}" runs outside the screen`); }
  // The bar is pinned to the bottom of the screen: at the top of the page it already shows, and stays low.
  scrollTo(0, 0);
  const bar = document.querySelector("#move").getBoundingClientRect();
  if (Math.abs(bar.bottom - innerHeight) > 2) out.push(`the decision bar is not pinned to the bottom (it ends at ${Math.round(bar.bottom)} px of ${innerHeight})`);
  if (bar.height > innerHeight * 0.3) out.push(`the decision bar takes ${Math.round(bar.height)} px of ${innerHeight}`);
  // Vici's stepper scrolls sideways on a phone: the band stays inside the screen, and the current step shows.
  const steps = document.querySelector("#steps").getBoundingClientRect();
  if (steps.left < -1 || steps.right > innerWidth + 1) out.push("the stepper runs outside the screen");
  const cur = document.querySelector("#steps .vc-step--current button").getBoundingClientRect();
  if (cur.left < steps.left - 1 || cur.right > steps.right + 1) out.push("the current step is scrolled out of the stepper");
  for (const el of document.querySelectorAll(".vc-screen__main *")) {
    if (el.closest(".sheet-wrap, .raw, .vc-table-wrap, dialog")) continue;
    const r = el.getBoundingClientRect();
    if (r.width && r.right > innerWidth + 1) { out.push(`<${el.tagName.toLowerCase()} class="${el.className}"> runs to ${Math.round(r.right)} px`); break; }
  }
  return out;
};

const { base, close } = await serveStatic(APP_ROOT, 0);
const browser = await launchBrowser();
{
  const p = await openApp(browser, base, { query: "?guide=0&step=resupply" });
  await p.evaluate(() => document.querySelectorAll(".story-body .vc-bars__row").forEach((o) => { o.style.minHeight = "9rem"; }));
  const found = await p.evaluate(desk);
  await p.context().close();
  if (!found.some((x) => /ports not in full/.test(x))) { console.log(`FAIL  control: taller port rows were not caught (${found.join("; ")})`); process.exit(1); }
  console.log("PASS  control: taller port rows are caught under the bar");
}
{
  const p = await openApp(browser, base, { width: 375, height: 812, query: "?guide=0&step=resupply" });
  await p.evaluate(() => document.querySelector("#move").style.setProperty("position", "static", "important"));
  const found = await p.evaluate(phone);
  await p.context().close();
  if (!found.some((x) => /not pinned/.test(x))) { console.log(`FAIL  control: a bar that is not pinned was not caught (${found.join("; ")})`); process.exit(1); }
  console.log("PASS  control: a phone bar that is not pinned is caught");
}
const problems = [];
let screens = 0;
const sizes = [[1280, 720, desk], [1024, 768, desk], [375, 812, phone], [320, 640, phone]];
for (const [width, height, probe] of sizes) for (const dark of [false, true]) for (const path of Object.keys(PATHS)) {
  const at = `${width}×${height} ${dark ? "dark" : "light"}`;
  const p = await openApp(browser, base, { width, height, dark, query: "?guide=0" });
  for (const [label, act] of PATHS[path]) {
    if (typeof act === "string") await p.click(act);
    else if (act) await act(p);
    await settle(p);
    await p.waitForTimeout(60);
    screens += 1;
    for (const x of await p.evaluate(probe)) problems.push(`${at}, ${path}: ${label}: ${x}`);
  }
  if (p.errors.length) problems.push(`${at}, ${path}: page errors ${p.errors.join(" | ")}`);
  await p.context().close();
}
await browser.close();
await close();
const unique = [...new Set(problems)];
for (const x of unique.slice(0, 80)) console.log(`FAIL  ${x}`);
if (unique.length > 80) console.log(`… and ${unique.length - 80} more`);
console.log(`\n${screens} screens at 1280 × 720, 1024 × 768, 375 and 320 px, light and dark, both paths: ${unique.length} problem(s).`);
if (unique.length) process.exit(1);
console.log("LAYOUT OK");
