// Gate oracle: nothing moves on by itself. Each state a presenter can leave the page in is opened in its own
// browser page and left alone for 30 s (IDLE_MS): the guide open on start, each of the seven steps before its
// decision, each step just decided, and step 4 just after the modem test started (the replay inside the step
// runs, ends and must then wait). Before and after, it reads the current step, the claim, the open dialog, the
// bar's words and the key figures; any change fails the gate. It also fails on a Play control or a countdown.
// Control: a page whose script presses the bar's button after 5 s must be caught, or the oracle fails.
// Prints IDLE GATE OK. Usage: NODE_PATH=<global modules> node history/idle-gate.mjs
import { APP_ROOT, launchBrowser, serveStatic, openApp } from "../tests/lib/harness.mjs";
import { STEPS, settle } from "../tests/lib/walk.mjs";

const IDLE_MS = Number(process.env.IDLE_MS || 30000);
const { base, close } = await serveStatic(APP_ROOT, 0);
const browser = await launchBrowser();
const read = (p) => p.evaluate(() => ({
  step: document.body.dataset.step,
  claim: document.querySelector("#claim")?.innerText.trim(),
  dialog: [...document.querySelectorAll("dialog[open]")].map((d) => d.id).join(","),
  bar: document.querySelector("#move")?.innerText.replace(/\s+/g, " ").trim(),
  figures: [...document.querySelectorAll(".vc-stat__value")].map((v) => v.innerText.replace(/\s+/g, " ")).join(" | "),
  play: [...document.querySelectorAll("button")].some((b) => /^(play|pause|resume|replay)$/i.test(b.innerText.trim())),
  countdown: /\bin \d+ ?s\b|next in|\bseconds? left\b/i.test(document.body.innerText) || !!document.querySelector("progress, [role='progressbar'], .vc-progress")
}));
const press = (sel) => async (p) => { await p.click(sel); await settle(p); };
const DECIDE = { load: "#act-load", watch: "#act-plan", alarm: "#act-crew-inform", repair: "#act-test", report: "#act-send", check: null, resupply: "#act-port-rotterdam" };
const STATES = [
  ["the guide open on start", "", null],
  ...STEPS.map((id, i) => [`step ${i + 1}, ${id}, before the decision`, `?guide=0&step=${id}`, null]),
  ...STEPS.filter((id) => DECIDE[id]).map((id) => [`step ${STEPS.indexOf(id) + 1}, ${id}, just decided`, `?guide=0&step=${id}`, press(DECIDE[id])]),
  ["step 4, repair, the modem test just started", "?guide=0&step=repair", async (p) => { await p.click("#act-test"); }]
];

async function hold(name, query, prepare, sabotage = false) {
  const p = await openApp(browser, base, { query });
  if (prepare) await prepare(p);
  if (name.includes("just started")) await settle(p); // the replay inside the step ends here, then must wait
  if (sabotage) await p.evaluate(() => setTimeout(() => document.querySelector("#move button")?.click(), 5000));
  await p.mouse.move(5, 5);
  const before = await read(p);
  await p.waitForTimeout(IDLE_MS);
  const after = await read(p);
  const problems = [];
  for (const k of ["step", "claim", "dialog", "bar", "figures"]) if (before[k] !== after[k]) problems.push(`${k} changed: "${before[k]}" to "${after[k]}"`);
  if (after.play) problems.push("a Play, Pause, Resume or Replay control");
  if (after.countdown) problems.push("a countdown or a progress bar on the page");
  if (p.errors.length) problems.push(`page errors: ${p.errors.join(" | ")}`);
  await p.context().close();
  return { name, before, problems };
}

const [control, ...results] = await Promise.all([
  hold("control: a script presses the bar's button after 5 s", "?guide=0&step=watch", null, true),
  ...STATES.map(([name, q, prep]) => hold(name, q, prep))
]);
await browser.close();
await close();
if (!control.problems.length) { console.log("FAIL  control: a page that moves by itself was not caught; the oracle can't be trusted"); process.exit(1); }
console.log(`PASS  control: caught (${control.problems[0]})`);
let failed = 0;
for (const r of results) {
  console.log(`${r.problems.length ? "FAIL" : "PASS"}  ${r.name}: held ${IDLE_MS / 1000} s on "${r.before.step}"${r.before.dialog ? ` with ${r.before.dialog} open` : ""}`);
  for (const x of r.problems) console.log(`        - ${x}`);
  failed += r.problems.length ? 1 : 0;
}
if (failed) { console.log(`\n${failed} of ${results.length} states moved.`); process.exit(1); }
console.log(`\n${results.length} states held ${IDLE_MS / 1000} s each with nothing moving.`);
console.log("IDLE GATE OK");
