# Quasimorph Codex — Product Requirements Document

What the app is and why. How: `SPEC.md`. Build order: `PLAN.md`. Reasons behind choices: `DECISIONS.md`. Design
intent: `PRODUCT.md`, `DESIGN.md`. Working rules: `CLAUDE.md`.

## Status
- 2026-12-09: scope agreed with the user (planner = final stats + weapon vs enemy; first release = planner home +
  build-relevant indexes; name Quasimorph Codex): D-001..D-003. No app code yet.
- 2026-12-09: docs reshaped into the workspace intent-doc pattern (`../tools/app/INTENT_DOCS.md`): principles,
  non-goals, requirement IDs with acceptance criteria, `DECISIONS.md`, `PRODUCT.md`, `DESIGN.md` (frame only until the
  UI survey).
- 2026-12-09: requirement list v0.1 (§ 5) and D-001..D-005 **approved** by the user (D-006). Worked in-game builds
  chosen by Claude (D-007); hunting game bugs is out of scope, MEC-2 narrowed (D-008).
- 2026-12-09: release-1 app built (PLAN R1-1..R1-5): planner, 17 indexes, search, game look, offline; checks in
  `docs/VERIFICATION.md`. DQ-3 and DQ-5 answered (D-011); D-009, D-010 added.
- 2026-12-12: compare views built at the user's request (D-012): all-mercs table (IDX-16), class niche strip and grid (IDX-17). Then (D-013) merc card stat bars, compare tables folded by default. Then (D-014) the same for weapons, ammo, armour, medicine, consumables, grenades, enemies (IDX-18).
- 2026-12-14: merc dossiers built at the user's request (IDX-19, D-015).
- 2026-12-14: Factions section with a card and a dossier per faction built at the user's request (IDX-20, D-016).
- Next: R1-6 in-game checks with the user (PLN-4 verified).

## 1. Purpose
A public, phone-first web codex for **Quasimorph** (Magnum Scriptum, Steam app 2059170) built entirely from the
`_quasi_extract` datamine: a **mercenary loadout planner** that computes a merc's final stats and each weapon's odds
and damage against a chosen enemy with the game's own formulas, **reference indexes** for every build-relevant entity,
and later a **mechanics appendix** that states the hidden rules.

## 2. Users
| User | Typical moment | Questions the app answers |
|---|---|---|
| Player between raids | Planning the next loadout on a phone | What does this merc end up with after this class, rank and these augs? Which implant fits this cyborg arm? How much does this armour really cut fire damage? What does this perk do at legend grade? |
| Player planning a fight | Choosing weapon and ammo for a target | My hit chance and damage per shot with this rifle and ammo against a Warden? Is armour-piercing ammo worth it here? What does backpack weight cost me in dodge? |
| Theorycrafter | Longer desk session | The exact formulas, where the in-game text is wrong, which perks leak bonuses to every weapon. |

## 3. Principles
- **P1 Code is the truth.** Every number comes from decoded game code or data, cited (A-tags-from-code,
  D-ground-truth); tooltip text is a lead, never evidence.
- **P2 One place for game logic.** Joins and game rules are decided in the extract tool
  (`_quasi_extract/tools/build_app_data.py`); the app ships and computes, it does not reinterpret.
- **P3 Nothing from the extract ships.** No decompiled code, raw tables or unreferenced art in the public repo
  (G-extract-not-in-app); runtime files only.
- **P4 The game's own look.** Panels, 9-slice frames, fonts and colours from the game at whole-pixel scale (A-game-ui).
- **P5 Phone first** (A-mobile-first); desktop widens the same layout.
- **P6 Build first.** The planner is the home screen; indexes serve it and link back into it.
- **P7 One action at a time.** The planner reproduces the game's numbers for one attack or one stat sheet; it never
  simulates a fight.
- **P8 Code over text, said out loud.** Where the game's tooltip disagrees with its code, the app shows the code's
  number and marks the mismatch.

## 4. Scope
### In scope
Planner (merc, class, rank, perks, body, gear → final stats, weapon vs enemy), indexes of build-relevant entities,
mechanics appendix, later breadth sections; all static, offline after first load.

