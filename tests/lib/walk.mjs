// The walks every browser oracle takes: each path presses what a presenter would press, from the bay plan to
// the order, and hands every screen on the way to the caller. The main path is the guide's; the other path
// takes every other choice (full round, crew only, no part used and a limited unit, a costlier port, Undo,
// and leaving the order to head office), so the checks see every screen the page can draw.
import { openApp } from "./harness.mjs";

export const STEPS = ["load", "watch", "alarm", "repair", "report", "check", "resupply"];

const MAIN = [
  ["load, before", null], ["load, loaded", "#act-load"],
  ["watch, before", "#act-next"], ["watch, planned from the app", "#act-plan"],
  ["alarm, before", "#act-next"], ["alarm, crew sent and owner informed", "#act-crew-inform"],
  ["repair, before", "#act-next"], ["repair, tested", "#act-test"],
  ["report, before", "#act-next"], ["report, sent", "#act-send"],
  ["check", "#act-next"],
  ["resupply, before", "#act-next"], ["resupply, ordered to Rotterdam", "#act-port-rotterdam"]
];
const OTHER = [
  ["load, loaded", "#act-load"],
  ["watch, before", "#act-next"], ["watch, full round", "#act-full"],
  ["alarm, before", "#act-next"], ["alarm, crew only", "#act-crew-only"],
  ["repair, before", "#act-next"], ["repair, no part and limited, tested", async (p) => {
    await p.fill("#f-motor", "0"); await p.check('input[name="f-state"][value="Works with limits"]'); await p.click("#act-test");
  }],
  ["report, before", "#act-next"], ["report, back to the form and on", async (p) => { await p.click("#act-back-form"); await p.waitForTimeout(150); await p.click("#act-next"); }],
  ["report, sent", "#act-send"],
  ["check, the parts flag", "#act-next"],
  ["resupply, before", "#act-next"], ["resupply, ordered to Algeciras", "#act-port-algeciras"],
  ["resupply, undone", "#act-undo"], ["resupply, left to head office", "#act-rule"],
  ["resupply, undone again", "#act-undo"], ["resupply, ordered to Hamburg", "#act-port-hamburg"]
];
export const PATHS = { main: MAIN, other: OTHER };

/** Waits until the modem test on step 4 has finished (it runs inside the step and stops). */
export async function settle(p) {
  // The modem test on step 4 runs for about 2 s and shows a disabled Testing button until it ends.
  await p.waitForFunction(() => !document.querySelector("#act-testing") && !document.querySelector("#move-actions:empty"), null, { timeout: 10000 });
  await p.waitForTimeout(120);
}

/** Walks one path in a fresh page and calls visit(page, label) on every screen. */
export async function walk(browser, base, path, visit, opts = {}) {
  const p = await openApp(browser, base, { query: "?guide=0", ...opts });
  for (const [label, act] of PATHS[path]) {
    if (typeof act === "string") await p.click(act);
    else if (act) await act(p);
    await settle(p);
    await visit(p, `${path}: ${label}`);
  }
  return p;
}
