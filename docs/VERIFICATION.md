# Verification record

One section per chunk, newest last. Acceptance criteria from `PRD.md` § 5.

## R1-1 Survey + tables (2026-12-09)
- DAT-1: `build_app_data.py` writes firemodes 89, damagetypes 13, traits 55, mechanics (globals, 3 difficulty
  presets, progression, enum labels), tooltipicons 499, aug `slots` / implant compatibility on every aug / implant row,
  woundslot bonus / penalty lines; **0 failures**; each rule cites its code site in the tool. Wound effects without a
  label: 0. Trait descriptions filled through the same token port as perks (0 unresolved).
- DESIGN.md filled from `_quasi_extract/notes/research_ui.md`; no "to fill" left.
- DQ-3: the game's face is Noto Sans (sans-serif), no conflict. DQ-5: falloff distance = grid steps of the bullet
  (Chebyshev); see DECISIONS.

## R1-2 App data build (2026-12-09)
- DAT-2: `python tools/build_data.py --strict` exits 0; data.js 1,577,244 bytes (budget 3,500,000). Planted errors:
  a class perk id renamed -> exit 1 ("perk no_such_perk_basic missing"); an armour icon pointed at a missing file ->
  exit 1 ("missing source image"). Both restored.
- DAT-3: 2,051 files under `assets/`, 2,051 entries in `data/provenance.json`, none unlisted or missing. Items with no
  icon: 62 = the 61 `implicted_*` built-in ammo rows (not listed in any index) + `ron_shock_wrist` (no icon key in
  the game, extract CONTEXT_MAP § App data).
- DAT-4: `john_hawkwood_boss` absent; 17 mercs. `placeholder_ammo` (runtime stand-in) left out. `testsubject` is
  kept: it spawns in real unit tables (units_Civilian, units_ColonyFarm, ...), so it is not a test row; it has no
  name key in the game and shows its id (D-009).

## R1-3 .. R1-5 Skeleton, indexes, planner (2026-12-09)
- UI-2: `overflow_check.py --width 390` clean on planner, weapons list, weapon / perk / enemy / aug / implant cards,
  pacts, wound effects, about. Tap targets: buttons, selects and slots have min-height 44 px.
- UI-3: `flow.py`: weapons list scrolled to 1500 -> card -> linked card -> Back -> first card -> Back -> list at
  scroll 1500. Planner: Chest slot -> part picker -> Back -> Chest -> Back -> planner. Picking an aug / implant
  keeps the planner at its scroll (900 before and after).
- OPS-2/3: sw.js network-first shell + precache list of 2,051 URLs; every script / style in index.html and every
  asset path in data.js carries `?v=<hash>` (stamp_cache + data build). `pwa_check.mjs --no-install`: precache 2,051 URLs in 11 s; offline reload, `#/`, `#/weapons` (304 of 304 images), `#/enemies/warden` all render.
- OPS-5: about view says fan-made, not affiliated with Magnum Scriptum.
- IDX shared rule, counts (list = rows in `data/app` after DAT-4): weapons 304 (228 ranged + 97 melee + 3 throwing,
  minus the 24 arm augmentations that carry a melee record and list under augmentations), ammo 35 (97 rows minus 61
  built-in and `placeholder_ammo`), armour 405, augmentations 52, implants 99, medicine 25, consumables 75, grenades
  19, devices 23, perks 373, classes 14, mercs 17, pacts 142, curses 45, enemies 265, body parts 236, wound effects
  122. Pact descriptions:
  0 unresolved tokens (build guard).
- PLN-2: the implant picker lists only implants whose slot type and nature fit the part; a full part swaps out its
  first implant (code rule). Installing `cyborg_chest` + Cyber Heart: max HP 130 -> 125 -> 145.
- PLN-6: a share link (`#/plan/<code>`) opened in a fresh browser (storage cleared) shows the same 496-character
  stat + attack text as the same build loaded from storage.
- PLN-5 worked attack by hand (SPEC § 4, combat 3.2-4.2): Francis Reid-Daly, Starlock MD-6, 12ga Buckshot (5
  pellets, range 4 - 1 = 3, falloff 0.33), single shot, Marine (`warden`, body man, Easy: lacer resist 8 x 0.8 =
  6.4), distance 5 (2 tiles past range). Roll 30: step 9.9 x 2 = 19.8 -> 20, 30 - 20 = 10; x (1 / 5) = 2;
  2 x 1.75^(-0.035 x 6.4) = 1.76 -> 2. Roll 46: 46 - round(15.18 x 2) = 16; x 0.2 = 3.2 -> 3; x 0.882 = 2.65 -> 3.
  Crit (x1.7): 30 -> 51 -> 51 - 34 = 17 -> 3 -> 3; 46 -> 78 -> 78 - 51 = 27 -> 5 -> 4. App: per hit 2-3, crit 3-4.
  **Match.** Hit chance shown 95 % (cap; accuracy above it feeds crit at half rate).

## R1-6 Game checks (to do with the user, D-007)
Set up each build in the game (Easy difficulty, called "Normal" in the game menu) and read the class screen and
augmentation screen. Expected values from the planner:

| Build | Setup | Expected |
|---|---|---|
| (a) | Francis Reid-Daly, Scouts of Hades, rank 0, all perks basic, no augs, nothing worn | HP 130, ranged acc 45 %, melee acc 40 %, dodge 30 %, weapons dmg +0 %, hands 9-21, all resists 0 |
| (b) | (a) at rank 1, CQC-specialist and Gear Maintenance at advanced, wearing T-Shirt, Dark Cargo, Sneakers | HP 145, dodge 27.4 % (weight 1.3 kg), blunt 10.8, cold 12, other resists 0 |
| (c) | (a) with Controller (cyborg chest) and a Cyber Heart implant in it | HP 145, fire 12, poison 12, radiation 12, pierce and lacer 0 |
Record the screen values here; a mismatch goes to DECISIONS as a finding before any code change.

## R1-7 Repo + deploy (2026-12-09)
- OPS-1: public repo misterwtheface-oss/quasi-codex, Pages from `main` /; first push built and served 200 at
  https://misterwtheface-oss.github.io/quasi-codex/ with the stamped `app.js?v=` and data.js (1,577,244 bytes).
- OPS-4: tracked files are the app runtime, intent docs and `tools/build_data.py`; no `.cs`, raw table, extract note
  or unreferenced art (every file under `assets/` is in `data/provenance.json`).
