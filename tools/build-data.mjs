// Builds data/voyage.js: the synthetic voyage of the fictional MV Aurora Lyra. Everything here is invented
// with a fixed seed, so the file is the same on every run: the BAPLIE (bay plan) message the ship gets at
// the start of the voyage, the reefers' owners and build data, the crew's last checks, the modem reports,
// the spare parts on board and the simulated answer of a commercial schedule service.
// The BAPLIE text follows the segment layout of the SMDG BAPLIE 2.2 user manual (UN/EDIFACT D.95B), the
// open standard carriers use; its content is synthetic.
// Usage: node tools/build-data.mjs   (writes data/voyage.js; tests/engine.mjs checks it is current)
import { writeFileSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function mulberry32(seed) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rnd = mulberry32(20261209);
const pick = (list) => list[Math.floor(rnd() * list.length)];

// ISO 6346 check digit, so every container number is well formed.
function checkDigit(code10) {
  const val = (ch) => {
    if (/\d/.test(ch)) return Number(ch);
    let v = 10;
    for (let c = 65; c <= ch.charCodeAt(0); c++) { if (c > 65) v += 1; if (v % 11 === 0) v += 1; }
    return v;
  };
  const sum = [...code10].reduce((s, ch, i) => s + val(ch) * 2 ** i, 0);
  return (sum % 11) % 10;
}
const containerNo = (prefix, n) => { const base = prefix + String(n).padStart(6, "0"); return base + checkDigit(base); };

// Bays of 40 ft (even numbers), rows from port to starboard as a bay plan draws them, deck and hold tiers.
const BAYS = Array.from({ length: 19 }, (_, i) => String(2 + i * 2).padStart(2, "0"));
const ROWS = ["12", "10", "08", "06", "04", "02", "01", "03", "05", "07", "09", "11"];
const DECK_TIERS = ["82", "84", "86"];
const HOLD_TIERS = ["02", "04", "06"];
const REEFER_BAYS = ["28", "30", "32", "34", "36", "38"];
const REEFER_ROWS = ["06", "04", "02", "01", "03", "05", "07"];
const REEFER_TIERS = ["82", "84"];

const PORTS = {
  ECGYE: "Guayaquil", PABLB: "Balboa", COCTG: "Cartagena", ESALG: "Algeciras", NLRTM: "Rotterdam", DEHAM: "Hamburg"
};
const DISCHARGE = ["ESALG", "NLRTM", "NLRTM", "DEHAM"];
const LOAD = ["ECGYE", "ECGYE", "PABLB", "COCTG"];

// Reefer cargo: set point and the allowed range, in °C.
const CARGO = [
  { name: "Bananas", set: 13.3, lo: 12.8, hi: 14.0, weight: 22 },
  { name: "Avocados", set: 5.0, lo: 4.0, hi: 7.0, weight: 18 },
  { name: "Frozen fish", set: -20.0, lo: -23.0, hi: -18.0, weight: 14 },
  { name: "Frozen meat", set: -18.0, lo: -21.0, hi: -16.0, weight: 10 },
  { name: "Berries", set: 0.5, lo: -0.5, hi: 2.0, weight: 8 },
  { name: "Medicines", set: 5.0, lo: 2.0, hi: 8.0, weight: 6 }
];
const weighted = () => {
  const total = CARGO.reduce((s, c) => s + c.weight, 0);
  let r = rnd() * total;
  for (const c of CARGO) { r -= c.weight; if (r < 0) return c; }
  return CARGO[0];
};
const OWNERS = ["Polar Box Leasing", "Coldline Containers", "Lyra Line"];
const PLANTS = ["Qingdao", "Ningbo", "Dongguan"];
const DG = [{ cls: "3", un: "1263", name: "paint" }, { cls: "9", un: "3077", name: "environmentally hazardous solid" }, { cls: "8", un: "1824", name: "sodium hydroxide solution" }, { cls: "2.1", un: "1950", name: "aerosols" }];

const units = [];
let serial = 300100;
// The reefer slots first: 6 bays × 7 rows × 2 tiers = 84 reefers, every one plugged in on deck.
for (const bay of REEFER_BAYS) for (const row of REEFER_ROWS) for (const tier of REEFER_TIERS) {
  const cargo = weighted();
  units.push({ no: containerNo("LYRU", serial++), bay, row, tier, type: "45R1", reefer: true, cargo: cargo.name, set: cargo.set, lo: cargo.lo, hi: cargo.hi, weight: 21000 + Math.round(rnd() * 8000), pol: pick(LOAD), pod: pick(DISCHARGE) });
}
// The alarm of this case: the medicines reefer in bay 34, row 03, tier 84. Its cargo is fixed here.
const alarmed = units.find((u) => u.bay === "34" && u.row === "03" && u.tier === "84");
Object.assign(alarmed, { cargo: "Medicines", set: 5.0, lo: 2.0, hi: 8.0, pol: "ECGYE", pod: "NLRTM", weight: 14600 });

// Dry containers: on deck around the reefer stacks, and in the hold.
for (const bay of BAYS) for (const row of ROWS) {
  for (const tier of DECK_TIERS) {
    if (REEFER_BAYS.includes(bay) && REEFER_ROWS.includes(row) && REEFER_TIERS.includes(tier)) continue;
    if (rnd() < (tier === "86" ? 0.45 : 0.78)) {
      const dg = rnd() < 0.05 ? pick(DG) : null;
      units.push({ no: containerNo("LYRU", serial++), bay, row, tier, type: rnd() < 0.7 ? "45G1" : "42G1", reefer: false, weight: 9000 + Math.round(rnd() * 19000), pol: pick(LOAD), pod: pick(DISCHARGE), dg });
    }
  }
  for (const tier of HOLD_TIERS) if (rnd() < 0.62) {
    const dg = rnd() < 0.03 ? pick(DG) : null;
    units.push({ no: containerNo("LYRU", serial++), bay, row, tier, type: "45G1", reefer: false, weight: 12000 + Math.round(rnd() * 16000), pol: pick(LOAD), pod: pick(DISCHARGE), dg });
  }
}

// ---- the BAPLIE message ----
const seg = [];
seg.push("UNB+UNOA:2+LYRA:ZZZ+AURORALYRA:ZZZ+261208:2200+B261208'");
seg.push("UNH+1+BAPLIE:D:95B:UN:SMDG22'");
seg.push("BGM++AL2650E+9'");
seg.push("DTM+137:2612082200:201'");
seg.push("TDT+20+AL2650E+++LYRA:172:20+++9876543:146:11:AURORA LYRA'");
seg.push("LOC+5+COCTG:139:6'");
seg.push("LOC+61+ESALG:139:6'");
seg.push("DTM+178:2612082100:201'");
for (const u of units) {
  seg.push(`LOC+147+0${u.bay}${u.row}${u.tier}::5'`);
  seg.push(`MEA+WT++KGM:${u.weight}'`);
  if (u.reefer) {
    const t = (v) => (v < 0 ? "-" : "") + Math.abs(v).toFixed(1).padStart(4, "0");
    seg.push(`TMP+2+${t(u.set)}:CEL'`);
    seg.push(`RNG+5+CEL:${t(u.lo)}:${t(u.hi)}'`);
  }
  seg.push(`LOC+9+${u.pol}'`);
  seg.push(`LOC+11+${u.pod}'`);
  seg.push("RFF+BM:1'");
  seg.push(`EQD+CN+${u.no}+${u.type}+++5'`);
  seg.push("NAD+CA+LYRA:172:20'");
  if (u.reefer) seg.push(`FTX+AAA+++${u.cargo.toUpperCase()}'`);
  if (u.dg) seg.push(`DGS+IMD+${u.dg.cls}+${u.dg.un}'`);
}
seg.push(`CNT+8:${units.length}'`);
seg.push(`UNT+${seg.length}+1'`); // UNH to UNT, both counted
seg.push("UNZ+1+B261208'");
const BAPLIE = seg.join("\n");

// ---- what the BAPLIE doesn't carry: owners, build data, the crew's last checks, the modem ----
// "Now" on board: 9 December 2026, 12:45 ship's time. Hours since the last check by hand, in bands that
// follow the old daily round at 08:00: this morning, earlier today, yesterday, or two days ago (high tier,
// hard to reach on the lashing bridge).
const reefers = units.filter((u) => u.reefer).map((u) => {
  const r = rnd();
  let hours;
  if (u.tier === "84" && rnd() < 0.2) hours = 50 + Math.floor(rnd() * 3);
  else if (r < 0.5) hours = 6;
  else if (r < 0.78) hours = 2 + Math.floor(rnd() * 4);
  else hours = 26 + Math.floor(rnd() * 3);
  const built = 2012 + Math.floor(rnd() * 12);
  return { no: u.no, owner: pick(OWNERS), built, plant: pick(PLANTS), lastCheckHours: hours, modem: "online" };
});
const alarmMeta = reefers.find((r) => r.no === alarmed.no);
Object.assign(alarmMeta, { owner: "Polar Box Leasing", built: 2017, plant: "Qingdao", lastCheckHours: 51 });

// The medicines reefer's modem reports every 15 minutes: supply air in °C, evaporator fan current in A.
const readings = [];
for (let i = 0; i <= 19; i++) {
  const minutes = 8 * 60 + i * 15; // 08:00 to 12:45
  const hh = String(Math.floor(minutes / 60)).padStart(2, "0");
  const mm = String(minutes % 60).padStart(2, "0");
  const fail = 12 * 60 + 20; // the fan stops at 12:20
  const temp = minutes <= fail ? 5.0 + (rnd() - 0.5) * 0.2 : 5.0 + (minutes - fail) * 0.049;
  readings.push({ time: `${hh}:${mm}`, supply: Math.round(temp * 10) / 10, fan: minutes <= fail ? 1.8 : 0.0 });
}

const data = {
  note: "Synthetic data for the Reefer Watch prototype. The ship, its voyage, every container, owner, reading, part, price and schedule are invented with a fixed seed by tools/build-data.mjs.",
  ship: { name: "Aurora Lyra", carrier: "Lyra Line", voyage: "AL2650E", now: "2026-12-09T12:45", nowLabel: "9 December 2026, 12:45 ship's time", from: "Cartagena", to: "Hamburg" },
  ports: PORTS,
  baplie: BAPLIE,
  reefers,
  oldRound: { minutesPerReefer: 2.5, minutesPerAlarm: 20, dueAfterHours: 24 },
  alarm: {
    no: alarmed.no,
    at: "12:30",
    code: "evaporator-fan",
    cargoValue: 1240000,
    readings,
    signal: { before: -71, after: -70 },
    repoll: { time: "13:30", supply: 7.4, falling: true, fan: 1.8, answerSeconds: 1.2 }
  },
  faults: {
    "evaporator-fan": {
      reported: "Evaporator fan current 0 A. Supply air rises above the set point.",
      cause: "The evaporator fan motor does not turn.",
      part: "evaporator fan motor",
      steps: [
        "Go to bay 34, row 03, tier 84 on the lashing bridge.",
        "Set the unit power switch to off. Lock the switch.",
        "Remove the evaporator access panel.",
        "Replace the evaporator fan motor.",
        "Install the panel. Set the power switch to on.",
        "Make sure that the fan turns."
      ],
      minutes: 40,
      informOwnerWhen: "medicines or damage to the unit",
      criticalWhen: "cargo outside its range"
    }
  },
  parts: [
    { id: "evaporator-fan-motor", name: "Evaporator fan motor", stock: 3, min: 2, perDay: 0.15, price: 410 },
    { id: "compressor-contactor", name: "Compressor contactor", stock: 4, min: 2, perDay: 0.05, price: 95 },
    { id: "supply-air-sensor", name: "Supply air sensor", stock: 6, min: 2, perDay: 0.08, price: 60 },
    { id: "condenser-fan-motor", name: "Condenser fan motor", stock: 3, min: 2, perDay: 0.06, price: 380 },
    { id: "controller-display", name: "Controller display", stock: 2, min: 1, perDay: 0.02, price: 640 }
  ],
  resupply: { orderQty: 4, lossPerFailure: 45000, rule: "next port" },
  // The simulated answer of a commercial schedule service: the ship's next port calls and what a
  // delivery of parts to each costs (freight from the parts store in Rotterdam, and the port agent).
  schedule: {
    request: "GET /v1/vessels/AURORA-LYRA/port-calls?from=2026-12-09",
    calls: [
      { port: "ESALG", eta: "2026-12-15", day: 6, freight: 2650, agent: 720 },
      { port: "NLRTM", eta: "2026-12-20", day: 11, freight: 140, agent: 380 },
      { port: "DEHAM", eta: "2026-12-23", day: 14, freight: 310, agent: 410 }
    ]
  }
};

const out = `// Generated by tools/build-data.mjs. Do not edit: change the generator and run it again.\n// ${data.note}\nwindow.CM_DATA = ${JSON.stringify(data, null, 1)};\n`;
const file = path.join(ROOT, "data", "voyage.js");
if (process.argv.includes("--check")) {
  const same = readFileSync(file, "utf8") === out;
  console.log(same ? "DATA CURRENT" : "data/voyage.js differs from the generator's output");
  process.exit(same ? 0 : 1);
}
writeFileSync(file, out);
console.log(`wrote data/voyage.js: ${units.length} containers, ${reefers.length} reefers, ${seg.length} BAPLIE segments`);
