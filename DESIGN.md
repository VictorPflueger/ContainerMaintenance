# Reefer Watch: design

Reefer Watch is drawn in Vici 2.0 (ViciDesign `bc5a0e6`), unchanged, from `vici/`. This file records what the page adds and why. Vici's own DESIGN.md holds the rules.

## The screen

`body.vc-screen`: the band (name with the cube icon, SIMULATION, the seven steps, How it works, the theme), the claim with its four key figures, two panels, the decision bar and the byline in the foot. The left panel is always **What the ship's data shows**; the right panel is **What the app and its AI do**. One sentence on step 1 says so.

| Step | Exhibit n.1 (the ship's data) | Exhibit n.2 (the app and its AI) |
|---|---|---|
| 1 Load | Deck map from above, one cell for each stack | What the app reads in the file, and the file's first lines |
| 2 Watch | The same map, reefer stacks shaded by the oldest check | Reefers by last check (bars), the full round and the round from the app |
| 3 Alarm | Supply air today (line chart with the cargo's range and the trend), bay 34 seen from aft | The alarm card, the crew's steps, the AI's message to the owner |
| 4 Repair | The crew's form | The path of the modem test, and its four results |
| 5 Report | The report as a spreadsheet, every cell the AI filled in the AI's colour | Who types the report, today and with the app |
| 6 Check | The cloud AI's six checks | Where the report goes |
| 7 Resupply | Fan motors on board for 16 days, with the ports ahead | Total cost of a delivery to each port (bars) |

## Colour

| Colour | Means |
|---|---|
| Grey (`--vc-data-rest`) | Everything not in question |
| The point (`--vc-data-point`, `--vc-point`) | The one thing each exhibit is about: the reefer stacks, the oldest checks, the alarm, the flag, the cheapest port |
| The merlot ramp (`--vc-seq-2`, `3`, `5`, `7`) | How long ago a reefer was checked by hand, pale to dark |
| Info (`--vc-info-*`) with the sparkle | What an AI wrote, filled or found |
| Ink on `--vc-surface-selected` | You: your check and send |

## Motion

The highlighter draws on a key figure that a decision moved (Vici.figure). The modem test on step 4 shows its four results one after another, 0.7 s apart, then stops and waits. Under reduced motion it shows all four at once and nothing draws.

## Rules kept

- Nothing moves on by itself (history/idle-gate.mjs).
- Names, not record ids: a reefer is its cargo and its slot ("Medicines reefer in bay 34, row 03, tier 84"); container numbers, the voyage number and port codes stay in the data.
- Every count of reefers opens the reefers it counts.
- Short forms (BAPLIE, SMDG, API) are written out where they first appear on a step; `js/glossary.js` lists them.
- Charts are drawn at the width they are shown, so their words stay at 14 px.
- Nothing is stored: the state lives in the page's memory; only Vici keeps `vc-theme` and `vc-guide`.
