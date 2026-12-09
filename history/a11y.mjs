// Gate oracle: the page works by keyboard alone, shows where the focus is, keeps still under reduced motion,
// and its own text keeps 4.5:1 contrast in both themes.
//   keyboard   From the first step to the order, only Tab, Shift+Tab and Enter: each action in the bar is reached
//              by Tab and pressed by Enter. Every element the focus stops on shows a ring (an outline of 2 px or
//              more, or a box shadow). Then Home, the arrow keys and the digits move between the steps.
//   motion     With prefers-reduced-motion, the modem test ends at once, no highlighter draws, and the page's own
//              transitions are off.
//   contrast   Each text the page styles itself, measured on the background it stands on, in light and dark.
// Controls: a focus ring removed by a planted style must be caught, and a planted pale text must fail contrast.
// Prints A11Y OK. Usage: NODE_PATH=<global modules> node history/a11y.mjs
import { APP_ROOT, launchBrowser, serveStatic, openApp } from "../tests/lib/harness.mjs";
import { settle } from "../tests/lib/walk.mjs";

const ORDER = ["act-load", "act-next", "act-plan", "act-next", "act-crew-inform", "act-next", "act-test", "act-next", "act-send", "act-next", "act-next", "act-port-rotterdam"];
// A planted style, through a constructed style sheet: the page's security policy blocks a <style> tag.
const plantStyle = (p, css) => p.evaluate((c) => { const s = new CSSStyleSheet(); s.replaceSync(c); document.adoptedStyleSheets = [...document.adoptedStyleSheets, s]; }, css);
const ring = () => {
  const el = document.activeElement;
  if (!el || el === document.body) return { ok: true, what: "body" };
  const cs = getComputedStyle(el);
  const outline = cs.outlineStyle !== "none" && parseFloat(cs.outlineWidth) >= 2;
  const shadow = cs.boxShadow && cs.boxShadow !== "none";
  return { ok: outline || shadow, what: `<${el.tagName.toLowerCase()}${el.id ? `#${el.id}` : ""}> "${(el.innerText || el.getAttribute("aria-label") || "").trim().slice(0, 30)}"` };
};

async function keyboardWalk(browser, base, plant = false) {
  const problems = [];
  const p = await openApp(browser, base, { query: "?guide=0" });
  if (plant) await plantStyle(p, "#move button:focus-visible, #move button:focus { outline: none !important; box-shadow: none !important; }");
  let stops = 0;
  for (const id of ORDER) {
    let found = false;
    for (let i = 0; i < 90 && !found; i++) {
      await p.keyboard.press("Tab");
      const r = await p.evaluate(ring);
      stops += 1;
      if (!r.ok) problems.push(`no focus ring on ${r.what}`);
      found = await p.evaluate((x) => document.activeElement?.id === x, id);
    }
    if (!found) { problems.push(`Tab never reached #${id} on step ${await p.evaluate(() => document.body.dataset.step)}`); break; }
    await p.keyboard.press("Enter");
    await settle(p);
  }
  const end = await p.evaluate(() => ({ step: document.body.dataset.step, claim: document.querySelector("#claim").innerText }));
  if (!plant && !(end.step === "resupply" && /Rotterdam/.test(end.claim))) problems.push(`the keyboard walk ended on ${end.step}: "${end.claim}"`);
  // keys between the steps
  if (!plant) {
    await p.evaluate(() => document.querySelector("#claim").focus());
    const at = async () => p.evaluate(() => document.body.dataset.step);
    await p.keyboard.press("Home"); if ((await at()) !== "load") problems.push("Home does not open step 1");
    await p.keyboard.press("ArrowRight"); if ((await at()) !== "watch") problems.push("ArrowRight does not open step 2");
    await p.keyboard.press("ArrowRight"); await p.keyboard.press("ArrowRight"); await p.keyboard.press("ArrowRight");
    if ((await at()) !== "report") problems.push("three ArrowRight presses do not open step 5");
    await p.keyboard.press("5"); if ((await at()) !== "report") problems.push("a digit key moves the step: only arrows, Page keys and Home do");
    await p.keyboard.press("ArrowLeft"); if ((await at()) !== "repair") problems.push("ArrowLeft does not go back");
    // an arrow pressed on a button in the bar belongs to the button, not to the steps
    await p.evaluate(() => document.querySelector("#move button")?.focus());
    await p.keyboard.press("ArrowRight"); if ((await at()) !== "repair") problems.push("ArrowRight on a bar button moves the step");
  }
  if (p.errors.length) problems.push(`page errors ${p.errors.join(" | ")}`);
  await p.context().close();
  return { problems: [...new Set(problems)], stops };
}

async function motion(browser, base) {
  const problems = [];
  const p = await openApp(browser, base, { query: "?guide=0&step=repair", reduced: true });
  await p.click("#act-test");
  await p.waitForTimeout(50);
  const s = await p.evaluate(() => ({ claim: document.querySelector("#claim").innerText, drawing: document.querySelectorAll("[data-vc-draw]").length, t: getComputedStyle(document.querySelector(".test-row")).transitionDuration }));
  if (!/passes/.test(s.claim)) problems.push(`with reduced motion the modem test still runs step by step ("${s.claim}")`);
  if (s.drawing) problems.push(`${s.drawing} highlighter(s) draw under reduced motion`);
  // Vici's reduced motion leaves 0.01 ms, which no eye sees; anything from 1 ms up counts as a transition.
  if (s.t.split(",").some((d) => parseFloat(d) >= 0.001)) problems.push(`the test rows still transition (${s.t})`);
  await p.context().close();
  return problems;
}

const SELECTORS = [".relation", ".stage-note", ".legend li", ".deck-side span", ".deck-bays span", ".counts", ".compare-h", ".compare-n", ".compare-v", ".vc-bars__label small", ".raw summary", ".bay-title", ".bay-axis span", ".alarm-table td", ".do li", ".msg-state", ".test-d", ".test-row strong", ".sheet .ai-cell", ".sheet .from", ".sheet .rn", ".sheet thead th", ".flow-steps li", ".flow-h", ".checks th", ".checks td", ".pipe li", ".others", ".log summary", ".vc-stat__note", "#move-text"];
const contrastProbe = (selectors) => {
  const parse = (c) => { const m = c.match(/[\d.]+/g); return m ? m.map(Number) : null; };
  const lum = ([r, g, b]) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
  const bgOf = (el) => { for (let e = el; e; e = e.parentElement) { const c = parse(getComputedStyle(e).backgroundColor); if (c && (c.length < 4 || c[3] > 0.5)) return c; } return [255, 255, 255]; };
  const out = [];
  for (const sel of selectors) for (const el of document.querySelectorAll(sel)) {
    if (!el.getClientRects().length || !el.innerText.trim()) continue;
    const fg = parse(getComputedStyle(el).color), bg = bgOf(el);
    const [a, b] = [lum(fg), lum(bg)].sort((x, y) => y - x);
    const ratio = (a + 0.05) / (b + 0.05);
    if (ratio < 4.5) out.push(`${sel} "${el.innerText.trim().slice(0, 24)}" ${ratio.toFixed(2)}:1`);
  }
  return out;
};
async function contrast(browser, base, plant = false) {
  const problems = [];
  let measured = 0;
  for (const dark of [false, true]) for (const step of ["load", "watch", "alarm", "repair", "report", "check", "resupply"]) {
    const p = await openApp(browser, base, { query: `?guide=0&step=${step}`, dark });
    if (step === "load") await p.click("#act-load");
    if (step === "repair") { await p.click("#act-test"); await settle(p); }
    await p.evaluate(() => document.querySelectorAll("details").forEach((d) => { d.open = true; }));
    if (plant) await plantStyle(p, ".vc-stat__note { color: #dddddd !important; }");
    measured += await p.evaluate((s) => s.reduce((n, sel) => n + document.querySelectorAll(sel).length, 0), SELECTORS);
    for (const x of await p.evaluate(contrastProbe, SELECTORS)) problems.push(`${dark ? "dark" : "light"}, ${step}: ${x}`);
    await p.context().close();
  }
  return { problems: [...new Set(problems)], measured };
}

const { base, close } = await serveStatic(APP_ROOT, 0);
const browser = await launchBrowser();
const ctlRing = await keyboardWalk(browser, base, true);
const ctlContrast = await contrast(browser, base, true);
const controls = [["a focus ring removed from the bar's buttons", ctlRing.problems.some((x) => /no focus ring/.test(x))], ["a pale note under a key figure", ctlContrast.problems.some((x) => /vc-stat__note/.test(x))]];
for (const [what, fine] of controls) console.log(`${fine ? "PASS" : "FAIL"}  control: ${what}`);
if (controls.some(([, fine]) => !fine)) { await browser.close(); await close(); process.exit(1); }
const kb = await keyboardWalk(browser, base);
const mo = await motion(browser, base);
const co = await contrast(browser, base);
await browser.close();
await close();
const all = [...kb.problems.map((x) => `keyboard: ${x}`), ...mo.map((x) => `motion: ${x}`), ...co.problems.map((x) => `contrast: ${x}`)];
for (const x of all) console.log(`FAIL  ${x}`);
console.log(`\nKeyboard: ${ORDER.length} actions through ${kb.stops} focus stops. Contrast: ${co.measured} text elements on 14 screens. ${all.length} problem(s).`);
if (all.length) process.exit(1);
console.log("A11Y OK");
