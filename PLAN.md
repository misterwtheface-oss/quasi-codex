# Quasimorph Codex — PLAN

Phases from `PRD.md` § 3. Tick items as they land.

## Status
- 2026-12-09: intent docs (PRD, SPEC, PLAN) written and agreed with the user. No app code yet.
- Next (user 2026-12-09): reshape these docs into the Ledger pattern (`../tools/app/INTENT_DOCS.md`: CLAUDE.md working
  rules, requirement IDs + acceptance criteria, DECISIONS.md D-001..003 for the choices above, PRODUCT.md, DESIGN.md)
  and get the requirement list approved; then P0.1.

## P0 — live baseline
- [ ] P0.1 Extract side: UI survey (panels, 9-slice margins, colours, fonts via an AssetStudio Font export) into
      `_quasi_extract/notes/research_ui.md`; add firemodes, damage types, globals, difficulty presets, wound-effect
      labels and aug / implant compatibility to `tools/build_app_data.py`
- [ ] P0.2 App data build: `tools/build_data.py --strict` (Shipper art, provenance, data.js, precache, stamp)
- [ ] P0.3 Skeleton: index.html, styles.css (game UI frames, font), app.js router + overlays + Back, sw.js
- [ ] P0.4 Indexes: list + detail for Items, Perks, Classes, Mercenaries, Pacts and curses, Enemies, Body slots;
      search; deep links
- [ ] P0.5 Planner: merc + class + rank + perk grades + difficulty; body (augs, implants); gear; final stats;
      weapon vs enemy; saved builds and share link
- [ ] P0.6 Checks: three worked builds match the in-game class / augmentation screens (record them here); phone
      screenshots (`tools/app/shot.py`), flow / Back check (`tools/app/flow.py`)
- [ ] P0.7 Repo + Pages deploy (auto on push), pre-commit stamp hook

## P1 — fidelity and breadth
- [ ] Planner: trigger perks on, wounds / amputations, pact + curse, Magnum mercenary projects, target armour
- [ ] Mechanics appendix (A-appendix-explainers) with the known game quirks from the notes
- [ ] Sections: crafting, barter and prices, missions and factions, stations, Magnum, events
- [ ] Association edges (synergy-graph skill, A-synergy-graph)

## P2
- [ ] Languages (11 shipped); room / station maps; build compare

How to work a step: rebuild data with `python ../_quasi_extract/tools/build_app_data.py` then
`python tools/build_data.py --strict`; screenshots `python ../tools/app/shot.py . out.png --width 390`; commit (the hook
stamps the cache) and push: Pages redeploys by itself.
