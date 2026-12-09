# Gates: Reefer Watch 1.0.0, a new prototype on Vici 2.0

OWNS: index.html, favicon.svg, css/**, js/**, data/**, tools/**, vici/**, tests/**, history/**, README.md, DESIGN.md, .github/workflows/**

Scope: Container Maintenance, a new simulation-only prototype on Vici 2.0 (ViciDesign main bc5a0e6), in British English and ASD-STE100 style, that shows in seven visual steps how an app and three AI agents support reefer monitoring, maintenance, reporting, validation and resupply; merged to main with GitHub Pages serving it.

Run every check from the repository's root, with a ViciDesign checkout of bc5a0e6 at ../ViciDesign and Playwright's global modules on NODE_PATH (/opt/node22/lib/node_modules here). Run gate-check from the root with --cwd . --jobs 1: the commands are written from the root, and the browser suites collide when run side by side.

- [x] G1: Vici's page check passes on index.html (release, linked files, no 1.x names, byline, writing, guide, AI notice, exhibits, counts, storage, policy, parts)
  CHECK: node ../ViciDesign/integrations/claude/skills/vici/scripts/check-page.mjs index.html
  EXPECT: PAGE OK
  EVIDENCE: automatic-evidence=v1; definition-sha256=cbb4cfb886b43b725e56940cd302d0b311a9c83dcc82a05ce768cb9f82a528ac; exit=0; EXPECT=matched; output-sha256=24f679203125be4bb8fa9b03a03267cb2bb619084889ebe7cd25e8989910a278; output-bytes=297; shell=/bin/sh; cwd=/home/user/containermaintenance; path=47bb8d720f80/16 entries

- [x] G2: vici/dist and vici/assets are byte for byte ViciDesign bc5a0e6's, and the page loads nothing from another host
  CHECK: node tests/vici-copy.mjs
  EXPECT: VICI COPY OK
  EVIDENCE: automatic-evidence=v1; definition-sha256=1fa831f33ac384276615a307f44a245b7ee77d9a68a55ae3b5fe06830b92ef57; exit=0; EXPECT=matched; output-sha256=c0431e19812bf1237e89f55ed7fb7c28c16c4b625aa73403fc10dba57c6bf3e7; output-bytes=61; shell=/bin/sh; cwd=/home/user/containermaintenance; path=47bb8d720f80/16 entries

- [x] G3: the engine is right, each figure measured against an independent recount: BAPLIE parse (containers, reefers, dangerous goods, slots), check ages and bands, the alert's diagnosis, the report's fields, the cloud checks, the stock forecast and the cost-optimal port by brute force
  CHECK: node tests/engine.mjs
  EXPECT: ENGINE OK
  EVIDENCE: automatic-evidence=v1; definition-sha256=5d7d188e8573d0233f87f05ce59c683109671c9656bf84f9fbe3a256e3bc7cd7; exit=0; EXPECT=matched; output-sha256=5072185cb691732ddc02c55809f4a71d888a0f40e7e6a011fd7070425126861e; output-bytes=39; shell=/bin/sh; cwd=/home/user/containermaintenance; path=47bb8d720f80/16 entries

- [x] G4: the story holds: seven steps, each with a claim of 56 characters at most with its mark, an ask of 75 at most, two labelled exhibits of which at least one is a picture (map, chart, sheet or diagram), and every decision moves the key figure it names, with Undo where a decision can be taken back
  CHECK: node tests/story.mjs
  EXPECT: STORY OK
  EVIDENCE: automatic-evidence=v1; definition-sha256=4d643d5ae7ffef54849f4e1ea4720bebd6b4371794fdb26cc574e9d0a96bbcb0; exit=0; EXPECT=matched; output-sha256=aa706f830e6b438c90f4ec390a4256d4db8938487d6fb91fbc72be3aaae145b8; output-bytes=54; shell=/bin/sh; cwd=/home/user/containermaintenance; path=47bb8d720f80/16 entries

- [x] G5: nothing advances by itself: every step and every decided state held 30 s without input, no countdown or Play control, a planted auto-press caught
  CHECK: node history/idle-gate.mjs
  EXPECT: IDLE GATE OK
  EVIDENCE: automatic-evidence=v1; definition-sha256=5f48f33f71f958970257cff4aefb933b000627e56526d592bfedfee63e6942b4; exit=0; EXPECT=matched; output-sha256=9b663a8e1ab002a6733ce61570e6bb85f3ecdeacfb2d3c7813069819912e7220; output-bytes=1113; shell=/bin/sh; cwd=/home/user/containermaintenance; path=47bb8d720f80/16 entries

- [x] G6: Vici's checks (exhibits, counts, byline, writing, panels, short forms, names not ids, no advance, AI notice) hold on every rendered screen of the walk, and the browser keeps only vc-theme and vc-guide; each check first caught a planted mistake
  CHECK: node history/run-checks.mjs
  EXPECT: RUN CHECKS OK
  EVIDENCE: automatic-evidence=v1; definition-sha256=ce37af854db1a127ab9256bd58a765083877310e2e359b14c4dda48b1cd00c14; exit=0; EXPECT=matched; output-sha256=7cd2492d6e63138e19ffb89ba2ac838e13ff854c8786d1aca94f102d1c1a4d58; output-bytes=708; shell=/bin/sh; cwd=/home/user/containermaintenance; path=47bb8d720f80/16 entries

- [x] G7: the layout fits: at 1280 × 720 and 1024 × 768, light and dark, band on one row, claim in two lines, bar and byline in view, exhibits above the bar, every option above the bar; at 375 and 320 px nothing runs wider than the screen and the decision bar is pinned to the bottom, 30 % of the screen at most
  CHECK: node history/layout.mjs
  EXPECT: LAYOUT OK
  EVIDENCE: automatic-evidence=v1; definition-sha256=9376fae3e880840ab62f233efff5d07f71f62a0542135614816357d40661a34c; exit=0; EXPECT=matched; output-sha256=9509684c3dced4050aef72dcb7f2f4cab86e99a6861db916cf76018ae8d14959; output-bytes=223; shell=/bin/sh; cwd=/home/user/containermaintenance; path=47bb8d720f80/16 entries

- [x] G8: the How it works guide passes Vici's browser test
  CHECK: node history/guide-check.mjs
  EXPECT: GUIDE BEHAVIOUR OK
  EVIDENCE: automatic-evidence=v1; definition-sha256=e590da91bbedc73ad58df4dd1bab2b919544a620b83c969119a8d4c034115382; exit=0; EXPECT=matched; output-sha256=5781758bf013957a4014165c92ee871878f556bb4d0acc5e8db5875f54a391c6; output-bytes=148; shell=/bin/sh; cwd=/home/user/containermaintenance; path=47bb8d720f80/16 entries

- [x] G9: keyboard alone walks all seven steps and every decision with a visible focus ring at each stop, and with reduced motion nothing animates; Vici's colour roles keep 4.5:1 for the page's own text pairs in both themes
  CHECK: node history/a11y.mjs
  EXPECT: A11Y OK
  EVIDENCE: automatic-evidence=v1; definition-sha256=206ae488d8190a01a8aee082c0443840ab4b377261d743181d67017f292380db; exit=0; EXPECT=matched; output-sha256=bcffd7df2a37430d69537e0b517d732f7eb69c01ce149d5e3f767f69f86cc7ee; output-bytes=217; shell=/bin/sh; cwd=/home/user/containermaintenance; path=47bb8d720f80/16 entries

- [x] G10: the words keep ASD-STE100 style and the house rules on every screen and in the guide: sentences of 25 words at most (20 in instructions), no dashes as punctuation, British spelling, lang="en-GB", no stock words
  CHECK: node history/words.mjs
  EXPECT: WORDS OK
  EVIDENCE: automatic-evidence=v1; definition-sha256=92ff8d29415a0de34ca560c6ae3bde620b41e7ac0f0bdf9a5b57a0c27922cfed; exit=0; EXPECT=matched; output-sha256=91ce676233248a0a75febeec95a6a8bf64f8fa395a0cb298e716dd097793bd25; output-bytes=188; shell=/bin/sh; cwd=/home/user/containermaintenance; path=47bb8d720f80/16 entries

- [x] G11: simulation only: SIMULATION in the band, no live control, no key field, no AI notice needed, and a full walk makes no request to another host
  CHECK: node tests/simulation-only.mjs
  EXPECT: SIMULATION ONLY OK
  EVIDENCE: automatic-evidence=v1; definition-sha256=74264b3232417542f8cbfb5f57aaba39c434f6bc0b2e7bcc53d950813b24557a; exit=0; EXPECT=matched; output-sha256=d623af280ac746c61a4a3ca3540506de13c543af57db1de44db9a4138042ab52; output-bytes=65; shell=/bin/sh; cwd=/home/user/containermaintenance; path=47bb8d720f80/16 entries

- [x] G12: the page icon (favicon, band, loading screen) is Vici's cube, the icon proposed for the website card
  CHECK: node tests/page-icon.mjs
  EXPECT: PAGE ICON OK
  EVIDENCE: automatic-evidence=v1; definition-sha256=3bfb2a0889b6ba1f172463353913634a00393836fe9d1236b0a12825be39a5d5; exit=0; EXPECT=matched; output-sha256=7947f6b34ee883590edfa99214551b831094bb4de7c687b1bd539d700c3d06a9; output-bytes=13; shell=/bin/sh; cwd=/home/user/containermaintenance; path=47bb8d720f80/16 entries

- [x] G13: README and DESIGN.md say what is real and what is synthetic, name version 1.0.0 and the Vici commit, and the page links nowhere to its own repository
  CHECK: node tests/docs.mjs
  EXPECT: DOCS OK
  EVIDENCE: automatic-evidence=v1; definition-sha256=da61df6a3d67e16fa71295ffae1ac3b8863afa03071572dbbbe9f55afd91b9b1; exit=0; EXPECT=matched; output-sha256=19a0e3bf6b510e1f141b992a7af59e17fee9c7246373fd6b5729e8be239a52fc; output-bytes=8; shell=/bin/sh; cwd=/home/user/containermaintenance; path=47bb8d720f80/16 entries

- [x] G14: every review skill in the project instructions ran on the page (impeccable audit and critique, unslop, accessibility review, UX heuristics, refactoring UI, design audit, Steve Jobs review), and every finding is fixed or answered in history/REVIEW.md
  EVIDENCE: 2026-12-09, three read-only review subagents (design lenses 21 findings, accessibility and heuristics 18, partner with Steve Jobs lens 9); each finding fixed or answered in history/REVIEW.md

- [x] G15: an independent partner review of the page returns the verdict "ready"
  EVIDENCE: 2026-12-09, third partner review: "not ready, but only because of one line of text. After that fix, it is ready." The line (Exhibit 7.1 source) is fixed; record in history/REVIEW.md

- [x] G16: screenshots of every step at 1920 × 1080, 1280 × 720 and 375 px, light and dark, are in history/screenshots (the pull request links them)
  CHECK: node history/shots.mjs --check
  EXPECT: SHOTS OK
  EVIDENCE: automatic-evidence=v1; definition-sha256=105d04b4e21b3d2abea0843b2e87cc3cce5279b8ba96289edbfa8cabcfae48ce; exit=0; EXPECT=matched; output-sha256=08c6f72c20711b4b92c62091edde72f5564c1e54d8a8bf67edb58bb8f7066cf2; output-bytes=90; shell=/bin/sh; cwd=/home/user/containermaintenance; path=47bb8d720f80/16 entries

- [x] G17: CI is green on the pull request's head commit
  EVIDENCE: 2026-12-09, PR #1 head facbd8f: both "tests" check runs completed with success

- [x] G18: merged by hand; GitHub Pages serves 1.0.0 and the live-site workflow walks the simulation there
  EVIDENCE: 2026-12-09, PR #1 merged as df4fc14; "pages build and deployment" success; "live site" run 48349382386 on df4fc14 printed LIVE SITE OK
