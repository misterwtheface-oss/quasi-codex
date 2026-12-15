# Quasimorph Codex — Build plan

Chunks per release from `PRD.md` § 6. Each chunk lists the requirement IDs it delivers; a session names its chunk and
IDs at the start and checks each "done when" at the end. Status: `todo` / `in progress` / `built` / `verified`.

## Status
- 2026-12-09: intent docs agreed (D-001..D-005), then reshaped into the workspace pattern (CLAUDE.md, requirement
  IDs, DECISIONS.md, PRODUCT.md, DESIGN.md). No app code yet.
- 2026-12-09: requirement list and D-001..D-005 approved (D-006); worked builds chosen by Claude (D-007); bug hunting
  out of scope (D-008).
- 2026-12-09 build session: R1-1..R1-5 built and checked (docs/VERIFICATION.md); R1-7 live at https://misterwtheface-oss.github.io/quasi-codex/.
- 2026-12-12: R1-8 compare views built (D-012); merc card bars + folded tables (D-013); bars and compare tables for every stat section (IDX-18, D-014).
- 2026-12-14: R1-9 merc dossiers built (IDX-19, D-015).
- 2026-12-14: R1-10 factions section built (IDX-20, D-016).
- Next: **R1-6** game checks with the user (three builds and expected values in docs/VERIFICATION.md § R1-6).

## Release 1: live baseline
| Chunk | Delivers | Work | Done when | Status |
|---|---|---|---|---|
| **R1-1 Survey + tables** | DAT-1, (UI-1 groundwork) | UI survey into `_quasi_extract/notes/research_ui.md`: panel / button sprites with 9-slice margins, colour constants, fonts via an AssetStudio Font export; fill `DESIGN.md`. Add fire modes, damage types, globals, difficulty presets, wound-effect labels, aug / implant compatibility to `build_app_data.py`. Decode DQ-5. | Tables written with 0 failures and code citations; `DESIGN.md` has no "to fill" left; DQ-3 and DQ-5 answered | verified |
| **R1-2 App data build** | DAT-2, DAT-3, DAT-4 | `tools/build_data.py --strict`: kit `Shipper` art, provenance, `data.js`, precache list, stamp | `--strict` green; planted errors fail it; boss / test rows absent | verified |
| **R1-3 Skeleton** | UI-1, UI-2, UI-3, OPS-2, OPS-3, OPS-5 | `index.html`, `styles.css` (surveyed frames, font), `app.js` router + overlays + Back, `sw.js`, about view, pre-commit stamp hook | 390 px shot clean; `flow.py` Back check passes; offline reload works | built |
| **R1-4 Indexes** | IDX-1..8, UI-4 | List + detail card per section, section `<select>`, global search, deep links | IDX shared rule checked per section (counts recorded) | built |
| **R1-5 Planner** | PLN-1..6 | `calc.js` (SPEC § 4, every formula cites its note) + planner views, saved builds, share link | Worked attack matches by hand; share link round-trips | built |
| **R1-6 Game checks** | PLN-4 verified | Three worked builds per D-007: Claude writes setup steps and expected values, the user reads the in-game screens; phone screenshots | All three match, recorded in `docs/VERIFICATION.md` | todo |
| **R1-8 Compare views** | IDX-16, IDX-17 (D-012) | Stat-group tags with code read sites in `build_app_data.py`; class `ni` in `build_data.py`; merc table, class grid, card niche strip, shared `bar()` helper | 390 px shots clean, overflow check clean, merc card opens and Back closes it | built |
| **R1-9 Merc dossiers** | IDX-19 (D-015) | Authored `merc_dossiers.json` in the extract with id checks; `dossiers` in `data.js`; card button, dossier layer, pairing button, deep link | 390 px screenshots of card, layer, deep link; pairing opens the planner with merc + class | built |
| **R1-10 Factions** | IDX-20 (D-016) | `factions.json` + authored `faction_dossiers.json` in the extract with checks; `factions`, `fdossiers` in `data.js`; Factions section, card, dossier layer, deep link | 390 px screenshots of list, card, dossier; overflow check clean; Back from dossier returns to the card | built |
| **R1-7 Repo + deploy** | OPS-1, OPS-4 | Create the public repo, Pages deploy on push | A push is live; tracked files are runtime only | verified |

## Release 2: fidelity and breadth (outline; detailed when release 1 is verified)
| Chunk | Delivers | Blocked by |
|---|---|---|
| R2-1 Planner extras | PLN-7..11 | R1-6, DQ-4 |
| R2-2 Mechanics appendix | MEC-1, MEC-2 | R1-5 |
| R2-3 Breadth sections | IDX-9..14 | R1-4 |
| R2-4 Association edges | MEC-3 | R1-4 |
| R2-5 Public release | OPS-6 | user call (D-005) |

## Later
PLN-12, IDX-15, UI-5.

## Verification notes
One line per chunk once checked; the full record goes in `docs/VERIFICATION.md` (started with R1-1), how it was built
in `docs/AS_BUILT.md`.

## Coverage check
Every P1 ID maps to exactly one chunk: DAT-1 R1-1; DAT-2..4 R1-2; UI-1..3, OPS-2, OPS-3, OPS-5 R1-3; IDX-1..8, UI-4
R1-4; PLN-1..6 R1-5 (PLN-4 verified in R1-6); OPS-1, OPS-4 R1-7.

## How to work a step
Rebuild data with `python ../_quasi_extract/tools/build_app_data.py` then `python tools/build_data.py --strict`;
screenshots `python ../tools/app/shot.py . out.png --width 390`; commit (the hook stamps the cache) and push: Pages
redeploys by itself.
