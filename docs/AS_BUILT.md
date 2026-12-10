# As built

How release 1 was really built; what and why live in PRD / SPEC / DECISIONS.

## Pipeline
1. `python ../_quasi_extract/tools/build_app_data.py` — extract side; R1-1 added firemodes, damagetypes, traits
   (descriptions token-filled), mechanics (globals, difficulty presets with in-game names, progression, enum labels
   incl. `woundslot.nature.long`), tooltipicons (tag -> sprite from the `TooltipIcons` sheet), aug `slots` and
   implant compatibility per row, woundslot bonus / penalty lines.
2. `python tools/build_data.py --strict` — app side; ~50 s cold (WebP encode of 2,051 files), seconds warm. Ships
   icons to `assets/icons/`, tooltip icons to `assets/ti/<tag>.webp`, UI sprites to `assets/ui/`, Noto Sans subsets
   (kit `Shipper.font`, promoted from cst-companion's inline copy) to `assets/fonts/`; writes `data/data.js`,
   `data/provenance.json`, `precache-list.json`; runs `stamp_cache.py`.
3. Commit: `.githooks/pre-commit` re-stamps `?v=` (`git config core.hooksPath .githooks` once per clone).

## Files
- `calc.js` — `QMCalc.sheet(build)` (PLN-4), `attack(sheet, slot, target, dist, build)` (PLN-5), `target()`,
  `bodySlots()` / `canImplant()` (PLN-2). Each formula comments its code site and note section.
- `app.js` — router (`#/`, `#/<section>`, `#/<section>/<id>`, `#/plan/<code>`), one overlay stack on
  `history.pushState` (Back closes one layer), planner, lists, cards, global search, saved builds (localStorage
  `qmc.build`, `qmc.saves`).
- `styles.css` — DESIGN.md tokens; frames are `border-image` on the game sprites at 2x, pixelated.

## Known limits (release 1)
- Trigger perks are off (PLN-7, release 2); full satiety and HP assumed (fullness_dodge, hunger and missing-health
  terms at their full-state values).
- Target armour from the unit's equipment pool is not applied (PLN-11); target dodge ignores the carried weight of
  the unit's random gear.
- Magnum projects, pacts and wounds are not in the sheet (PLN-8..10).
- Throwing-only items (3) are listed but not offered as planner weapons (their attack path, combat 7.2, differs).