### Non-goals (stay out unless a decision moves one in)
- **N1** Save editing or any change to the user's game.
- **N2** Mod distribution.
- **N3** Accounts, servers or sync; everything is static.
- **N4** Whole-fight simulation (AI turns, movement, multi-turn outcomes).
- **N5** Ads or any commercial use; fan-made, not affiliated with Magnum Scriptum.

## 5. Requirements
Priority: **P1** = first release, **P2** = second release, **P3** = later. Status: `proposed` / `approved` /
`built` / `verified`. IDs are permanent: never renumber or reuse; retire as `dropped` with a decision.
List v0.1 approved by the user 2026-12-09 (D-006): every row is `approved` unless marked otherwise. Note sections cited as "mercenary 2.3" are
`_quasi_extract/notes/research_mercenary.md` § 2.3 (likewise combat, pacts, economy).

### DAT — Data build
| ID | Pri | Requirement | Acceptance criteria |
|---|---|---|---|
| DAT-1 | P1 | Extract-side app tables also cover fire modes, damage types (resist mapping), global constants, difficulty presets, wound-effect labels and aug / implant compatibility per row. | `build_app_data.py` writes each table with 0 failures; every rule it applies cites its code site in the tool's docstring. |
| DAT-2 | P1 | App build `tools/build_data.py --strict` writes `data/data.js`, art and the precache list. | `--strict` exits 0 on the real data; a planted dangling id or missing icon makes it exit non-zero; `data.js` ≤ 3.5 MB raw. |
| DAT-3 | P1 | Every shipped art file has provenance; no silent fallbacks (A-provenance-guards). | Each file under `assets/` is listed in `data/provenance.json` with its source path; missing icons are listed by id, and only the 61 known `implicted_*` ammo rows may lack one. |
| DAT-4 | P1 | Boss-only profile and test rows stay out (D-004). | `john_hawkwood_boss` and test ids absent from `data.js`; the merc list has 17 entries. |

### PLN — Planner
| ID | Pri | Requirement | Acceptance criteria |
|---|---|---|---|
| PLN-1 | P1 | Pick merc (17), class (14), rank 0–5, talent, a grade (basic → legend) for each of the 6 class perks, and difficulty. | Every option reachable from `<select>`s; changing one updates the stats in place with no scroll jump. |
| PLN-2 | P1 | Body: an augmentation per body slot and its implants, with sockets and nature rules as the game enforces them (mercenary 4). | An implant without its slot type, an allowed nature or a free socket cannot be placed; an aug fills every slot of its type. |
| PLN-3 | P1 | Gear: primary, secondary and (if unlocked) third weapon with ammo and fire mode; helmet, armour, leggings, boots, backpack, vest; carried weight. | Ammo list holds only ammo the weapon takes; total weight equals the game's inventory weight for a worked build. |
| PLN-4 | P1 | Final stats: max HP, AP per movement mode, dodge (with weight penalty), ranged and melee accuracy, damage multipliers, crit chance and damage, every resist and the damage it really blocks, vision, pain, satiety per action, wound chances, vest size. | Three worked builds match the in-game class / augmentation screens (HP, accuracy, dodge, damage %, crit, resists), recorded in `docs/VERIFICATION.md` (DQ-1). |
| PLN-5 | P1 | Weapon vs enemy: target unit + body type and distance; per weapon and fire mode: hit chance (cap, floor, over-cap crit), crit chance, damage range per projectile, falloff, target resist and armour penetration, expected damage per trigger pull. | A worked case equals a hand calculation from SPEC § 4 with the note constants; hit chance always within 5–95 % except the laser-sight rule. |
| PLN-6 | P1 | Saved builds and a share link. | A share link opened in a fresh browser shows the same build and numbers; saved builds survive a reload. |
| PLN-7 | P2 | Trigger perks can be switched on for their active phase. | Switching one on changes exactly the stats its code site touches. |
| PLN-8 | P2 | Wounds and amputations on a slot, suppressing that slot's aug bonuses. | An amputated slot drops its aug's stat lines from the sheet. |
| PLN-9 | P2 | An owned pact and the bramfatura curse that comes with it. | Stat changes match the pact's note entry (pacts note). |
| PLN-10 | P2 | Magnum mercenary projects that raise profile stats. | Each project's raise appears on the sheet with its source named. |
| PLN-11 | P2 | Target armour picked from the enemy's equipment pool. | Only pieces in that unit's pool are offered; resists update the vs-enemy card. |
| PLN-12 | P3 | Compare two builds side by side. | Both sheets on one screen, differences marked. |

