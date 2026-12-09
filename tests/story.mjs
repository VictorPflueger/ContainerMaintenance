// The story holds, on the main path in Chromium:
//   - seven steps; each screen has a claim of 56 characters at most with its figure marked, an ask in the bar
//     of 75 characters at most, two panels each with its label and one exhibit, numbered by the step;
//   - each step shows at least one picture: the deck map, the bay section, a chart, bars, the report sheet,
//     a flow or the network diagram;
//   - every decision moves the key figure it names, and Undo puts it back;
//   - the guide's figures are the figures the walk shows, and every button the presenter's script names exists.
// Prints STORY OK. Usage: NODE_PATH=<global modules> node tests/story.mjs
import { APP_ROOT, launchBrowser, serveStatic, openApp } from "./lib/harness.mjs";
import { STEPS, settle } from "./lib/walk.mjs";

const PICTURES = ".deck, .bay, .chart svg, .vc-bars, .sheet, .flows, .pipe, .net";
// [button, the figure it must move, what the figure reads after]
const MOVES = [
  ["#act-load", null], ["#act-next", null],
  ["#act-plan", ["kpi-round", "1.3"]], ["#act-next", ["kpi-risk", "€1.24M"]],
  ["#act-crew-inform", null], ["#act-next", null],
  ["#act-test", ["kpi-risk", "€0"]], ["#act-next", null],
  ["#act-send", ["kpi-typed", "0"]], ["#act-next", null], ["#act-next", null],
  ["#act-port-rotterdam", ["kpi-supply", "€2,160"]]
];
const fails = [];
const { base, close } = await serveStatic(APP_ROOT, 0);
const browser = await launchBrowser();
const p = await openApp(browser, base, { query: "?guide=0" });
const value = (id) => p.evaluate((i) => { const v = document.querySelector(`#${i} .vc-stat__value`).cloneNode(true); v.querySelectorAll(".vc-stat__was, .vc-stat__unit").forEach((x) => x.remove()); return v.textContent.trim(); }, id);
const screen = () => p.evaluate((pics) => ({
  step: document.body.dataset.step,
  claim: document.querySelector("#claim").innerText.trim(),
  mark: document.querySelector("#claim mark")?.innerText.trim(),
  ask: document.querySelector("#move-text").innerText.trim(),
  panels: [...document.querySelectorAll("[data-vc-panel]")].map((x) => ({ label: x.querySelector(".vc-panel-label")?.innerText.trim(), no: x.querySelector(".vc-exhibit__no")?.innerText.trim() })),
  pictures: document.querySelectorAll(`.vc-screen__body :is(${pics})`).length,
  buttons: [...document.querySelectorAll("#move button")].map((b) => b.innerText.trim())
}), PICTURES);
const seen = new Set();
const buttons = new Set();
const shownFigures = new Set();
const look = async () => {
  const s = await screen();
  seen.add(s.step);
  s.buttons.forEach((b) => buttons.add(b));
  const n = STEPS.indexOf(s.step) + 1;
  if (s.claim.length > 56) fails.push(`${s.step}: claim of ${s.claim.length} characters: "${s.claim}"`);
  if (!s.mark || !s.claim.includes(s.mark)) fails.push(`${s.step}: claim without its mark`);
  if (s.ask.length > 75) fails.push(`${s.step}: ask of ${s.ask.length} characters: "${s.ask}"`);
  if (s.panels.length !== 2 || s.panels.some((x) => !x.label) || s.panels.map((x) => x.no).join() !== `Exhibit ${n}.1,Exhibit ${n}.2`) fails.push(`${s.step}: panels ${JSON.stringify(s.panels)}`);
  if (!s.pictures) fails.push(`${s.step}: no picture on the screen`);
  for (const id of ["kpi-round", "kpi-risk", "kpi-typed", "kpi-supply"]) shownFigures.add(`${id}=${await value(id)}`);
};
await look();
for (const [sel, move] of MOVES) {
  const before = move ? await value(move[0]) : null;
  await p.click(sel);
  if (sel === "#act-test" && !(await p.evaluate(() => matchMedia("(prefers-reduced-motion: reduce)").matches))) {
    const testing = await p.evaluate(() => { const b = document.querySelector("#act-testing"); return b ? { off: b.disabled, text: b.innerText } : null; });
    if (!testing || !testing.off || !/Testing/.test(testing.text)) fails.push(`during the modem test the bar shows no disabled Testing button: ${JSON.stringify(testing)}`);
    if (await p.evaluate(() => !!document.querySelector("#repair-form select:not([disabled])"))) fails.push("during the modem test the form can still change");
  }
  await settle(p);
  if (sel === "#act-next" && !move && (await p.evaluate(() => document.querySelectorAll(".vc-figures [data-vc-changed]").length))) fails.push(`a new step (${await p.evaluate(() => document.body.dataset.step)}) still shows the last step's highlighter`);
  if (sel === "#act-send" && !(await p.evaluate(() => !!document.querySelector("#act-xlsx")))) fails.push("after sending, the report has no .xlsx download");
  if (move) {
    const after = await value(move[0]);
    if (after === before) fails.push(`${sel} did not move ${move[0]} (${before})`);
    if (after !== move[1]) fails.push(`${sel}: ${move[0]} reads ${after}, not ${move[1]}`);
    const marked = await p.evaluate((i) => !!document.querySelector(`#${i} mark`) || !!document.querySelector(`#${i}[data-vc-changed]`), move[0]);
    if (!marked) fails.push(`${sel}: ${move[0]} moved without the highlighter`);
  }
  await look();
}
if (STEPS.some((s) => !seen.has(s))) fails.push(`steps never shown: ${STEPS.filter((s) => !seen.has(s))}`);
// the order shows in the stock chart: the motors arrive in Rotterdam before the last one goes
const chart = await p.evaluate(() => document.querySelector("#chart-stock svg")?.textContent || "");
if (!/Rotterdam, \+4/.test(chart) || /None left/.test(chart)) fails.push(`the stock chart after the Rotterdam order reads "${chart.replace(/\s+/g, " ").trim()}"`);
// Undo on the order puts the figure back
await p.click("#act-undo"); await settle(p);
if ((await value("kpi-supply")) !== "€5,010") fails.push(`Undo on the order leaves Resupply cost at ${await value("kpi-supply")}`);
// Undo on the round
await p.click("#steps [data-step='watch'] button"); await settle(p);
await p.click("#act-undo"); await settle(p);
if ((await value("kpi-round")) !== "3.5") fails.push(`Undo on the round: Deck round a day reads ${await value("kpi-round")}, not 3.5`);
if (await p.evaluate(() => !!document.querySelector("#kpi-round .vc-stat__was"))) fails.push("Undo brought the round back to 3.5 h, and the struck old value still shows");
// the guide against the walk
const guide = await p.evaluate(() => Object.fromEntries([...document.querySelectorAll("#guide [data-fig]")].map((x) => [x.dataset.fig, x.textContent.trim()])));
const want = { "round-old": "kpi-round=3.5", "round-app": "kpi-round=1.3", risk: "kpi-risk=€1.24M", "supply-old": "kpi-supply=€5,010", "supply-best": "kpi-supply=€2,160" };
for (const [fig, kv] of Object.entries(want)) {
  const shownValue = kv.split("=")[1];
  if (!guide[fig] || !guide[fig].startsWith(shownValue)) fails.push(`guide ${fig} reads "${guide[fig]}", the walk shows ${shownValue}`);
  if (!shownFigures.has(kv)) fails.push(`the walk never shows ${kv}`);
}
const script = await p.evaluate(() => [...document.querySelectorAll("#guide .vc-guide__path strong")].map((s) => s.textContent));
for (const line of script) {
  const m = line.match(/Press (.+?)\.$/);
  if (m && !buttons.has(m[1])) fails.push(`the guide says press "${m[1]}", which no button reads`);
}
if (script.length !== 7) fails.push(`the presenter's script has ${script.length} steps, not 7`);
if (p.errors.length) fails.push(`page errors ${p.errors.join(" | ")}`);
await browser.close();
await close();
for (const f of fails) console.log(`FAIL  ${f}`);
if (fails.length) process.exit(1);
console.log(`7 steps, ${MOVES.filter((m) => m[1]).length} figure moves and 2 Undos checked.`);
console.log("STORY OK");
