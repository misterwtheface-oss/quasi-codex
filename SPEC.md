# Quasimorph Codex — SPEC

How the app is built. What and why: `PRD.md` (requirement IDs below refer to its § 5). Work order: `PLAN.md`. Reasons:
`DECISIONS.md`. Look: `DESIGN.md`. Game rules: `../_quasi_extract/notes/research_*.md` (every formula below cites its
note section; the note cites the code). How each chunk was really built: `docs/AS_BUILT.md` (from R1-1).

## 1. Architecture
Static vanilla SPA (no framework, no bundler, no npm deps): `index.html`, `styles.css`, `app.js` (router, views,
overlays), `calc.js` (planner math only, no DOM), `data/data.js` (`window.QM = {...}`, the only data file), `sw.js`,
`assets/`. Hash routes `#/<view>[/<id>]`; planner state in `#/plan/<encoded build>` for shareable links.
Phone first; desktop widens the same layout.

## 2. Data pipeline
1. **Extract side** — `_quasi_extract/tools/build_app_data.py` writes `_quasi_extract/data/app/*.json` (built
   2026-12-09: items 1,374, perks 373, pacts 142, curses 45, classes 14, mercs 18, units 265, body types 76, wound
   slots 236, wound effects 122, perk parameter views). Game-logic decisions live here, never in the app. To add in
   R1-1 (DAT-1): firemodes, damage types (resist mapping), global constants (`config_globals`), difficulty presets, the
   tooltip label map for wound-effect keys, the augmentation / implant compatibility fields resolved per row.
2. **App side** — `quasi-codex/tools/build_data.py [--strict]` reads `../_quasi_extract/data/app/*.json`, ships art
   through the kit `tools/app/assets.py` `Shipper` (lossless WebP, provenance in `data/provenance.json`), writes
   `data/data.js`, `precache-list.json`, then runs `../tools/app/stamp_cache.py .`. Guards: dangling ids, missing art,
   duplicate ids, data over budget (3.5 MB raw) → errors; `--strict` exits non-zero. Known true nulls (61
   `implicted_*` built-in ammo rows without an icon) are listed, not errors.

## 3. Data model (`window.QM`)
| Key | Rows | Main fields |
|---|---|---|
| `items` | ~1,370 (skulls go to `pacts`) | id, name, desc, kind (from `tables`), icon, techLevel, price, weight, per-kind block: weapon{class, subClass, dmg[min,max,crit], range, falloff, firemodes[], ammoType, traits[]}, ammo{dmgType, critChance, damageMult, accuracyMult, scatterMult, rangeBonus, pellets, traits[]}, armour{resists{}, slot, durability}, aug{woundSlots[], class, nature}, implant{slotType, natures[], active, effects{}}, vest/backpack{size}, consumable/medicine effects |
| `perks` | 373 | id, chain, grade, type (Passive / Trigger / Talent / Rank / ActiveImplant), name, desc, params[{name, value}], lines (tooltip), weaponClassLimit[], timing{cost, duration, cooldown}, next |
| `classes` | 14 | id, name, perks[6] (basic ids), icon, niche `ni` {groups: {group: [perk ids]}, weapons: {weapon class: [perk ids]}} (IDX-17; groups from `perk_param_groups.json`) |
| `mercs` | 17 | id, name, portrait, health, dodge, rangeAcc, meleeAcc, meleeDmg, resists{}, painBase, painRegen, satiety, woundSlots[], talent |
| `dossiers` | 17 | {note, mercs: {merc id: {role, why, classes[{id, why}], avoid[{id, why}], watch?, loadout}}}: authored analysis (IDX-19), from `_quasi_extract/authored/merc_dossiers.json` |
| `factions` | 15 | {rules {repTiers, powerToRep, repSwingCap, min/maxRep, wipeBelow, tradeMin, visitMin, difficultyRep}, factions[{id, name, short, lore, alliance, allianceName, strife, friends[], tradeWith[], startRep, startPower, startTech, missionChance, canBeCaptured, canBeTraded, generalFallback, storySteps, stations[{id, name, world, type, uncapturable}], rewards{equipment, chips, consumables: [{tl, items[{id, name, kind?, unlockType?, unlocks?}]}]}, ic, sic}]} (IDX-20) |
| `fdossiers` | 15 | {note, factions: {faction id: {role, why, patron, target, story?}}}: authored analysis (IDX-20), from `_quasi_extract/authored/faction_dossiers.json` |
| `pacts`, `curses` | 142, 45 | id, bramfatura, tier/level, name, desc, curseValue, recharge, params[] |
| `units` | 265 | id, name, bodyTypes[], mods (health, dodge, accuracy, resist, AP), equipment pools, granted augs / implants, factions |
| `bodyTypes` | 76 | id, class, health, dodge, accuracy, resists{}, immunities[], woundSlots[] |
| `woundSlots`, `woundEffects` | 236, 122 | slot type, nature, implicit bonus / penalty effects, sockets min/default/max, weight; effect key → label, format |
| `mechanics` | constants | MinHitChance 0.05, CapAccuracy 0.95, OvercapCritModifier 0.5, resist curve 1.75 / 0.035, RunAccuracyDebuff 0.25, weight → dodge 2, difficulty presets (ExpMult, EnemyDodgeMult, PlayerDodgeBonus, backpack size), perk exp curve, rank table |