### IDX — Indexes
Shared acceptance for IDX-1..7: the list count equals the row count in `data/app/` for that section (after DAT-4);
each detail card shows the icon and the real numbers; a deep link `#/<section>/<id>` opens the card and Back closes it.

| ID | Pri | Requirement | Acceptance criteria |
|---|---|---|---|
| IDX-1 | P1 | Items: weapons, ammo, armour, medicine, consumables, augmentations, implants, grenades, devices. | Shared; weapon cards show each fire mode's numbers. |
| IDX-2 | P1 | Perks, every grade, with trigger timing. | Shared; a perk card steps through its grades. |
| IDX-3 | P1 | Classes. | Shared; each lists its 6 perks, linked. |
| IDX-4 | P1 | Mercenaries. | Shared; card opens the planner with that merc (P6). |
| IDX-5 | P1 | Pacts and curses. | Shared; all 142 pact descriptions resolve with no raw `%token%`. |
| IDX-6 | P1 | Enemies: units and body types. | Shared; card offers "Use as target" into PLN-5. |
| IDX-7 | P1 | Body slots and wound effects. | Shared; every wound-effect key shows a label, none raw. |
| IDX-8 | P1 | One search across all indexes. | Typing an entity's name lists it first; picking it opens its card. |
| IDX-9 | P2 | Crafting recipes. | Shared rule applied to recipes. |
| IDX-10 | P2 | Barter and prices. | Shared rule; prices match the economy note formulas. |
| IDX-11 | P2 | Missions and factions. | Shared rule. |
| IDX-12 | P2 | Stations. | Shared rule. |
| IDX-13 | P2 | Magnum departments and projects. | Shared rule. |
| IDX-14 | P2 | Random events. | Shared rule. |
| IDX-16 | P1 | Compare mercs: stat bars on each merc card, all-mercs table on demand (D-012, D-013). | Merc card: every stat that differs between mercs has a bar = share of the largest of the 17; Mercenaries section keeps its list with a folded "Compare mercenaries" table above it (closed by default): Combat / Survival sets, tap a column to sort (again to reverse), bar per column, stats equal for every merc left out, tap a merc opens its card; no sideways scroll at 390 px. | built |
| IDX-17 | P1 | Class niche: weapon types and stat groups of each class's perks (D-012). | Class card shows the weapon types its perks are tied to and its perks counted per stat group (bar = share of the largest count among the 14); Classes section has a classes x weapon type / perk focus grid; every group tag cites its code read site in `perk_param_groups.json`, and `build_app_data.py` fails on an untagged or unread class perk parameter. | built |
| IDX-18 | P1 | Stat bars and compare tables for weapons, ammo, armour, medicine, consumables, grenades, enemies (D-014). | Each card shows a bar on every compared stat that differs among its peers, with the peer group named; each of these sections has a folded "Compare …" table (closed by default) with stat sets, a peer filter, sort by column and bars against the rows shown; no sideways scroll at 390 px; one shared implementation for all sections and mercs. | built |
| IDX-19 | P1 | Merc dossiers: each merc's role, how its stats and talent support it, best and worst classes, loadout (D-015). | Every merc card has a "Read dossier" button opening a layer (Back returns to the card; deep link `#/mercs/<id>/dossier`); best classes each have "Use in planner" (sets merc + class); the layer says the picks are analysis, not play-tested; the extract build fails on a merc without a dossier or an unknown class id. | built |
| IDX-20 | P1 | Factions: a card per enabled faction (alliance, starting reputation, mission rate, who it never fights, rewards by tech level, corporate chip unlocks, starting stations, lore) and a dossier (role, as a patron, as a target, story) (D-016). | Factions section lists all 15 enabled factions; each card shows the numbers above from the game tables, reward items link to their item cards (items the codex does not index show as plain names), the reward-tier-by-reputation table sits folded; a "Read dossier" button opens a layer (Back returns to the card; deep link `#/factions/<id>/dossier`) that says the picks are analysis, not play-tested; the extract build fails on a faction without a dossier, an unknown reward item or a missing icon. | built |
| IDX-15 | P3 | Room and station maps from the decoded RoomBinaries. | A station's map draws from its decoded rooms with no missing tile. |

