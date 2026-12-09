// The engine against independent recounts: nothing here calls the engine to get the figure it checks. Each
// figure is counted again from the raw data with code of its own (regular expressions on the BAPLIE text,
// sums by hand) and compared with what js/engine.js gives the page.
// Prints ENGINE OK. Usage: node tests/engine.mjs
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(import.meta.url);
const E = require(path.join(ROOT, "js", "engine.js"));
const box = { window: {} };
vm.createContext(box);
vm.runInContext(readFileSync(path.join(ROOT, "data", "voyage.js"), "utf8"), box);
const D = box.window.CM_DATA;

const fails = [];
let n = 0;
const ok = (cond, what) => { n += 1; if (!cond) fails.push(what); };
const near = (a, b, eps = 1e-9) => Math.abs(a - b) <= eps;

// ---- the data file is the generator's output -------------------------------------------------------
const gen = (() => { try { return execFileSync(process.execPath, [path.join(ROOT, "tools", "build-data.mjs"), "--check"], { encoding: "utf8" }); } catch (e) { return String(e.stdout); } })();
ok(/DATA CURRENT/.test(gen), `data/voyage.js is not the generator's output: ${gen.trim()}`);

// ---- BAPLIE: counted with regular expressions on the raw text -------------------------------------
const raw = D.baplie;
const plan = E.parseBaplie(raw);
const slots = [...raw.matchAll(/^LOC\+147\+0(\d{2})(\d{2})(\d{2})::5'$/gm)];
const temps = (raw.match(/^TMP\+2\+/gm) || []).length;
const dgs = (raw.match(/^DGS\+IMD\+/gm) || []).length;
const cnt = Number((raw.match(/^CNT\+8:(\d+)'$/m) || [])[1]);
ok(plan.counts.containers === slots.length, `containers: engine ${plan.counts.containers}, slots in the file ${slots.length}`);
ok(plan.counts.containers === cnt, `containers: engine ${plan.counts.containers}, CNT segment ${cnt}`);
ok(plan.counts.reefers === temps, `reefers: engine ${plan.counts.reefers}, TMP segments ${temps}`);
ok(plan.counts.dg === dgs, `dangerous goods: engine ${plan.counts.dg}, DGS segments ${dgs}`);
ok(plan.counts.deck === slots.filter((m) => Number(m[3]) >= 80).length, "deck count differs from tiers 80 and up");
ok(plan.counts.deck + plan.counts.hold === plan.counts.containers, "deck and hold don't add up");
ok(new Set(slots.map((m) => m.slice(1).join(""))).size === slots.length, "two containers share a slot");
const segCount = raw.split("\n").filter((l) => !/^UN[BZ]/.test(l)).length;
const unt = Number((raw.match(/^UNT\+(\d+)\+1'$/m) || [])[1]);
ok(unt === segCount, `UNT says ${unt} segments, the message has ${segCount} from UNH to UNT`);
// ISO 6346 check digits, computed here on their own
const letter = (() => { const m = {}; let v = 10; for (let c = 65; c <= 90; c++) { if (v % 11 === 0) v++; m[String.fromCharCode(c)] = v; v++; } return m; })();
const digitOk = (no) => { const s = [...no.slice(0, 10)].reduce((a, ch, i) => a + (/\d/.test(ch) ? Number(ch) : letter[ch]) * 2 ** i, 0); return (s % 11) % 10 === Number(no[10]); };
const nos = [...raw.matchAll(/^EQD\+CN\+([A-Z]{4}\d{7})\+/gm)].map((m) => m[1]);
ok(nos.length === slots.length && nos.every(digitOk), "a container number fails its ISO 6346 check digit");
// reefers in the plan are the reefers with modems and owners
const reeferNos = new Set(plan.units.filter((u) => u.reefer).map((u) => u.no));
ok(D.reefers.length === reeferNos.size && D.reefers.every((r) => reeferNos.has(r.no)), "the owner list and the bay plan's reefers differ");
ok(plan.units.filter((u) => u.reefer).every((u) => u.deck && u.lo < u.set && u.set < u.hi && u.cargo), "a reefer is below deck or its range is wrong");

// ---- the last checks and the round -----------------------------------------------------------------
const hours = D.reefers.map((r) => r.lastCheckHours);
const byHand = [hours.filter((h) => h < 6).length, hours.filter((h) => h >= 6 && h < 24).length, hours.filter((h) => h >= 24).length];
ok(byHand[2] === 31, `the claim's 31 reefers with no check for a day: ${byHand[2]}`);
const bands = E.bandCounts(D.reefers).map((b) => b.count);
ok(JSON.stringify(bands) === JSON.stringify(byHand), `bands: engine ${bands}, by hand ${byHand}`);
ok(byHand.reduce((a, b) => a + b, 0) === 84, "the bands don't hold all 84 reefers");
ok(E.ageWords(2) === "2 h ago" && E.ageWords(26) === "1 day ago" && E.ageWords(51) === "2 days ago", "age words");
const due = hours.filter((h) => h >= 24).length;
ok(near(E.roundHours(D.reefers, D.oldRound), (84 * 2.5) / 60), "full round is not 84 × 2.5 min");
ok(near(E.roundHours(D.reefers, D.oldRound, { app: true }), (due * 2.5) / 60), "round from the app is not due × 2.5 min");
ok(near(E.roundHours(D.reefers, D.oldRound, { app: true, alarms: 1 }), (due * 2.5) / 60), "an alarm visit must not count in the round");
ok(E.roundHours(D.reefers, D.oldRound).toFixed(1) === "3.5" && E.roundHours(D.reefers, D.oldRound, { app: true }).toFixed(1) === "1.3", "the guide's 3.5 h and 1.3 h");

// ---- the alarm -------------------------------------------------------------------------------------
const unit = plan.units.find((u) => u.no === D.alarm.no);
const meta = D.reefers.find((r) => r.no === D.alarm.no);
const dx = E.diagnose({ unit, meta, alarm: D.alarm, fault: D.faults[D.alarm.code], parts: D.parts });
const rd = D.alarm.readings;
const slope = (rd[rd.length - 1].supply - rd[rd.length - 2].supply) / 15;
ok(dx.toLimit === Math.round((8.0 - rd[rd.length - 1].supply) / slope), `minutes to the limit: engine ${dx.toLimit}`);
ok(dx.toLimit === 39, "the guide's 39 min");
ok(dx.level === "High" && dx.inform === true && dx.where === "bay 34, row 03, tier 84", "level, inform or place");
ok(rd.find((r) => r.fan === 0).time === D.alarm.at, "the alarm time is not the first report with the fan at 0 A");
ok(unit.cargo === "Medicines" && unit.hi === 8 && unit.lo === 2, "the alarm's cargo and range");
ok(dx.steps.every((s) => s.split(/\s+/).length <= 20), "an instruction is longer than 20 words");
ok(D.alarm.repoll.supply < unit.hi && D.alarm.repoll.supply > unit.lo, "the new report is outside the range");

// ---- the report ------------------------------------------------------------------------------------
const repair = { action: "Replaced the evaporator fan motor", parts: [{ id: "evaporator-fan-motor", name: "Evaporator fan motor", qty: 1 }], state: "Works" };
const repoll = { time: "13:14", supply: 7.4, fan: 1.8, ok: true };
const rep = E.fillReport({ ship: D.ship, ports: D.ports, unit, dx, repair, repoll, alarm: D.alarm });
ok(rep.length === 14 && rep.every((r) => r.value && r.field && r.from), "the report has 14 filled fields");
ok(!rep.some((r) => /[A-Z]{4}\d{7}/.test(r.value)), "the report shows a container number, not a name");
ok(rep.find((r) => r.field === "Parts used").value === "1 × evaporator fan motor", "parts used");
ok(E.fillReport({ ship: D.ship, ports: D.ports, unit, dx, repair, repoll, alarm: D.alarm, informed: false }).find((r) => r.field === "Owner informed").value === "No", "owner not informed reads No");

// ---- the cloud checks --------------------------------------------------------------------------------
const v = E.validate({ report: rep, dx, unit, parts: D.parts, repair, repoll });
ok(v.passed === 5 && v.flagged.length === 1 && v.flagged[0].id === "stock", `checks: ${v.passed} passed, flags ${v.flagged.map((c) => c.id)}`);
const v0 = E.validate({ report: E.fillReport({ ship: D.ship, ports: D.ports, unit, dx, repair: { ...repair, parts: [] }, repoll, alarm: D.alarm }), dx, unit, parts: D.parts, repair: { parts: [] }, repoll });
ok(v0.flagged.map((c) => c.id).join() === "parts", `no part used: flags ${v0.flagged.map((c) => c.id)}`);
const vNo = E.validate({ report: E.fillReport({ ship: D.ship, ports: D.ports, unit, dx, repair, repoll, alarm: D.alarm, informed: false }), dx, unit, parts: D.parts, repair, repoll });
ok(vNo.flagged.some((c) => c.id === "owner"), "owner not informed is not flagged");

// ---- the parts forecast and the cheapest port: brute force over every port ---------------------------
const fc = E.forecast(D.parts, { "evaporator-fan-motor": 1 });
const m = fc.find((p) => p.id === "evaporator-fan-motor");
ok(m.stock === 2 && near(m.daysToEmpty, 2 / 0.15) && m.daysToMin === 0, "fan motors after the repair");
ok(Math.round(m.daysToEmpty) === 13, "the claim's 13 days");
const order = { qty: D.resupply.orderQty, lossPerFailure: D.resupply.lossPerFailure };
const opts = E.portOptions({ schedule: D.schedule, ports: D.ports, part: m, order });
const byHandCost = D.schedule.calls.map((c) => {
  const gap = Math.max(0, c.day - 2 / 0.15);
  return { port: c.port, total: 4 * 410 + c.freight + c.agent + Math.round(gap * 0.15 * 45000) };
});
ok(JSON.stringify(opts.map((o) => [o.port, o.total])) === JSON.stringify(byHandCost.map((o) => [o.port, o.total])), `port totals: engine ${opts.map((o) => o.total)}, by hand ${byHandCost.map((o) => o.total)}`);
const brute = byHandCost.reduce((a, b) => (b.total < a.total ? b : a));
ok(E.cheapest(opts).port === brute.port && brute.port === "NLRTM", "the cheapest port is not Rotterdam");
ok(opts[0].total === 5010 && E.cheapest(opts).total === 2160 && opts[0].total - E.cheapest(opts).total === 2850, "the guide's €5,010, €2,160 and €2,850");
ok(E.euro(2160) === "€2,160" && E.euroShort(1240000) === "€1.24M", "money in words");

// ---- the report's .xlsx: a zip whose files check against Node's own CRC-32 ---------------------------
{
  const X = require(path.join(ROOT, "js", "xlsx.js"));
  const zlib = require("node:zlib");
  const rows = [["Field", "Value", "Taken from"], ["Ship", "Aurora Lyra", "Bay plan"], ["Supply air", "7.4 °C & <falling>", "Modem"]];
  const buf = Buffer.from(X.zip(X.files("Report", rows)));
  const endAt = buf.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  const count = buf.readUInt16LE(endAt + 10);
  let at = buf.readUInt32LE(endAt + 16);
  const got = {};
  for (let i = 0; i < count; i++) {
    const crc = buf.readUInt32LE(at + 16), size = buf.readUInt32LE(at + 20), nameLen = buf.readUInt16LE(at + 28), local = buf.readUInt32LE(at + 42);
    const name = buf.slice(at + 46, at + 46 + nameLen).toString();
    const start = local + 30 + buf.readUInt16LE(local + 26);
    const data = buf.slice(start, start + size);
    ok(typeof zlib.crc32 !== "function" || zlib.crc32(data) === crc, `xlsx: ${name} fails its CRC-32`);
    got[name] = data.toString("utf8");
    at += 46 + nameLen;
  }
  ok(count === 6 && got["xl/worksheets/sheet1.xml"] && got["[Content_Types].xml"], `xlsx: ${count} files, not the 6 a workbook needs`);
  ok((got["xl/worksheets/sheet1.xml"] || "").includes("7.4 °C &amp; &lt;falling&gt;"), "xlsx: a value is not written, or not escaped");
}

// ---- the guide's figures are these ------------------------------------------------------------------
const html = readFileSync(path.join(ROOT, "index.html"), "utf8");
for (const [fig, want] of [["round-old", "3.5 h"], ["round-app", "1.3 h"], ["risk", "€1.24M"], ["supply-old", "€5,010"], ["supply-best", "€2,160"]]) {
  const got = (html.match(new RegExp(`data-fig="${fig}">([^<]+)<`)) || [])[1];
  ok(got === want, `guide figure ${fig}: "${got}", engine "${want}"`);
}
ok(html.includes("In 39 min") || html.includes("in 39 min") || html.includes("In 39&nbsp;min"), "the guide's 39 min");

for (const f of fails) console.log(`FAIL  ${f}`);
console.log(`${n - fails.length} of ${n} engine checks pass.`);
if (fails.length) process.exit(1);
console.log("ENGINE OK");
