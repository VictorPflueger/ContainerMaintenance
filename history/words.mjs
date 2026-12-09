// Gate oracle: the words keep ASD-STE100 style and the house rules, on every screen of both paths, in the
// guide and in the list a count opens.
//   - a sentence has 25 words at most, and an instruction (the crew's steps on the alarm) 20 at most, as STE's
//     rules for descriptive and procedural writing set;
//   - no dash as punctuation: no en or em dash, and no hyphen with a space on both sides;
//   - British spelling: none of the American forms listed below;
//   - the page says lang="en-GB".
// Controls: a planted 30-word sentence, a planted dash and a planted "color" must each be caught.
// Prints WORDS OK. Usage: NODE_PATH=<global modules> node history/words.mjs
import { APP_ROOT, launchBrowser, serveStatic, openApp } from "../tests/lib/harness.mjs";
import { walk } from "../tests/lib/walk.mjs";

const AMERICAN = /\b(colors?|colored|center(s|ed)?|behaviors?|favou?rite(?<=favorite)|analyz\w*|organiz\w*|optimiz\w*|prioritiz\w*|realiz\w*|recogniz\w*|summariz\w*|utiliz\w*|minimiz\w*|maximiz\w*|standardiz\w*|catalog|defense|liters?|meters?|traveling|canceled|labeled|modeling|gray)\b/i;

const units = () => [...document.querySelectorAll(".vc-screen__head, .vc-screen__body, #move, dialog[open]")].flatMap((root) =>
  [...root.querySelectorAll("h1, h2, h3, p, li, td, th, figcaption, label, legend, summary, button, .vc-bars__label, caption, text")]
    .filter((el) => !el.closest("pre, [data-vc-verbatim]"))
    .map((el) => ({ text: (el.textContent || "").replace(/\s+/g, " ").trim(), step: !!el.closest("ol.do") })))
  .filter((u) => u.text);

function problemsOf(list) {
  const out = [];
  for (const { text, step } of list) {
    for (const s of text.split(/(?<=[.!?])\s+(?=[A-Z0-9“"])/)) {
      const words = s.split(/\s+/).filter((w) => /[A-Za-z0-9€]/.test(w)).length;
      const max = step ? 20 : 25;
      if (words > max) out.push(`${words} words, more than ${max}: "${s.slice(0, 80)}…"`);
    }
    if (/[–—]|\s-\s/.test(text)) out.push(`a dash as punctuation: "${text.slice(0, 80)}"`);
    const us = text.match(AMERICAN);
    if (us) out.push(`American spelling "${us[0]}": "${text.slice(0, 60)}"`);
  }
  return out;
}

const { base, close } = await serveStatic(APP_ROOT, 0);
const browser = await launchBrowser();
const problems = [];
let screens = 0;
let sentences = 0;
// controls
{
  const bad = [{ text: "This sentence is planted here on purpose with far too many words in it so that the oracle must count more than twenty five of them today.", step: false }];
  const dash = [{ text: "The fan stops – the air warms.", step: false }];
  const us = [{ text: "The color of the cell shows the age.", step: false }];
  const caught = [["a 30-word sentence", problemsOf(bad).length > 0], ["an en dash", problemsOf(dash).length > 0], ["color", problemsOf(us).length > 0], ["a clean sentence passes", problemsOf([{ text: "The crew checks each reefer by hand.", step: false }]).length === 0]];
  for (const [w, fine] of caught) console.log(`${fine ? "PASS" : "FAIL"}  control: ${w}`);
  if (caught.some(([, fine]) => !fine)) process.exit(1);
}
for (const path of ["main", "other"]) {
  const p = await walk(browser, base, path, async (pg, label) => {
    await pg.evaluate(() => document.querySelectorAll("#body details").forEach((d) => { d.open = true; }));
    const list = await pg.evaluate(units);
    screens += 1;
    sentences += list.length;
    for (const x of problemsOf(list)) problems.push(`${label}: ${x}`);
  });
  await p.context().close();
}
{
  const p = await openApp(browser, base, {});
  await p.waitForSelector("#guide[open]");
  const list = await p.evaluate(() => [...document.querySelectorAll("#guide h3, #guide p, #guide li, #guide td, #guide th, #guide caption")].map((el) => ({ text: el.textContent.replace(/\s+/g, " ").trim(), step: false })).filter((u) => u.text));
  for (const x of problemsOf(list)) problems.push(`the guide: ${x}`);
  const lang = await p.evaluate(() => document.documentElement.lang);
  if (lang !== "en-GB") problems.push(`lang is "${lang}", not en-GB`);
  const meta = await p.evaluate(() => [document.title, document.querySelector('meta[name="description"]').content].map((t) => ({ text: t, step: false })));
  for (const x of problemsOf(meta)) problems.push(`title or description: ${x}`);
  await p.context().close();
}
await browser.close();
await close();
const unique = [...new Set(problems)];
for (const x of unique.slice(0, 60)) console.log(`FAIL  ${x}`);
console.log(`\n${screens} screens and the guide, ${sentences} text blocks: ${unique.length} problem(s).`);
if (unique.length) process.exit(1);
console.log("WORDS OK");