### MEC — Mechanics appendix
| ID | Pri | Requirement | Acceptance criteria |
|---|---|---|---|
| MEC-1 | P2 | Appendix: hit roll and over-cap crit, resist curve table, damage pipeline, perk exp and ranks, satiety and weight, wound roll (A-appendix-explainers). | Tables first, prose behind its own toggle; each table cites its note section. |
| MEC-2 | P2 | Rules that change a build's numbers but the game does not show: class-limited perks that leak to every weapon, tooltip numbers that differ from the code (D-008). | Each cites its code site; no in-game confirmation needed; no general game-bug list. |
| MEC-3 | P2 | Association edges (perk / implant / ammo → stat → weapon class) via the synergy-graph skill (A-synergy-graph). | `sg_validate.py` passes; every edge cites code. |

### UI — Experience
| ID | Pri | Requirement | Acceptance criteria |
|---|---|---|---|
| UI-1 | P1 | The game's own UI: panels, 9-slice margins, fonts, colours from the survey (A-game-ui, `DESIGN.md`). | Every frame and button uses a surveyed sprite; a phone screenshot sits beside a game screenshot in `docs/VERIFICATION.md`. |
| UI-2 | P1 | Phone first at 390 px; desktop widens the same layout. | `shot.py --width 390` shows no sideways scroll on any view; tap targets ≥ 44 px. |
| UI-3 | P1 | Overlays with layer-aware Back; scroll kept (A-no-scroll-reset). | `flow.py`: Back closes one layer at a time; the list keeps its scroll position after a pick. |
| UI-4 | P1 | Workspace app conventions: lean `<select>` choices, verb labels, magnitude bars per field, tabular numbers, minimal chrome, FEATURES flags for unfinished views. | A review pass against each rule finds no breach (recorded per chunk). |
| UI-5 | P3 | Other languages (the game ships 11). | Switching language changes every game string; app strings fall back to English. |

### OPS — Delivery
| ID | Pri | Requirement | Acceptance criteria |
|---|---|---|---|
| OPS-1 | P1 | Public repo `misterwtheface-oss/quasi-codex`, GitHub Pages deploy on every push (A-autodeploy). | A push is live with no manual step. |
| OPS-2 | P1 | Offline after first load: service worker (SPEC § 7). | With the network off, a reload shows the planner and indexes with data and art. |
| OPS-3 | P1 | Cache busting by the pre-commit hook (A-cache-bust). | Every script, style and image path in the shipped app carries a content-hash `?v=`. |
| OPS-4 | P1 | Runtime files only in the repo (P3). | The tracked file list holds no `.cs`, raw table, extract note or unreferenced art. |
| OPS-5 | P1 | Fan-made notice. | The about view says fan-made, not affiliated with Magnum Scriptum. |
| OPS-6 | P2 | Analytics beacon and installable manifest at public release (D-005, A-analytics). | Only after the user calls the public release; beacon uses the shared github.io token. |

## 6. Release plan (chunks in PLAN.md)
- **Release 1 — live baseline (P1):** data build, planner, P1 indexes, game look, offline, deployed.
- **Release 2 — fidelity and breadth (P2):** planner extras, mechanics appendix, breadth sections, association
  edges, public-release analytics.
- **Later (P3):** compare builds, maps, languages.

## 7. Success measures
- Every build-relevant entity in the game data is in an index with its real numbers and icon (IDX shared rule).
- Three worked planner builds reproduce the game's own screens (PLN-4), and one worked attack matches by hand (PLN-5).
- Phone use is comfortable: no sideways scroll, no scroll jumps, Back closes one layer (UI-2, UI-3).
