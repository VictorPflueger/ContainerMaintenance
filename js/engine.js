// Reefer Watch's engine: pure functions, no page. The page (js/app.js) and the tests (tests/engine.mjs) call
// the same code. It reads the BAPLIE bay plan, ages the last checks by hand, plans the deck round, works out
// an alarm, fills the maintenance report, runs the cloud checks, forecasts the spare parts and finds the
// port where a delivery costs least in total. Every figure on the screen comes from here.
(function (root) {
  "use strict";

  // ---- the BAPLIE bay plan (SMDG BAPLIE 2.2, UN/EDIFACT D.95B) ---------------------------------------
  /** Reads a BAPLIE message: the voyage's header and one record per container, from its stowage slot on. */
  function parseBaplie(text) {
    const segments = String(text).split("'").map((s) => s.trim()).filter(Boolean);
    const header = {};
    const units = [];
    let unit = null;
    let declared = null;
    for (const s of segments) {
      const el = s.split("+");
      const tag = el[0];
      if (tag === "TDT") { header.voyage = el[2]; header.ship = (el[8] || "").split(":").pop(); }
      else if (tag === "LOC" && el[1] === "5" && !unit) header.from = el[2].split(":")[0];
      else if (tag === "LOC" && el[1] === "61" && !unit) header.next = el[2].split(":")[0];
      else if (tag === "LOC" && el[1] === "147") {
        const p = el[2].split(":")[0].padStart(7, "0");
        unit = { bay: p.slice(1, 3), row: p.slice(3, 5), tier: p.slice(5, 7), reefer: false, dg: null };
        units.push(unit);
      } else if (!unit) continue;
      else if (tag === "MEA" && el[1] === "WT") unit.weight = Number(el[3].split(":")[1]);
      else if (tag === "TMP") { unit.set = Number(el[2].split(":")[0]); unit.reefer = true; }
      else if (tag === "RNG") { const [, lo, hi] = el[2].split(":"); unit.lo = Number(lo); unit.hi = Number(hi); }
      else if (tag === "LOC" && el[1] === "9") unit.pol = el[2];
      else if (tag === "LOC" && el[1] === "11") unit.pod = el[2];
      else if (tag === "EQD") { unit.no = el[2]; unit.type = el[3]; }
      else if (tag === "FTX" && el[1] === "AAA") unit.cargo = cap(el[4]);
      else if (tag === "DGS") unit.dg = { cls: el[2], un: el[3] };
      else if (tag === "CNT") declared = Number(el[1].split(":")[1]);
    }
    for (const u of units) { u.deck = Number(u.tier) >= 80; u.slot = `${u.bay}${u.row}${u.tier}`; }
    const counts = {
      containers: units.length,
      declared,
      reefers: units.filter((u) => u.reefer).length,
      dg: units.filter((u) => u.dg).length,
      deck: units.filter((u) => u.deck).length,
      hold: units.filter((u) => !u.deck).length
    };
    return { header, units, counts };
  }
  const cap = (s) => String(s || "").toLowerCase().replace(/^./, (c) => c.toUpperCase());

  /** A slot in words, as the crew says it: "bay 34, row 03, tier 84". */
  const slotWords = (u) => `bay ${u.bay}, row ${u.row}, tier ${u.tier}`;
  /** A reefer by name and place, never by its container number. */
  const reeferName = (u) => `${u.cargo} reefer in ${slotWords(u)}`;

  /** The deck seen from above: one cell for each stack, with what stands in it. */
  function deckStacks(units, bays, rows) {
    const map = new Map();
    for (const u of units) if (u.deck) {
      const k = `${u.bay}-${u.row}`;
      if (!map.has(k)) map.set(k, []);
      map.get(k).push(u);
    }
    return bays.map((bay) => rows.map((row) => {
      const list = map.get(`${bay}-${row}`) || [];
      return { bay, row, count: list.length, reefers: list.filter((u) => u.reefer), dg: list.some((u) => u.dg) };
    }));
  }

  // ---- the last check by hand -----------------------------------------------------------------------
  const BANDS = [
    { id: "fresh", label: "under 6 h", upTo: 6 },
    { id: "today", label: "6 h to 1 day", upTo: 24 },
    { id: "old", label: "1 day or more", upTo: Infinity }
  ];
  const band = (hours) => BANDS.find((b) => hours < b.upTo);
  /** "2 h ago", "1 day ago", "2 days ago": the age the crew reads. */
  function ageWords(hours) {
    if (hours < 24) return `${hours} h ago`;
    const d = Math.floor(hours / 24);
    return d === 1 ? "1 day ago" : `${d} days ago`;
  }
  function bandCounts(reefers) {
    return BANDS.map((b) => ({ ...b, count: reefers.filter((r) => band(r.lastCheckHours).id === b.id).length }));
  }

  /** The deck round a day in hours: by hand every reefer, or with the app only those with no check for a day.
   *  An alarm visit is not part of the round: the crew goes to an alarm in either case. */
  function roundHours(reefers, rule, { app = false } = {}) {
    if (!app) return (reefers.length * rule.minutesPerReefer) / 60;
    const due = reefers.filter((r) => r.lastCheckHours >= rule.dueAfterHours).length;
    return (due * rule.minutesPerReefer) / 60;
  }
  const dueCount = (reefers, rule) => reefers.filter((r) => r.lastCheckHours >= rule.dueAfterHours).length;

  // ---- the alarm -------------------------------------------------------------------------------------
  /** Minutes until the supply air reaches the top of the cargo's range, from the last two reports. */
  function minutesToLimit(readings, hi) {
    const [a, b] = readings.slice(-2);
    const perMin = (b.supply - a.supply) / 15;
    if (perMin <= 0) return Infinity;
    return Math.max(0, Math.round((hi - b.supply) / perMin));
  }

  function diagnose({ unit, meta, alarm, fault, parts }) {
    const last = alarm.readings[alarm.readings.length - 1];
    const toLimit = minutesToLimit(alarm.readings, unit.hi);
    const outside = last.supply > unit.hi || last.supply < unit.lo;
    const level = outside || toLimit < 60 ? "High" : toLimit < 240 ? "Medium" : "Low";
    const part = parts.find((p) => p.name.toLowerCase() === fault.part);
    const medicines = /medicine/i.test(unit.cargo);
    return {
      where: slotWords(unit),
      name: reeferName(unit),
      reported: fault.reported,
      last,
      cause: fault.cause,
      steps: fault.steps,
      minutes: fault.minutes,
      parts: [{ id: part.id, name: part.name, qty: 1, onBoard: part.stock }],
      level,
      toLimit,
      owner: meta.owner,
      inform: medicines,
      informWhy: medicines ? "Medicines in the unit: the lease asks for a report within 1 h." : "No medicines and no damage to the unit.",
      age: 2026 - meta.built,
      built: meta.built,
      plant: meta.plant,
      lastCheck: ageWords(meta.lastCheckHours)
    };
  }

  // ---- the report the officer used to type ------------------------------------------------------------
  /** The 14 fields of the maintenance report, each with the source the AI took it from. */
  function fillReport({ ship, ports, unit, dx, repair, repoll, alarm, informed = true }) {
    const used = repair.parts.filter((p) => p.qty > 0);
    return [
      { field: "Ship", value: ship.name, from: "Bay plan" },
      { field: "Voyage", value: `${ship.from} to ${ship.to}`, from: "Bay plan" },
      { field: "Date and time", value: `9 Dec 2026, ${repoll.time}`, from: "Modem" },
      { field: "Unit", value: dx.name, from: "Bay plan" },
      { field: "Owner", value: dx.owner, from: "Owner list" },
      { field: "Alarm", value: `Evaporator fan, ${alarm.at}`, from: "Modem" },
      { field: "Cause", value: dx.cause, from: "Fault table" },
      { field: "Work done", value: repair.action, from: "Crew form" },
      { field: "Parts used", value: used.map((p) => `${p.qty} × ${p.name.toLowerCase()}`).join(", ") || "None", from: "Crew form" },
      { field: "Supply air before", value: `${dx.last.supply.toFixed(1)} °C`, from: "Modem" },
      { field: "Supply air after", value: `${repoll.supply.toFixed(1)} °C, falling`, from: "Modem" },
      { field: "Modem test", value: repoll.ok ? "Passed" : "Failed", from: "Modem" },
      { field: "Unit state", value: repair.state, from: "Crew form" },
      { field: "Owner informed", value: dx.inform ? (informed ? "Yes" : "No") : "Not needed", from: "Alarm rules" }
    ];
  }

  // ---- the cloud checks ------------------------------------------------------------------------------
  function validate({ report, dx, unit, parts, repair, repoll }) {
    const get = (f) => report.find((r) => r.field === f)?.value || "";
    const motor = parts.find((p) => p.id === dx.parts[0].id);
    const usedMotor = repair.parts.find((p) => p.id === motor.id)?.qty || 0;
    const after = motor.stock - usedMotor;
    const checks = [
      { id: "fields", label: "All 14 fields have a value", ok: report.length === 14 && report.every((r) => r.value), flag: "a field has no value" },
      { id: "parts", label: "Parts used fit the alarm", ok: usedMotor > 0 && /evaporator fan motor/i.test(get("Parts used")), flag: "the parts used don't fit the alarm" },
      { id: "range", label: "Supply air stayed inside the cargo range", ok: repoll.supply <= unit.hi && repoll.supply >= unit.lo, flag: "the supply air is still outside the range" },
      { id: "modem", label: "Modem answers on the ship's network", ok: !!repoll.ok, flag: "the modem doesn't answer" },
      { id: "owner", label: "Owner informed where the lease asks", ok: !dx.inform || get("Owner informed") === "Yes", flag: "the lease asks to inform the owner, and nobody did" },
      { id: "stock", label: "Parts on board stay above the minimum", ok: after > motor.min, note: `${motor.name}: ${after} on board, minimum ${motor.min}`, flag: `${after} ${motor.name.toLowerCase()}s stay on board, ${after < motor.min ? "under" : "at"} the minimum of ${motor.min}` }
    ];
    return { checks, passed: checks.filter((c) => c.ok).length, flagged: checks.filter((c) => !c.ok) };
  }

  // ---- the spare parts -------------------------------------------------------------------------------
  /** Each part after the repair: on board, days until it is at its minimum and until none is left. */
  function forecast(parts, used) {
    return parts.map((p) => {
      const stock = p.stock - (used[p.id] || 0);
      return { ...p, stock, daysToMin: Math.max(0, (stock - p.min) / p.perDay), daysToEmpty: stock / p.perDay };
    });
  }

  /**
   * The total cost of a delivery to each port the ship calls at: parts, freight, the port agent, and the
   * risk of a failure while no spare is on board (days without a spare × failures a day × loss per failure).
   */
  function portOptions({ schedule, ports, part, order }) {
    const partsCost = order.qty * part.price;
    return schedule.calls.map((c) => {
      const gapDays = Math.max(0, c.day - part.daysToEmpty);
      const risk = Math.round(gapDays * part.perDay * order.lossPerFailure);
      return { port: c.port, name: ports[c.port], eta: c.eta, day: c.day, parts: partsCost, freight: c.freight, agent: c.agent, risk, gapDays, total: partsCost + c.freight + c.agent + risk };
    });
  }
  const cheapest = (options) => options.reduce((a, b) => (b.total < a.total ? b : a));

  // ---- words for numbers -----------------------------------------------------------------------------
  const euro = (n) => `€${Math.round(n).toLocaleString("en-GB")}`;
  const euroShort = (n) => (n >= 1e6 ? `€${(n / 1e6).toFixed(2)}M` : n >= 1e4 ? `€${Math.round(n / 1000)}k` : euro(n));
  const hours = (h) => `${h.toFixed(1)}`;

  const api = { parseBaplie, slotWords, reeferName, deckStacks, BANDS, band, ageWords, bandCounts, roundHours, dueCount, minutesToLimit, diagnose, fillReport, validate, forecast, portOptions, cheapest, euro, euroShort, hours };
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.Engine = api;
})(typeof window !== "undefined" ? window : globalThis);
