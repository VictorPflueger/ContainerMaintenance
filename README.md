# Reefer Watch

**Version 1.0.0.** A prototype for container maintenance at sea. It shows in seven steps how an app and three AI agents help a ship's crew keep reefers working. Reefers are containers that keep cargo cold, such as fruit, fish or medicines.

Today the crew walks the deck once a day. They check each reefer with paper and pen. An officer types the notes into a spreadsheet, and head office checks it by hand. Ships now carry a mobile network, so each reefer's modem can report every 15 min. Reefer Watch uses these reports.

## The seven steps

| Step | What you see | What you decide | Key figure it moves |
|---|---|---|---|
| 1 Load | The app reads the voyage's bay plan file and draws every reefer on a deck map | Load the bay plan | |
| 2 Watch | When the crew last checked each reefer by hand, on the map and in bars | Plan the round from the app, or keep the full round | Deck round a day |
| 3 Alarm | A medicines reefer reports a fan fault: where it is, what it reports, how critical, what to do, the parts, the owner and the unit's data | Send the crew and inform the owner, or send the crew only | Cargo at risk, Deck round a day |
| 4 Repair | The crew's form, and a modem test that asks the reefer for a new report | Save and test the modem | Cargo at risk |
| 5 Report | The AI on board fills the 14 report fields; an officer checks and sends | Approve and send | Typed by hand |
| 6 Check | The AI in the cloud checks the report against the fleet data and flags the fan motor stock | | |
| 7 Resupply | The parts AI forecasts the stock and prices a delivery to each port ahead | Order to a port, or leave it to head office | Resupply cost |

Nothing moves on by itself. Every step opens on a click or a key.

## What is real and what is synthetic

- **Synthetic:** the ship Aurora Lyra and its carrier, all 879 containers, the 84 reefers, their owners, build data and checks, the alarm and its readings, the spare parts, their use and prices, and the port costs. `tools/build-data.mjs` makes them with a fixed seed.
- **Real:** the layout of the bay plan file, BAPLIE 2.2 of the SMDG (Ship Message Design Group), on UN/EDIFACT D.95B; the ports; the container numbers' check digits (ISO 6346); and the arithmetic.
- **Simulated:** the modem and the ship's network, the three AI agents and the commercial schedule service. The page calls no AI model and connects to no server. It has no live mode.

## Words

The text follows ASD-STE100 Simplified Technical English: short sentences (25 words at most, 20 in an instruction), one instruction for each sentence, active verbs and common words, in British English. `history/words.mjs` checks every screen.

## Run it

Open `index.html` in a browser, from disk or from any web server. It needs nothing else.

The tests need Node.js 18 or later, Playwright with Chromium, and a checkout of ViciDesign at commit `bc5a0e6` next to this folder (`../ViciDesign`):

```sh
NODE_PATH="$(npm root -g)" node tests/run-all.mjs
```

`history/GATES.md` lists every gate of this release with the command that checks it.

## Built with

Vici 2.0, Victor Pflüger's design system, copied unchanged into `vici/` from ViciDesign main at commit `bc5a0e6` (package version 2.0.0). See `vici/README.md` and `DESIGN.md`.