## 4. Planner math (PLN-*; all from code; cite the note section in `calc.js` comments)
- **Perk sums**: Passive, Talent, Rank always; Trigger only while active (P1 toggle); Ultimate excluded; weapon-class
  limit only where the game passes a class (mercenary 3.3). Rank perk params are absolute per rank (mercenary 3.6).
- **Max HP** = BaseHealth + Σ aug `max_health` + Σ IMaxHealth (mercenary 2.1).
- **AP** = mode base (1 / 2 / 3, or the aug `*_ap` override) + bonus AP (mercenary 2.2).
- **Dodge** = (BaseDodge + FCyberCompDodge × implants) × mult − weight / 100 × 2 (× |FWeightAffectDodge|) + perk and
  effect terms (mercenary 2.3, combat 2.2).
- **Weight** = item weight with backpack / weapon / armour multipliers; no cap (mercenary 6).
- **Ranged accuracy** = (base + fire mode + weapon bonus + perk terms) × ammo AccuracyMult × (1 + effect terms),
  run penalty, Unwieldy / Suppressed (combat 2.1). Melee and throwing per mercenary 2.4.
- **Hit chance** = clamp(acc − target dodge × EnemyDodgeMult, 0.05, 0.95); laser sight → 0.95 in effective range
  (combat 2.3).
- **Crit chance** = clamp((ammo crit + bonuses + max(0, acc − dodge − 0.95) × 0.5) × target crit mult, 0, 1)
  (combat 3.4).
- **Damage per projectile** = roll [min, max] (+ overclock), crit × (critDmg + bonus), falloff by distance, × overall
  damage mult (shotgun mult ÷ pellets), floor 1 (combat 3.2, 3.3, 3.5).
- **Against resist** = dmg × 1.75^(−0.035 × resist × max(0, 1 − armourPen)), floor 1; multi-type damage uses the
  lowest resist (combat 4.2).
- **Own resists** = (base sheet + armour pieces + flat bonuses) × (1 + percent pool) × (1 + more_resist), aug values
  scaled by FAugResist*Mult (mercenary 2.6).
- **Expected damage per trigger pull** = casts × pellets × hit chance × mean damage (crit-weighted), per fire mode.
- **Augs and implants**: an aug replaces every slot of its slot type; an implant needs its slot type present, the
  part's nature in its natures and a free socket; sockets shown as the item's min–max (mercenary 4).

## 5. Assets
Icons from `_quasi_extract/assets/images/Sprite/` via `data/descriptors.json` (each row already carries
`{path, source}`); merc portraits and class icons likewise. UI survey still to do (PLAN R1-1, result in `DESIGN.md`): the game's panel and
button sprites (9-slice margins), colour constants, and fonts (`LocalizationFontKeeper` lists them; font files need
an AssetStudio Font export). Pixel art ships unscaled or at whole-pixel scale (G-no-ai-scaler). Only art the data
references ships; every file has provenance.

## 6. UI conventions
Build-first planner home: merc header (portrait, profile, class, rank), then body (slot list → aug / implant
overlay), gear (slot list → item overlay), stats table, weapon-vs-enemy card with a target `<select>` and a distance
control. Overlays for selection (fixed size, scroll kept, Escape / Back closes one layer); indexes as list + detail
overlay; section `<select>` and global search in the top bar; `<select>` for short choices (A-lean-selection);
magnitude bars per field (A-magnitude-bars); tabular numbers, one sans-serif font-stack variable (A-sans-serif);
FEATURES flags for unfinished views (A-feature-toggle); verb labels on actions (A-verb-actions).

## 7. Offline
`sw.js` (cst-companion scheme): network-first HTML, SHELL cache per BUILD, ASSETS cache from `precache-list.json`
(data, UI, fonts, icons). Manifest and installability wait for public release (D-005, OPS-6).
