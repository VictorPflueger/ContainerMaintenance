# Gates: Reefer Watch 1.0.0, a new prototype on Vici 2.0

OWNS: index.html, favicon.svg, css/**, js/**, data/**, tools/**, vici/**, tests/**, history/**, README.md, DESIGN.md, .github/workflows/**

Scope: Container Maintenance, a new simulation-only prototype on Vici 2.0 (ViciDesign main bc5a0e6), in British English and ASD-STE100 style, that shows in seven visual steps how an app and three AI agents support reefer monitoring, maintenance, reporting, validation and resupply; merged to main with GitHub Pages serving it.

Run every check from the repository's root, with a ViciDesign checkout of bc5a0e6 at ../ViciDesign and Playwright's global modules on NODE_PATH (/opt/node22/lib/node_modules here). Run gate-check with --jobs 1: the browser suites collide when run side by side.

- [ ] G1: Vici's page check passes on index.html (release, linked files, no 1.x names, byline, writing, guide, AI notice, exhibits, counts, storage, policy, parts)
  CHECK: node ../ViciDesign/integrations/claude/skills/vici/scripts/check-page.mjs index.html
  EXPECT: PAGE OK
  EVIDENCE: pending

- [ ] G2: vici/dist and vici/assets are byte for byte ViciDesign bc5a0e6's, and the page loads nothing from another host
  CHECK: node tests/vici-copy.mjs
  EXPECT: VICI COPY OK
  EVIDENCE: pending

- [ ] G3: the engine is right, each figure measured against an independent recount: BAPLIE parse (containers, reefers, dangerous goods, slots), check ages and bands, the alert's diagnosis, the report's fields, the cloud checks, the stock forecast and the cost-optimal port by brute force
  CHECK: node tests/engine.mjs
  EXPECT: ENGINE OK
  EVIDENCE: pending

- [ ] G4: the story holds: seven steps, each with a claim of 56 characters at most with its mark, an ask of 75 at most, two labelled exhibits of which at least one is a picture (map, chart, sheet or diagram), and every decision moves the key figure it names, with Undo where a decision can be taken back
  CHECK: node tests/story.mjs
  EXPECT: STORY OK
  EVIDENCE: pending

- [ ] G5: nothing advances by itself: every step and every decided state held 30 s without input, no countdown or Play control, a planted auto-press caught
  CHECK: node history/idle-gate.mjs
  EXPECT: IDLE GATE OK
  EVIDENCE: pending

- [ ] G6: Vici's checks (exhibits, counts, byline, writing, panels, short forms, names not ids, no advance, AI notice) hold on every rendered screen of the walk, and the browser keeps only vc-theme and vc-guide; each check first caught a planted mistake
  CHECK: node history/run-checks.mjs
  EXPECT: RUN CHECKS OK
  EVIDENCE: pending

- [ ] G7: the layout fits: at 1280 × 720 and 1024 × 768, light and dark, band on one row, claim in two lines, bar and byline in view, exhibits above the bar, every option above the bar; at 375 and 320 px nothing runs wider than the screen and the phone bar keeps one row
  CHECK: node history/layout.mjs
  EXPECT: LAYOUT OK
  EVIDENCE: pending

- [ ] G8: the How it works guide passes Vici's browser test
  CHECK: node history/guide-check.mjs
  EXPECT: GUIDE BEHAVIOUR OK
  EVIDENCE: pending

- [ ] G9: keyboard alone walks all seven steps and every decision with a visible focus ring at each stop, and with reduced motion nothing animates; Vici's colour roles keep 4.5:1 for the page's own text pairs in both themes
  CHECK: node history/a11y.mjs
  EXPECT: A11Y OK
  EVIDENCE: pending

- [ ] G10: the words keep ASD-STE100 style and the house rules on every screen and in the guide: sentences of 25 words at most (20 in instructions), no dashes as punctuation, British spelling, lang="en-GB", no stock words
  CHECK: node history/words.mjs
  EXPECT: WORDS OK
  EVIDENCE: pending

- [ ] G11: simulation only: SIMULATION in the band, no live control, no key field, no AI notice needed, and a full walk makes no request to another host
  CHECK: node tests/simulation-only.mjs
  EXPECT: SIMULATION ONLY OK
  EVIDENCE: pending

- [ ] G12: the page icon (favicon, band, loading screen) is Vici's cube, the icon proposed for the website card
  CHECK: node tests/page-icon.mjs
  EXPECT: PAGE ICON OK
  EVIDENCE: pending

- [ ] G13: README and DESIGN.md say what is real and what is synthetic, name version 1.0.0 and the Vici commit, and the page links nowhere to its own repository
  CHECK: node tests/docs.mjs
  EXPECT: DOCS OK
  EVIDENCE: pending

- [ ] G14: every review skill in the project instructions ran on the page (impeccable audit and critique, unslop, accessibility review, UX heuristics, refactoring UI, design audit, Steve Jobs review), and every finding is fixed or answered in history/REVIEW.md
  EVIDENCE: pending

- [ ] G15: an independent partner review of the page returns the verdict "ready"
  EVIDENCE: pending

- [ ] G16: screenshots of every step at 1920 × 1080, 1280 × 720 and 375 px, light and dark, are in history/screenshots and on the pull request
  EVIDENCE: pending

- [ ] G17: CI is green on the pull request's head commit
  EVIDENCE: pending

- [ ] G18: merged by hand; GitHub Pages serves 1.0.0 and the live-site workflow walks the simulation there
  EVIDENCE: pending
