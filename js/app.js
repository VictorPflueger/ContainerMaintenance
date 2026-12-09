// Reefer Watch: the page. Seven steps, each a claim, two exhibits and the decision bar. The figures come from
// js/engine.js on the synthetic voyage in data/voyage.js. Nothing moves on by itself: every step opens on a
// click or a key, and the one replay (the modem test on step 4) stops at the end of that step and waits.
// No storage: the state lives in this page's memory; only Vici keeps vc-theme and vc-guide.
(function () {
  "use strict";
  const E = window.Engine;
  const D = window.CM_DATA;
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // ---- the case, worked out once ------------------------------------------------------------------
  const PLAN = E.parseBaplie(D.baplie);
  const BAYS = [...new Set(PLAN.units.map((u) => u.bay))].sort();
  const ROWS = ["12", "10", "08", "06", "04", "02", "01", "03", "05", "07", "09", "11"];
  const META = new Map(D.reefers.map((r) => [r.no, r]));
  const REEFERS = PLAN.units.filter((u) => u.reefer).map((u) => ({ ...u, ...META.get(u.no) }));
  const UNIT = REEFERS.find((u) => u.no === D.alarm.no);
  const FAULT = D.faults[D.alarm.code];
  const DX = E.diagnose({ unit: UNIT, meta: META.get(UNIT.no), alarm: D.alarm, fault: FAULT, parts: D.parts });
  const ROUND = D.oldRound;
  const DUE = E.dueCount(REEFERS, ROUND);
  const port = (code) => D.ports[code] || code;

  const STEPS = [
    { id: "load", label: "Load" }, { id: "watch", label: "Watch" }, { id: "alarm", label: "Alarm" },
    { id: "repair", label: "Repair" }, { id: "report", label: "Report" }, { id: "check", label: "Check" },
    { id: "resupply", label: "Resupply" }
  ];
  const IDS = STEPS.map((s) => s.id);
  const ACTIONS = ["Replaced the evaporator fan motor", "Reset the controller", "Cleaned the evaporator coil"];
  const STATES = ["Works", "Works with limits", "Does not work"];

  // ---- state: in memory only ---------------------------------------------------------------------
  const fresh = () => ({
    step: "load", reached: 0,
    loaded: false, plan: null, crew: null,
    repair: { action: ACTIONS[0], parts: { "evaporator-fan-motor": 1 }, state: STATES[0], phase: 0, ok: false },
    alarmSeen: false, sent: false, port: null, log: []
  });
  let S = fresh();

  const log = (time, who, what) => S.log.push({ time, who, what });
  const repairParts = () => D.parts.map((p) => ({ id: p.id, name: p.name, qty: S.repair.parts[p.id] || 0 })).filter((p) => p.qty > 0);
  const repoll = () => ({ time: D.alarm.repoll.time, supply: D.alarm.repoll.supply, fan: D.alarm.repoll.fan, ok: S.repair.ok });
  const report = () => E.fillReport({ ship: D.ship, ports: D.ports, unit: UNIT, dx: DX, repair: { action: S.repair.action, parts: repairParts(), state: S.repair.state }, repoll: repoll(), alarm: D.alarm, informed: S.crew !== "crew" });
  const checks = () => E.validate({ report: report(), dx: DX, unit: UNIT, parts: D.parts, repair: { parts: repairParts() }, repoll: repoll() });
  const stock = () => E.forecast(D.parts, S.repair.parts);
  const motor = () => stock().find((p) => p.id === DX.parts[0].id);
  const options = () => E.portOptions({ schedule: D.schedule, ports: D.ports, part: motor(), order: { qty: D.resupply.orderQty, lossPerFailure: D.resupply.lossPerFailure } });
  const best = () => E.cheapest(options());
  const ruleOption = () => options()[0]; // today's rule: the next port

  // ---- key figures -------------------------------------------------------------------------------
  function figures() {
    const round = E.roundHours(REEFERS, ROUND, { app: S.plan === "app" });
    const roundNote = S.plan === "app" ? `${DUE} reefers due by hand` : `${REEFERS.length} reefers by hand`;
    const atRisk = S.alarmSeen && !S.repair.ok;
    const pick = S.port && S.port !== "rule" ? options().find((o) => o.port === S.port) : ruleOption();
    return {
      "kpi-round": { value: round.toFixed(1), note: roundNote },
      "kpi-risk": { value: atRisk ? E.euroShort(D.alarm.cargoValue) : "€0", note: atRisk ? `medicines, limit in ${DX.toLimit} min` : S.repair.ok ? "fan runs again" : "no alarm open" },
      "kpi-typed": { value: S.sent ? "0" : "14", note: S.sent ? "the AI fills, you approve" : "each report, by an officer" },
      "kpi-supply": { value: E.euro(pick.total), note: S.port && S.port !== "rule" ? `${pick.name}, ${pick.port === best().port ? "lowest total" : "your choice"}` : "fan motors, to the next port" }
    };
  }
  const UNDOABLE = new Set(["kpi-round", "kpi-supply"]);
  const shown = {};
  const first = {};
  /** Writes the key figures. mark: a person's action moved them, so the changed ones get the highlighter
   *  and keep their old value struck through; back at the first value, the struck value goes. */
  function drawFigures(mark) {
    const f = figures();
    for (const [id, v] of Object.entries(f)) {
      const el = $(id);
      const value = el.querySelector(".vc-stat__value");
      if (!(id in first)) first[id] = v.value;
      $(`${id}-note`).textContent = v.note;
      if (shown[id] === v.value) continue;
      const before = shown[id];
      shown[id] = v.value;
      let was = value.querySelector(".vc-stat__was");
      // Undo can bring the round and the resupply cost back to where they started; then the struck value goes.
      // Cargo at risk and typed fields have no Undo, so their old value stays to show what changed.
      if (mark && before !== undefined && (v.value !== first[id] || !UNDOABLE.has(id))) {
        if (!was) { was = document.createElement("s"); was.className = "vc-stat__was"; value.prepend(was); }
        was.textContent = unitText(id, before);
      } else if (was && v.value === first[id] && UNDOABLE.has(id)) was.remove();
      if (window.Vici && window.Vici.figure) window.Vici.figure(el, v.value, { mark: !!mark && before !== undefined });
      else value.firstChild.textContent = v.value;
    }
  }
  const unitText = (id, v) => (id === "kpi-round" ? `${v} h` : id === "kpi-typed" ? `${v} fields` : v);

  // ---- small drawing helpers ---------------------------------------------------------------------
  const icon = (name, extra = "") => `<span class="vc-icon vc-icon--${name}${extra}" aria-hidden="true"></span>`;
  const count = (n, words, filter) => `<button type="button" class="vc-count" data-vc-open="reefers" aria-haspopup="dialog" data-filter="${filter}">${n}&nbsp;${words}</button>`;
  const table = (rows, cls = "") => `<div class="vc-table-wrap"><table class="vc-table vc-table--compact ${cls}"><tbody>${rows.map(([h, d, point]) => `<tr${point ? ' class="is-point"' : ""}><th scope="row">${h}</th><td>${d}</td></tr>`).join("")}</tbody></table></div>`;

  /** The deck from above: one cell a stack, bow left, port side on top. */
  function deckMap(mode) {
    const stacks = E.deckStacks(PLAN.units, BAYS, ROWS);
    const bandOf = (s) => {
      if (!s.reefers.length) return null;
      const oldest = Math.max(...s.reefers.map((u) => META.get(u.no).lastCheckHours));
      return E.band(oldest).id;
    };
    const cols = BAYS.length;
    let cells = "";
    for (let r = 0; r < ROWS.length; r++) for (let b = 0; b < cols; b++) {
      const s = stacks[b][r];
      let kind = s.count ? "dry" : "empty";
      if (mode === "empty") kind = "none";
      else if (s.reefers.length) kind = mode === "watch" ? `age-${bandOf(s)}` : "reefer";
      const dg = mode !== "empty" && s.dg ? " cell--dg" : "";
      cells += `<span class="cell cell--${kind}${dg}"></span>`;
    }
    const bayAxis = BAYS.map((b, i) => `<span>${i % 3 === 0 ? b : ""}</span>`).join("");
    const label = mode === "empty" ? "Empty deck map: no bay plan loaded yet." : mode === "watch"
      ? `Deck map: reefer stacks shaded by the oldest check by hand. ${E.bandCounts(REEFERS).map((b) => `${b.count} reefers ${b.label}`).join(", ")}.`
      : `Deck map: ${PLAN.counts.deck} containers on deck, ${REEFERS.length} reefers in bays 28 to 38, dangerous goods in ${stacks.flat().filter((s) => s.dg).length} stacks.`;
    return `<div class="deck" role="img" aria-label="${esc(label)}">
      <div class="deck-side"><span>Port side</span><span>Starboard</span></div>
      <div class="deck-grid" data-cols="${cols}">${cells}</div>
      <div class="deck-bays" data-cols="${cols}" aria-hidden="true">${bayAxis}</div>
      <div class="deck-ends" aria-hidden="true"><span>${icon("arrow-left", " vc-icon--xs")}Bow, bay ${BAYS[0]}</span><span>Bay ${BAYS[BAYS.length - 1]}, stern</span></div>
    </div>`;
  }
  function deckLegend(mode) {
    if (mode === "watch") {
      return `<ul class="legend">${E.bandCounts(REEFERS).map((b) => `<li><span class="key key--${b.id}" aria-hidden="true"></span>Checked ${b.label}${b.id === "old" ? "" : " ago"}</li>`).join("")}<li><span class="key key--dry" aria-hidden="true"></span>Other containers</li></ul>`;
    }
    return `<ul class="legend"><li><span class="key key--reefer" aria-hidden="true"></span>Reefer stack</li><li><span class="key key--dry" aria-hidden="true"></span>Dry containers</li><li><span class="key key--dg" aria-hidden="true"></span>Dangerous goods in the stack</li></ul>`;
  }

  /** Bay 34 seen from aft: rows across, tiers up; the alarm's slot is the point. */
  function baySection() {
    const units = PLAN.units.filter((u) => u.bay === UNIT.bay && u.deck);
    const tiers = ["86", "84", "82"];
    let cells = "";
    for (const t of tiers) for (const r of ROWS) {
      const u = units.find((x) => x.row === r && x.tier === t);
      const kind = !u ? "empty" : u === UNIT || u.no === UNIT.no ? "alarm" : u.reefer ? "reefer" : "dry";
      cells += `<span class="slot slot--${kind}">${kind === "alarm" ? icon("warning", " vc-icon--xs") : ""}</span>`;
    }
    return `<div class="bay" role="img" aria-label="Bay ${UNIT.bay} seen from aft: the alarm is in row ${UNIT.row}, tier ${UNIT.tier}, the second tier on deck.">
      <p class="bay-title">Bay ${UNIT.bay} seen from aft</p>
      <div class="bay-grid">${cells}</div>
      <div class="bay-axis" aria-hidden="true"><span>Port</span><span>Starboard</span></div>
    </div>`;
  }

  // Charts are drawn at the width they are shown, so their words stay at 14 px. Each is a function of width.
  const charts = new Map();
  function chartHost(id, draw) { charts.set(id, draw); return `<div class="chart" id="${id}"></div>`; }
  function drawCharts() {
    for (const [id, draw] of charts) {
      const host = $(id);
      if (!host) { charts.delete(id); continue; }
      const w = Math.max(280, Math.floor(host.getBoundingClientRect().width));
      if (host.dataset.w === String(w)) continue;
      host.dataset.w = String(w);
      host.innerHTML = draw(w);
    }
  }
  let resizeTimer = 0;
  window.addEventListener("resize", () => { clearTimeout(resizeTimer); resizeTimer = setTimeout(drawCharts, 80); });

  /** Supply air from 08:00, its range, and the trend to the top of the range. */
  function tempChart(w) {
    const h = 220, L = 46, R = 92, T = 26, B = 30;
    const rd = D.alarm.readings;
    const t0 = 8 * 60, t1 = 13 * 60 + 30;
    const min = (s) => { const [a, b] = s.split(":").map(Number); return a * 60 + b; };
    const x = (m) => L + ((m - t0) / (t1 - t0)) * (w - L - R);
    const y = (v) => T + ((10 - v) / 10) * (h - T - B);
    const pts = rd.map((r) => [x(min(r.time)), y(r.supply)]);
    const failIdx = rd.findIndex((r) => r.fan === 0) - 1;
    const restLine = pts.slice(0, failIdx + 1).map((p) => p.join(",")).join(" ");
    const pointLine = pts.slice(failIdx).map((p) => p.join(",")).join(" ");
    const last = rd[rd.length - 1];
    const limitAt = min(last.time) + DX.toLimit;
    const hhmm = (m) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
    const ticks = (w < 440 ? [8, 10, 12] : [8, 9, 10, 11, 12, 13]).map((hh) => `<text class="ax" x="${x(hh * 60)}" y="${h - 8}" text-anchor="middle">${String(hh).padStart(2, "0")}:00</text><line class="grid" x1="${x(hh * 60)}" x2="${x(hh * 60)}" y1="${T}" y2="${h - B}"/>`).join("");
    const yt = [0, 2, 5, 8, 10].map((v) => `<text class="ax" x="${L - 8}" y="${y(v) + 5}" text-anchor="end">${v}</text>`).join("");
    return `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="Supply air in the medicines reefer: about ${UNIT.set.toFixed(1)} °C until 12:15, then the fan stops and the air warms to ${last.supply} °C at ${last.time}. At this rate it passes ${UNIT.hi.toFixed(1)} °C at ${hhmm(limitAt)}.">
      <rect class="range" x="${L}" y="${y(UNIT.hi)}" width="${w - L - R}" height="${y(UNIT.lo) - y(UNIT.hi)}"/>
      ${ticks}${yt}
      <line class="limit" x1="${L}" x2="${w - R}" y1="${y(UNIT.hi)}" y2="${y(UNIT.hi)}"/>
      <text class="lab" x="${w - R + 6}" y="${y(UNIT.hi) + 5}">Top ${UNIT.hi.toFixed(1)} °C</text>
      <text class="lab muted" x="${w - R + 6}" y="${y(UNIT.lo) + 5}">Bottom ${UNIT.lo.toFixed(1)} °C</text>
      <polyline class="rest" points="${restLine}"/>
      <polyline class="point" points="${pointLine}"/>
      <line class="trend" x1="${pts[pts.length - 1][0]}" y1="${pts[pts.length - 1][1]}" x2="${x(limitAt)}" y2="${y(UNIT.hi)}"/>
      <rect class="dot" x="${pts[pts.length - 1][0] - 4}" y="${pts[pts.length - 1][1] - 4}" width="8" height="8"/>
      <text class="lab pt halo" x="${pts[pts.length - 1][0] - 10}" y="${pts[pts.length - 1][1] - 12}" text-anchor="end">${last.supply.toFixed(1)} °C at ${last.time}</text>
      <text class="ax" x="${L + 4}" y="${T - 12}">°C</text>
    </svg>`;
  }

  /** The delivery you approved, or the one head office makes to the next port: { day, qty, name } or null. */
  function delivery() {
    if (!S.port) return null;
    const o = S.port === "rule" ? ruleOption() : options().find((x) => x.port === S.port);
    return { day: o.day, qty: D.resupply.orderQty, name: o.name };
  }
  /** The lowest stock before a delivery to that port arrives. */
  const dip = (o) => { const m = motor(); return Math.max(0, m.stock - Math.floor(o.day * m.perDay)); };
  /** Fan motors on board day by day: one goes every 1 / use-a-day days while any is left; a delivery adds. */
  function stockSteps(m, del, days) {
    const pts = [[0, m.stock]];
    let n = m.stock, emptyAt = null;
    const uses = [];
    for (let k = 1; k / m.perDay <= days; k++) uses.push(k / m.perDay);
    const events = uses.map((d) => ({ d, use: true }));
    if (del && del.day <= days) events.push({ d: del.day, use: false });
    events.sort((a, b) => a.d - b.d || (a.use ? 1 : -1));
    for (const ev of events) {
      if (ev.use && n === 0) continue;
      pts.push([ev.d, n]);
      n += ev.use ? -1 : del.qty;
      pts.push([ev.d, n]);
      if (n === 0 && emptyAt === null) emptyAt = ev.d;
    }
    pts.push([days, n]);
    return { pts, emptyAt, top: Math.max(3, ...pts.map((p) => p[1])) };
  }

  /** Fan motors on board over the next 16 days, at today's use, with the ports ahead and any delivery. */
  function stockChart(w) {
    const m = motor();
    const del = delivery();
    const h = 220, L = 40, R = 20, T = 30, B = 34;
    const days = 16;
    const run = stockSteps(m, del, days);
    const top = run.top;
    const x = (d) => L + (d / days) * (w - L - R);
    const y = (n) => T + ((top - n) / top) * (h - T - B);
    const pts = run.pts.map(([d, n]) => `${x(d)},${y(n)}`).join(" ");
    const empty = run.emptyAt;
    // On a narrow screen the port names sit on two lines, so Rotterdam and Hamburg don't touch.
    const narrow = w < 440;
    const calls = D.schedule.calls.map((c, i) => `<line class="call" x1="${x(c.day)}" x2="${x(c.day)}" y1="${T - 4}" y2="${h - B}"/><text class="lab${del && del.name === port(c.port) ? " pt" : " muted"}" x="${x(c.day)}" y="${narrow && i % 2 ? T - 24 : T - 10}" text-anchor="middle">${port(c.port)}${del && del.name === port(c.port) ? `, +${del.qty}` : ""}</text>`).join("");
    const xt = (narrow ? [0, 8, 16] : [0, 4, 8, 12, 16]).map((d) => `<text class="ax" x="${x(d)}" y="${h - 10}" text-anchor="${d === 0 ? "start" : d === days ? "end" : "middle"}">${d === 0 ? "today" : `day ${d}`}</text>`).join("");
    const yStep = top > 4 ? 2 : 1;
    const yt = Array.from({ length: Math.floor(top / yStep) + 1 }, (_, i) => i * yStep).map((n) => `<text class="ax" x="${L - 10}" y="${y(n) + 5}" text-anchor="end">${n}</text><line class="grid" x1="${L}" x2="${w - R}" y1="${y(n)}" y2="${y(n)}"/>`).join("");
    const emptyEnd = empty === null ? null : del && del.day > empty ? del.day : days;
    const gap = empty !== null ? `<rect class="gap" x="${x(empty)}" y="${T}" width="${x(emptyEnd) - x(empty)}" height="${h - T - B}"/>` : "";
    const words = `Evaporator fan motors on board: ${m.stock} today, minimum ${m.min}. At ${m.perDay} a day ${empty === null ? "none runs out in 16 days" : `the last one goes on day ${Math.round(empty)}`}.${del ? ` ${del.qty} arrive in ${del.name} on day ${del.day}.` : ""} Ports ahead: ${D.schedule.calls.map((c) => `${port(c.port)} on day ${c.day}`).join(", ")}.`;
    return `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(words)}">
      ${yt}${gap}${calls}
      <line class="limit" x1="${L}" x2="${w - R}" y1="${y(m.min)}" y2="${y(m.min)}"/>
      <text class="lab muted halo" x="${L + 6}" y="${y(m.min) - 6}">Minimum ${m.min}</text>
      <polyline class="point" points="${pts}"/>
      ${empty !== null ? `<text class="lab pt halo" x="${x(empty) - 8}" y="${y(0) - 8}" text-anchor="end">None left, day ${Math.round(empty)}</text>` : ""}
      ${xt}
    </svg>`;
  }

  // ---- the steps ---------------------------------------------------------------------------------
  // Each returns { claim: [before, mark, after], stage: { title, html, source }, story: { title, html, source },
  // bar: { text, actions } }. Words follow ASD-STE100: short sentences, one instruction each, active verbs.
  const VIEWS = {
    load() {
      const c = PLAN.counts;
      const stage = S.loaded
        ? { title: "The deck seen from above, from the bay plan", html: deckLegend("load") + deckMap("load"), source: `Source: synthetic BAPLIE (bay plan message) of the fictional ship ${D.ship.name}, ${c.containers} containers, read by the app.` }
        : { title: "The deck seen from above, before the bay plan", html: deckMap("empty") + `<p class="stage-note">No bay plan loaded yet. The map stays empty.</p>`, source: `Source: synthetic deck layout of the fictional ship ${D.ship.name}.` };
      const raw = D.baplie.split("\n").slice(0, 22).join("\n");
      const story = S.loaded
        ? { title: "What the app reads in the bay plan", html: table([
            ["Containers", `${c.containers} on board, ${c.deck} on deck`],
            ["Reefers", `${count(c.reefers, "reefers", "all")} on deck, each with a modem`, true],
            ["Dangerous goods", `${c.dg} containers`],
            ["Voyage", `${port(PLAN.header.from)} to ${D.ship.to}, next port ${port(PLAN.header.next)}`]
          ]) + `<details class="raw"><summary>Show the first lines of the file</summary><pre data-vc-verbatim>${esc(raw)}</pre></details>`,
          source: "Source: the app's reading of the synthetic bay plan. Each container has a slot: bay, row and tier." }
        : { title: "What the app will read in the bay plan", html: `<p>Each voyage starts with a bay plan file, the BAPLIE (bay plan message). It tells the app where each container stands and which ones are reefers.</p><p>Today the crew walks the deck once a day. They check each reefer with paper and pen.</p>`, source: "Source: the SMDG (Ship Message Design Group) BAPLIE standard, version 2.2." };
      return {
        claim: S.loaded ? ["The bay plan puts ", `${c.reefers} reefers`, " on the deck map."] : ["The crew checks ", `${REEFERS.length} reefers`, " by hand each day."],
        stage, story,
        bar: S.loaded
          ? { text: "The app knows where each reefer is. Next, see the last checks.", actions: [next("watch")] }
          : { text: `Load the bay plan the ship got in ${port(PLAN.header.from)}.`, actions: [{ id: "act-load", label: "Load the bay plan", icon: "upload", primary: true, run: () => { S.loaded = true; log("07:30", "You", "Loaded the bay plan"); unlock(1); } }] }
      };
    },

    watch() {
      const bands = E.bandCounts(REEFERS);
      const old = bands[bands.length - 1];
      const max = Math.max(...bands.map((b) => b.count));
      const bars = `<div class="vc-bars" role="img" aria-label="Reefers by last check by hand: ${bands.map((b) => `${b.label} ${b.count}`).join(", ")}.">${bands.map((b) => `<div class="vc-bars__row${b === old ? " is-point" : ""}"><span class="vc-bars__label">${b.label[0].toUpperCase() + b.label.slice(1)}${b === old ? "" : " ago"}</span><span class="vc-bars__track"><span class="vc-bars__bar" data-value="${(b.count / max) * 100}"></span></span><span class="vc-bars__value">${b.count}</span></div>`).join("")}</div>`;
      const listButtons = `<p class="counts">Lists: ${bands.map((b) => count(b.count, b.count === 1 ? "reefer" : "reefers", b.id) + ` ${b.label}`).join(", ")}.</p>`;
      const planned = S.plan === "app";
      const plan = `<div class="compare">
        <div class="compare-col${planned ? "" : " is-now"}"><p class="compare-h">Full round</p><p class="compare-v">${E.roundHours(REEFERS, ROUND).toFixed(1)} h</p><p class="compare-n">${REEFERS.length} reefers × ${ROUND.minutesPerReefer} min</p></div>
        <div class="compare-col${planned ? " is-now" : ""}"><p class="compare-h">Round from the app</p><p class="compare-v">${E.roundHours(REEFERS, ROUND, { app: true }).toFixed(1)} h</p><p class="compare-n">${DUE} reefers with no check for a day × ${ROUND.minutesPerReefer} min</p></div>
      </div>
      <p>All ${REEFERS.length} modems report every 15 min through the ship's mobile network. The crew sees each alarm at once. So the round only checks the reefers with no check for a day.</p>`;
      return {
        claim: S.plan === "app" ? ["The round drops to ", `${E.roundHours(REEFERS, ROUND, { app: true }).toFixed(1)} h`, " a day."]
          : S.plan === "full" ? ["The full round stays at ", `${E.roundHours(REEFERS, ROUND).toFixed(1)} h`, " a day."]
            : ["", `${old.count} of ${REEFERS.length} reefers`, " have no check for a day."],
        stage: { title: "Last check by hand, reefer stacks on deck", html: deckLegend("watch") + deckMap("watch"), source: "Source: the crew's synthetic check log. A stack shows its oldest check." },
        story: { title: "Reefers by last check, and the round", html: bars + listButtons + plan, source: `Source: the app. A check takes ${ROUND.minutesPerReefer} min a reefer (assumed).` },
        bar: S.plan
          ? { text: S.plan === "app" ? "Round planned. Next, a reefer sends an alarm." : "You keep the full round. Next, a reefer sends an alarm.", actions: [next("alarm"), undo(() => { S.plan = null; })] }
          : { text: "Plan today's round: check only reefers with no check for a day.", actions: [
              { id: "act-plan", label: "Plan the round from the app", icon: "check", primary: true, run: () => { S.plan = "app"; log("07:40", "You", `Planned the round from the app: ${DUE} reefers`); unlock(2); } },
              { id: "act-full", label: "Keep the full round", run: () => { S.plan = "full"; log("07:40", "You", "Kept the full round"); unlock(2); } }
            ] }
      };
    },

    alarm() {
      const steps = `<ol class="do">${DX.steps.map((s) => `<li>${esc(s)}</li>`).join("")}</ol>`;
      const owner = DX.inform ? `${esc(DX.owner)}. Inform: yes. ${esc(DX.informWhy)}` : `${esc(DX.owner)}. Inform: no.`;
      const card = table([
        ["Where", `${DX.where}: the second layer on deck. Last check by hand ${DX.lastCheck}.`],
        ["Reports", `${esc(DX.reported.replace("current 0 A.", "current 0 A: the fan gets no current."))} ${DX.last.supply.toFixed(1)} °C at ${DX.last.time}, set point ${UNIT.set.toFixed(1)} °C.`],
        ["How critical", `${DX.level}. The cargo passes ${UNIT.hi.toFixed(1)} °C in about ${DX.toLimit} min.`, true],
        ["Cause", esc(DX.cause)],
        ["Parts", `${DX.parts[0].qty} × ${DX.parts[0].name.toLowerCase()}. ${DX.parts[0].onBoard} on board.`],
        ["Owner", owner],
        ["Unit", `Built ${DX.built} in ${DX.plant}, ${DX.age} years old.`]
      ], "alarm-table");
      const draft = DX.inform ? `<div class="vc-callout vc-callout--ai msg"><span class="vc-callout__cell" aria-hidden="true">${icon("sparkle")}</span><div class="vc-callout__body"><p class="vc-callout__title">Message to the owner, written by the AI</p><p data-vc-verbatim>To ${esc(DX.owner)}: your medicines reefer in ${DX.where} on the ${esc(D.ship.name)} reports an evaporator fan fault at ${D.alarm.at}. Supply air is ${DX.last.supply.toFixed(1)} °C. The crew replaces the fan motor now. We send the report after the repair.</p>${S.crew ? `<p class="msg-state">${S.crew === "inform" ? `${icon("check", " vc-icon--xs")}Approved and sent by you at 12:46.` : "Not sent. You chose to send the crew only."}</p>` : ""}</div></div>` : "";
      return {
        claim: S.crew ? ["The crew goes to ", E.euroShort(D.alarm.cargoValue), ` of medicines in bay ${UNIT.bay}.`] : ["A fan fault puts ", E.euroShort(D.alarm.cargoValue), " of medicines at risk."],
        stage: { title: `Supply air in the medicines reefer today, in °C`, html: chartHost("chart-temp", tempChart) + baySection(), source: `Source: synthetic modem reports every 15 min, ${D.alarm.readings[0].time} to ${DX.last.time}. The dashed line is the trend, not a reading.` },
        story: { title: "The alarm, and what the crew must do", html: card + `<p class="do-h">What to do, about ${DX.minutes} min</p>` + steps + draft, source: "Source: the app's fault table, owner list and the bay plan. All synthetic." },
        bar: S.crew
          ? { text: "Crew on the way. Next, record the repair.", actions: [next("repair")] }
          : { text: `Send a crew member to bay ${UNIT.bay}. Inform the owner as the lease asks.`, actions: [
              { id: "act-crew-inform", label: "Send crew and inform owner", icon: "check", primary: true, run: () => { S.crew = "inform"; log("12:46", "You", `Sent a crew member to ${DX.where}`); log("12:46", "You", `Approved the AI's message to ${DX.owner}`); unlock(3); } },
              { id: "act-crew-only", label: "Send crew only", run: () => { S.crew = "crew"; log("12:46", "You", `Sent a crew member to ${DX.where}, owner not informed`); unlock(3); } }
            ] }
      };
    },

    repair() {
      const r = S.repair;
      const locked = r.phase > 0;
      const qty = r.parts["evaporator-fan-motor"] || 0;
      const mismatch = /^Replaced/.test(r.action) && qty === 0;
      // Before the test the crew fills the form; once saved it shows as a record that the test cannot change.
      const form = locked
        ? table([["Work done", esc(r.action)], ["Evaporator fan motors used", String(qty)], ["Unit state now", esc(r.state)]]) + `<p class="stage-note">Saved by the crew at 13:12.</p>`
        : `<div class="form" id="repair-form">
        <div class="vc-field"><label class="vc-label" for="f-action">Work done</label>
          <select class="vc-select" id="f-action">${ACTIONS.map((a) => `<option${a === r.action ? " selected" : ""}>${a}</option>`).join("")}</select>
          <p class="vc-help">The app suggests the first one from the alarm.</p></div>
        <div class="vc-field"><label class="vc-label" for="f-motor">Evaporator fan motors used</label>
          <input class="vc-input qty" id="f-motor" type="number" min="0" max="3" step="1" inputmode="numeric" value="${qty}" aria-describedby="f-motor-help">
          <p class="vc-help" id="f-motor-help">${mismatch ? `${icon("warning", " vc-icon--xs")}The work done says replaced, but 0 motors are used. Check the count.` : "Enter 0 to 3."}</p></div>
        <fieldset class="vc-field states"><legend class="vc-label">Unit state now</legend>
          ${STATES.map((st) => `<label class="vc-radio"><input type="radio" name="f-state" value="${st}"${st === r.state ? " checked" : ""}> ${st}</label>`).join("")}</fieldset>
      </div><p class="stage-note">The crew enters what they did. The paper note goes.</p>`;
      const phases = [
        ["Ask the modem for a new report", `Sent through the ship's mobile network at ${D.alarm.repoll.time}.`],
        ["Modem answers", `In ${D.alarm.repoll.answerSeconds} s. Signal ${String(D.alarm.signal.after).replace("-", "−")} dBm, good.`],
        ["New report", `Supply air ${D.alarm.repoll.supply.toFixed(1)} °C, falling. It stayed inside the range.`],
        ["Fan test", `Fan current ${D.alarm.repoll.fan.toFixed(1)} A. The fan turns.`]
      ];
      const net = `<ol class="net" aria-label="The path of the test">${["App on the bridge", "Ship's mobile network", "Modem in the reefer", "Reefer controller"].map((n, i) => `<li class="net-node${r.phase > i ? " is-done" : ""}">${icon(i === 0 ? "layout" : i === 1 ? "radar" : i === 2 ? "pulse" : "cube")}<span>${n}</span></li>`).join("")}</ol>`;
      const log4 = `<ol class="test">${phases.map(([h, d], i) => `<li class="test-row${r.phase > i ? " is-done" : ""}${i === 2 && r.phase > i ? " is-point" : ""}"><span class="test-mark">${r.phase > i ? icon("check") : `<span class="test-wait">${i + 1}</span>`}</span><span><strong>${h}</strong> <span class="test-d">${r.phase > i ? d : "Waits for the test."}</span></span></li>`).join("")}</ol>`;
      return {
        claim: r.ok ? ["The modem test passes: air at ", `${D.alarm.repoll.supply.toFixed(1)} °C`, ", falling."] : ["The crew replaces ", "1 fan motor", ` in bay ${UNIT.bay}.`],
        labels: ["What the crew enters", "What the app tests"],
        stage: { title: "The crew's form, filled on a phone at the reefer", html: form, source: "Source: the app's maintenance form. The values are the crew's, in this simulation." },
        story: { title: "The app tests the modem and asks for a new report", html: net + log4, source: "Source: the simulated modem of the medicines reefer." },
        bar: r.ok
          ? { text: "The reefer works and reports again. Next, the report.", actions: [next("report")] }
          : r.phase > 0
            ? { text: "The app asks the reefer for a new report.", actions: [{ id: "act-testing", label: `Testing… ${Math.min(r.phase, 4)} of 4`, icon: "refresh", primary: true, disabled: true, run: () => {} }] }
            : { text: "Check the form. Then test the modem and ask for a new report.", actions: [{ id: "act-test", label: "Save and test the modem", icon: "refresh", primary: true, run: runTest }] }
      };
    },

    report() {
      const rows = report();
      const sheet = `<div class="sheet-wrap" tabindex="0" role="region" aria-label="The report as a spreadsheet"><table class="sheet">
        <thead><tr><th class="rn" scope="col"><span class="vc-visually-hidden">Row</span></th><th scope="col">A · Field</th><th scope="col">B · Value</th><th scope="col">C · Taken from</th></tr></thead>
        <tbody>${rows.map((r, i) => `<tr><th class="rn" scope="row">${i + 2}</th><td>${esc(r.field)}</td><td class="ai-cell">${esc(r.value)}</td><td class="from">${esc(r.from)}</td></tr>`).join("")}</tbody></table></div>`;
      const flow = `<div class="flows">
        <div class="flow"><p class="flow-h">Today</p><ol class="flow-steps"><li>Crew writes on paper</li><li class="is-point">Officer types 14 fields into the spreadsheet</li><li>Head office checks by hand</li></ol></div>
        <div class="flow"><p class="flow-h">With Reefer Watch</p><ol class="flow-steps"><li>Crew fills the form</li><li class="is-ai">AI fills the 14 fields</li><li class="is-you">You check and send</li></ol></div>
      </div>
      <div class="vc-callout vc-callout--ai"><span class="vc-callout__cell" aria-hidden="true">${icon("sparkle")}</span><div class="vc-callout__body"><p class="vc-callout__title">The AI on board</p><p>I took each value from the form, the modem or the bay plan. Column C shows the source. Nothing leaves the ship before you approve.</p>${S.sent ? `<p class="msg-state">${icon("check", " vc-icon--xs")}Approved and sent by you at 13:20.</p>` : ""}</div></div>`;
      return {
        claim: S.sent ? ["You send the report: ", "0 fields", " typed by hand."] : ["The AI fills ", `${rows.length} of 14`, " report fields."],
        labels: ["What the AI fills", "Who does the work"],
        stage: { title: "Maintenance report for the owner and head office", html: sheet + (S.sent ? `<p><button type="button" class="vc-button vc-button--secondary vc-button--sm" id="act-xlsx">${icon("download")}Download the report (.xlsx)</button></p>` : ""), source: "Source: the AI on board, filled from the crew's form, the modem and the bay plan. Simulated." },
        story: { title: "Who types the report, today and with the app", html: flow, source: "Source: the process the crew and officers follow today, as described by the carrier." },
        bar: S.sent
          ? { text: "Sent. Next, the cloud AI checks the report.", actions: [next("check")] }
          : { text: "Check the 14 fields. Then approve and send them to head office.", actions: [
              { id: "act-send", label: "Approve and send", icon: "check", primary: true, run: () => { S.sent = true; log("13:20", "You", "Approved and sent the maintenance report"); unlock(5); } },
              { id: "act-back-form", label: "See the form", run: () => go("repair", true) }
            ] }
      };
    },

    check() {
      const v = checks();
      const firstFlag = v.flagged[0];
      const rows = v.checks.map((c) => `<tr${c.ok ? "" : c === firstFlag ? ' class="is-point"' : ' class="is-flag"'}><td class="ck">${c.ok ? icon("success") + '<span class="vc-visually-hidden">Passed</span>' : icon("warning") + '<span class="vc-visually-hidden">Flagged</span>'}</td><th scope="row">${esc(c.label)}</th><td>${c.ok ? "Passed" : `Flagged: ${esc(c.flag)}.`}</td></tr>`).join("");
      const m = motor();
      const diagram = `<ol class="pipe" aria-label="Where the report goes">
        <li>${icon("memo")}<span>Report from the ship</span></li>
        <li class="is-ai">${icon("search")}<span>Cloud AI checks it against the fleet data</span></li>
        <li>${icon("building")}<span>Head office and the owner get it</span></li>
        <li class="is-ai">${icon("chart-line")}<span>Parts AI forecasts the stock</span></li>
      </ol>`;
      const stockFlag = v.flagged.some((c) => c.id === "stock");
      const said = v.flagged.length
        ? `${v.passed} of ${v.checks.length} checks pass. ${v.flagged.length === 1 ? "One flag" : `${v.flagged.length} flags`}: ${v.flagged.map((c) => c.flag).join("; ")}. ${stockFlag ? "I start a parts forecast for the ship." : "I ask the officer to check the report."}`
        : `All ${v.checks.length} checks pass. The parts forecast runs as usual.`;
      const note = `<div class="vc-callout vc-callout--ai"><span class="vc-callout__cell" aria-hidden="true">${icon("sparkle")}</span><div class="vc-callout__body"><p class="vc-callout__title">The cloud AI</p><p>${said}</p></div></div>`;
      return {
        claim: ["The cloud AI passes ", `${v.passed} of ${v.checks.length}`, ` checks${v.flagged.length ? ` and flags ${v.flagged.length}` : ""}.`],
        labels: ["What the cloud AI finds", "Where the report goes"],
        stage: { title: "Checks on the report, against the fleet data", html: `<div class="vc-table-wrap"><table class="vc-table vc-table--compact checks"><tbody>${rows}</tbody></table></div>`, source: "Source: the simulated cloud AI. Fleet data and minimum stock are synthetic." },
        story: { title: "Where the report goes after you send it", html: diagram + note, source: "Source: the simulated cloud service of the carrier." },
        bar: { text: "Head office has the report. Next, the forecast for the flagged parts.", actions: [next("resupply", "Next: Resupply")] }
      };
    },

    resupply() {
      const opts = options();
      const b = best();
      const rule = ruleOption();
      const m = motor();
      const max = Math.max(...opts.map((o) => o.total));
      const bars = `<div class="vc-bars" role="img" aria-label="Total cost of a delivery: ${opts.map((o) => `${o.name} ${E.euro(o.total)}`).join(", ")}.">${opts.map((o) => `<div class="vc-bars__row${o.port === b.port ? " is-point" : ""}"><span class="vc-bars__label">${o.name}<small>Day ${o.day}</small></span><span class="vc-bars__track"><span class="vc-bars__bar" data-value="${(o.total / max) * 100}"></span></span><span class="vc-bars__value">${E.euro(o.total)}</span></div>`).join("")}</div>`;
      const rest = stock().filter((p) => p.id !== m.id);
      const others = `<p class="others">The other ${rest.length} parts last ${Math.floor(Math.min(...rest.map((p) => p.daysToMin)))} days or more before their minimum.</p>`;
      const breakdown = `<details class="raw cost"><summary>Show the cost of each port</summary><div class="vc-table-wrap"><table class="vc-table vc-table--compact"><thead><tr><th scope="col">Port</th><th scope="col" class="vc-num">Parts</th><th scope="col" class="vc-num">Freight</th><th scope="col" class="vc-num">Agent</th><th scope="col" class="vc-num">Risk</th><th scope="col" class="vc-num">Total</th></tr></thead><tbody>${opts.map((o) => `<tr><th scope="row">${o.name}</th><td class="vc-num">${E.euro(o.parts)}</td><td class="vc-num">${E.euro(o.freight)}</td><td class="vc-num">${E.euro(o.agent)}</td><td class="vc-num">${E.euro(o.risk)}</td><td class="vc-num">${E.euro(o.total)}</td></tr>`).join("")}</tbody></table></div></details>`;
      const api = `<details class="raw"><summary>Show the request to the schedule service</summary><pre data-vc-verbatim>${esc(D.schedule.request)}\n${esc(JSON.stringify(D.schedule.calls.map((c) => ({ port: port(c.port), eta: c.eta })), null, 1))}</pre></details>`;
      const chosen = S.port ? (S.port === "rule" ? null : opts.find((o) => o.port === S.port)) : null;
      const note = `<div class="vc-callout vc-callout--ai"><span class="vc-callout__cell" aria-hidden="true">${icon("sparkle")}</span><div class="vc-callout__body"><p class="vc-callout__title">The parts AI</p><p>Order ${D.resupply.orderQty} fan motors to ${b.name}. The ship is there on day ${b.day}, before the last motor goes. It costs ${E.euro(rule.total - b.total)} less than the next port.${dip(b) < m.min ? ` Stock dips to ${dip(b)} before ${b.name}. Only days with none count as risk.` : ""}</p>${S.port ? `<p class="msg-state">${icon("check", " vc-icon--xs")}${chosen ? `Order to ${chosen.name} approved by you at 13:25.` : "Left to head office: it orders to the next port."}</p>` : ""}</div></div>`;
      const claim = !S.port ? ["Fan motors run out in ", `${Math.round(m.daysToEmpty)} days`, "."]
        : S.port === "rule" ? ["Head office orders to the next port: ", E.euro(rule.total), "."]
          : chosen.port === b.port ? [`${chosen.name} costs `, E.euro(chosen.total), `, ${E.euro(rule.total - chosen.total)} less than ${rule.name}.`]
            : [`${chosen.name} costs `, E.euro(chosen.total), " in total."];
      const choose = opts.map((o) => ({ id: `act-port-${o.name.toLowerCase()}`, label: `Order to ${o.name}`, icon: o.port === b.port ? "check" : null, primary: o.port === b.port, run: () => { S.port = o.port; log("13:25", "You", `Approved an order of ${D.resupply.orderQty} fan motors to ${o.name}, ${E.euro(o.total)}`); } }));
      return {
        claim,
        stage: { title: "Evaporator fan motors on board, next 16 days", html: chartHost("chart-stock", stockChart) + others, source: `Source: synthetic stock and use per day across the ship's ${REEFERS.length} reefers. Days with no motor on board count as risk.` },
        story: { title: "Total cost of a delivery to each port, in €", html: bars + breakdown + api + note, source: "Source: simulated commercial schedule API (application programming interface). Risk: days without a spare × failures a day × €45,000 a failure." },
        bar: S.port
          ? { text: chosen ? `Order approved for ${chosen.name}. Nothing leaves this page.` : "No order now. Head office orders to the next port.", actions: [undo(() => { S.port = null; }), { id: "act-again", label: "Start again", icon: "refresh", run: restart }] }
          : { text: `Choose the port for ${D.resupply.orderQty} new fan motors. ${b.name} costs least.`, actions: [...choose, { id: "act-rule", label: "Leave it to head office", run: () => { S.port = "rule"; log("13:25", "You", "Left the order to head office"); } }] }
      };
    }
  };

  const next = (id, label) => ({ id: "act-next", label: label || `Next: ${STEPS[IDS.indexOf(id)].label}`, icon: "arrow-right", primary: true, run: () => { unlock(IDS.indexOf(id)); go(id, true); } });
  const undo = (fn) => ({ id: "act-undo", label: "Undo", icon: "arrow-left", run: fn });
  function unlock(i) { S.reached = Math.max(S.reached, i); }

  // ---- the replay inside step 4: it stops at the end of the step and waits -----------------------
  let testTimer = 0;
  function runTest() {
    const f = readForm();
    Object.assign(S.repair, f);
    log("13:12", "Crew", `Saved the form: ${f.action.toLowerCase()}`);
    const finish = () => { S.repair.phase = 4; S.repair.ok = true; log("13:14", "App", "Modem test passed, new report received"); unlock(4); render(true); };
    if (reduced()) { finish(); return; }
    S.repair.phase = 1;
    render(true);
    announce("Test 1 of 4: the app asks the modem for a new report.");
    const tick = () => {
      if (S.repair.phase >= 3) { finish(); announce("Test passed. The fan turns and the air is inside the range."); return; }
      S.repair.phase += 1;
      render(false);
      announce(`Test ${S.repair.phase} of 4.`);
      testTimer = setTimeout(tick, 700);
    };
    testTimer = setTimeout(tick, 700);
  }
  function readForm() {
    const action = $("f-action")?.value || S.repair.action;
    const qty = Math.max(0, Math.min(3, Math.round(Number($("f-motor")?.value) || 0)));
    const state = document.querySelector('input[name="f-state"]:checked')?.value || S.repair.state;
    return { action, parts: { "evaporator-fan-motor": qty }, state };
  }

  // ---- drawing a step --------------------------------------------------------------------------------
  function setClaim([before, mark, after]) {
    $("claim").innerHTML = `${esc(before)}<mark>${esc(mark)}</mark>${esc(after)}`;
  }
  function setBar({ text, actions }, focusBar) {
    $("move-text").textContent = text;
    const box = $("move-actions");
    box.replaceChildren(...actions.map((a) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.id = a.id;
      btn.className = `vc-button${a.primary ? " vc-attention" : " vc-button--secondary"}`;
      if (a.icon) btn.insertAdjacentHTML("afterbegin", icon(a.icon));
      btn.append(a.label);
      if (a.disabled) btn.disabled = true;
      btn.addEventListener("click", () => { a.run(); render(true); });
      return btn;
    }));
    if (focusBar) (box.querySelector(".vc-attention") || box.querySelector("button"))?.focus({ preventScroll: true });
  }
  function drawLog() {
    if (!S.log.length) return "";
    return `<details class="log"><summary>Decision log, ${S.log.length} ${S.log.length === 1 ? "entry" : "entries"}</summary><ol>${S.log.map((l) => `<li><time>${l.time}</time> ${esc(l.who)}: ${esc(l.what)}</li>`).join("")}</ol></details>`;
  }

  let lastStep = null;
  /** Draws the step on screen from the state. moved: a person's action changed it. */
  function render(moved) {
    const at = IDS.indexOf(S.step);
    const v = VIEWS[S.step]();
    document.body.dataset.step = S.step;
    setClaim(v.claim);
    $("relation").hidden = at !== 0;
    const n = at + 1;
    $("stage-no").textContent = `Exhibit ${n}.1`;
    $("story-no").textContent = `Exhibit ${n}.2`;
    const [left, right] = v.labels || ["What the ship's data shows", "What the app and its AI do"];
    $("stage-label").textContent = left;
    $("story-label").textContent = right;
    $("stage-title").textContent = v.stage.title;
    $("story-title").textContent = v.story.title;
    const openDetails = [...document.querySelectorAll("#body details[open]")].map((d) => d.className);
    $("stage-body").innerHTML = v.stage.html;
    $("story-body").innerHTML = v.story.html + drawLog();
    for (const d of document.querySelectorAll("#body details")) if (openDetails.includes(d.className)) d.open = true;
    $("stage-source").textContent = v.stage.source;
    $("story-source").textContent = v.story.source;
    for (const bar of document.querySelectorAll(".vc-bars__bar[data-value]")) bar.style.setProperty("--value", bar.dataset.value);
    for (const g of document.querySelectorAll("[data-cols]")) g.style.setProperty("--cols", g.dataset.cols);
    drawCharts();
    const barFocus = moved && $("move").contains(document.activeElement);
    setBar(v.bar, barFocus || (moved && document.activeElement === document.body));
    // the stepper
    for (const li of document.querySelectorAll("#steps .vc-step")) {
      const k = IDS.indexOf(li.dataset.step);
      const b = li.querySelector("button");
      li.classList.toggle("vc-step--current", k === at);
      li.classList.toggle("vc-step--done", k < at || (k <= S.reached && k !== at && k < S.reached));
      if (k === at) b.setAttribute("aria-current", "step"); else b.removeAttribute("aria-current");
      b.disabled = k > S.reached;
    }
    drawFigures(moved);
    if (lastStep !== S.step) announce(`Step ${n} of 7, ${STEPS[at].label}. ${$("claim").innerText}`);
    lastStep = S.step;
  }
  function announce(t) { $("announce").textContent = t; }

  /** Opens a step. A step opens only once the one before it is done: nothing skips ahead. */
  function go(id, byPerson) {
    const k = IDS.indexOf(id);
    if (k < 0 || k > S.reached) return;
    clearTimeout(testTimer);
    if (S.repair.phase > 0 && !S.repair.ok) S.repair.phase = 0;
    // A new step starts without the last step's highlighter: a mark means "this just moved".
    if (id !== S.step && window.Vici && window.Vici.figure) for (const el of document.querySelectorAll(".vc-figures [data-vc-changed]")) window.Vici.figure(el, undefined, { mark: false });
    S.step = id;
    if (id === "alarm") S.alarmSeen = true;
    render(byPerson);
    const url = new URL(location.href);
    if (k === 0) url.searchParams.delete("step"); else url.searchParams.set("step", id);
    history.replaceState(null, "", url);
    if (byPerson) { $("body").scrollTop = 0; $("claim").focus({ preventScroll: true }); }
  }

  function restart() {
    clearTimeout(testTimer);
    S = fresh();
    for (const k of Object.keys(shown)) delete shown[k];
    for (const id of Object.keys(first)) { const s = $(id).querySelector(".vc-stat__was"); if (s) s.remove(); }
    go("load", true);
  }

  /** A link to a step (?step=report) opens it with every step before it done the way the guide shows. */
  function openAt(id) {
    const k = IDS.indexOf(id);
    if (k >= 1) { S.loaded = true; log("07:30", "You", "Loaded the bay plan"); }
    if (k >= 2) { S.plan = "app"; log("07:40", "You", `Planned the round from the app: ${DUE} reefers`); }
    if (k >= 3) { S.crew = "inform"; log("12:46", "You", `Sent a crew member to ${DX.where}`); log("12:46", "You", `Approved the AI's message to ${DX.owner}`); }
    if (k >= 4) { S.repair.phase = 4; S.repair.ok = true; log("13:12", "Crew", "Saved the form: replaced the evaporator fan motor"); log("13:14", "App", "Modem test passed, new report received"); }
    if (k >= 5) { S.sent = true; log("13:20", "You", "Approved and sent the maintenance report"); }
    S.reached = Math.max(0, k);
    S.alarmSeen = k >= 2;
    S.step = k >= 0 ? id : "load";
  }

  // ---- wiring ---------------------------------------------------------------------------------------
  for (const li of document.querySelectorAll("#steps .vc-step")) li.querySelector("button").addEventListener("click", () => go(li.dataset.step, true));
  document.addEventListener("keydown", (e) => {
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
    if (document.querySelector("dialog[open]")) return;
    // The step keys work only where no control wants them: the page, the claim or a step in the band.
    const t = e.target;
    if (!(t === document.body || t === document.documentElement || t.id === "claim" || t.id === "main" || (t.closest && t.closest("#steps")))) return;
    const at = IDS.indexOf(S.step);
    let to = null;
    if (e.key === "ArrowRight" || e.key === "PageDown") to = IDS[at + 1];
    else if (e.key === "ArrowLeft" || e.key === "PageUp") to = IDS[at - 1];
    else if (e.key === "Home") to = IDS[0];
    if (!to || IDS.indexOf(to) > S.reached) return;
    e.preventDefault();
    go(to, true);
  });
  // The form on step 4 keeps what the crew enters while the step is open.
  document.addEventListener("change", (e) => {
    if (!(e.target.closest && e.target.closest("#repair-form") && S.repair.phase === 0)) return;
    const before = /^Replaced/.test(S.repair.action) && !(S.repair.parts["evaporator-fan-motor"] || 0);
    Object.assign(S.repair, readForm());
    const now = /^Replaced/.test(S.repair.action) && !(S.repair.parts["evaporator-fan-motor"] || 0);
    if (before !== now) { const id = e.target.id; render(false); $(id)?.focus(); }
  });
  // The report as a real spreadsheet: a small .xlsx built here, in the browser. Nothing is sent.
  document.addEventListener("click", (e) => {
    if (!(e.target.closest && e.target.closest("#act-xlsx"))) return;
    const rows = [["Field", "Value", "Taken from"], ...report().map((r) => [r.field, r.value, r.from])];
    const blob = window.Xlsx.book("Report", rows);
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "reefer-maintenance-report.xlsx";
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    announce("The report downloads as a spreadsheet.");
  });
  // Counts open the reefers they count.
  document.addEventListener("click", (e) => {
    const c = e.target.closest && e.target.closest(".vc-count[data-filter]");
    if (c) fillReefers(c.dataset.filter);
  }, true);
  function fillReefers(filter) {
    const list = REEFERS.filter((r) => filter === "all" || E.band(r.lastCheckHours).id === filter).sort((a, b) => b.lastCheckHours - a.lastCheckHours);
    const b = E.BANDS.find((x) => x.id === filter);
    $("reefers-title").textContent = !b ? `Reefers on deck: ${list.length}` : b.id === "old" ? `Reefers with no check for a day: ${list.length}` : `Reefers checked by hand ${b.label} ago: ${list.length}`;
    $("reefers-body").innerHTML = `<div class="vc-table-wrap"><table class="vc-table vc-table--compact"><thead><tr><th scope="col">Reefer and slot</th><th scope="col">Range</th><th scope="col">Last check</th><th scope="col">Owner</th></tr></thead><tbody>${list.map((r) => `<tr><th scope="row">${esc(E.reeferName(r))}</th><td class="vc-num">${r.lo.toFixed(1)} to ${r.hi.toFixed(1)} °C</td><td>${E.ageWords(r.lastCheckHours)}</td><td>${esc(r.owner)}</td></tr>`).join("")}</tbody></table></div><p class="vc-help">Synthetic data. The app names each reefer by its cargo and slot.</p>`;
  }
  // After the guide closes on start, the claim takes the focus, so the first Tab goes into the step. Opened
  // from the band, Vici gives the focus back to the band's button, and that stays.
  const guide = $("guide");
  guide.addEventListener("close", () => setTimeout(() => {
    const idle = !document.activeElement || document.activeElement === document.body || document.activeElement === document.documentElement;
    if (idle && !document.querySelector("dialog[open]")) $("claim").focus({ preventScroll: true });
  }, 0));

  // ---- start ----------------------------------------------------------------------------------------
  const asked = new URL(location.href).searchParams.get("step");
  if (asked && IDS.includes(asked)) openAt(asked);
  render(false);
  document.documentElement.dataset.boot = "ready";
  const boot = $("boot");
  boot.dataset.state = "done";
  setTimeout(() => boot.remove(), reduced() ? 0 : 300);

  // For the tests: the engine's view of the case, read only.
  window.ReeferWatch = { state: () => JSON.parse(JSON.stringify(S)), figures, ids: IDS };
})();
