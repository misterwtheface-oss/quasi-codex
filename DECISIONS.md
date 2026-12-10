# Quasimorph Codex — Decisions and discovery

Every choice that shapes the build, with its reason. Entries are permanent: a reversed decision gets a new entry that
says which one it replaces. Requirement IDs refer to `PRD.md` § 5.

## Decisions
| ID | Date | Decision | Why | Affects |
|---|---|---|---|---|
| D-001 | 2026-12-09 | Name **Quasimorph Codex**; folder `quasi-codex`; public repo `misterwtheface-oss/quasi-codex` on GitHub Pages. Fan-made, non-commercial, not affiliated with Magnum Scriptum. | User choice; matches the other game codex apps and their auto-deploy pipeline (A-autodeploy). | OPS-1, OPS-5, N5 |
| D-002 | 2026-12-09 | The planner computes final stats **and** weapon vs enemy (hit chance, crit, damage after resist and penetration, expected damage per trigger pull), one attack at a time; no fight simulation. | User: the stat sheet alone does not answer "which weapon and ammo for this target"; whole-fight simulation would need the AI and movement and is out of proportion. | PLN-4, PLN-5, P7, N4 |
| D-003 | 2026-12-09 | First release = planner as the home screen + indexes for the build-relevant entities only (items, perks, classes, mercs, pacts and curses, enemies, body slots); crafting, barter, missions, stations, Magnum and events wait for release 2. Indexes sit behind the section drop-down (Wanderburg Codex pattern). | User: the planner is why people open the app; the other sections are reference breadth that does not block it. | P6, PLN-1..6, IDX-1..8, IDX-9..14 |
| D-004 | 2026-12-09 | The boss-only profile `john_hawkwood_boss` and test rows are left out of the shipped data. | Not playable; would show as a 18th merc with stats no player can have. | DAT-4, IDX-4 |
| D-005 | 2026-12-09 | Analytics beacon and installability (manifest) stay off until the user calls it a public release. | Workspace rule A-analytics. | OPS-6 |
| D-006 | 2026-12-09 | Requirement list v0.1 (PRD § 5) and D-001..D-005 approved by the user. | User approval; building can start at R1-1. | all PRD § 5 |
| D-007 | 2026-12-09 | Claude chooses the three worked in-game builds (answers DQ-1), picked to be easy to set up in game: (a) a starting merc with its default class at rank 0, no augmentations; (b) the same merc with a rank up, perk grades and armour on; (c) a cyborg augmentation with an implant. In R1-6 Claude gives step-by-step setup and the screen values to read; the user reads them off the game. | User does not know the game well enough to pick builds; easy-to-reach builds keep the check cheap while covering class, perk, armour and aug math. | PLN-4, R1-6 |
| D-008 | 2026-12-09 | Finding or confirming game bugs is not a goal (answers DQ-2). MEC-2 narrows to rules that change a build's numbers (perk leaks, tooltip numbers that differ from code), cited from code only; the likely-bug list stays in the extract notes. | User: bugs are not the purpose of this work. | MEC-2, R2-2 |
| D-009 | 2026-12-09 | Unit `testsubject` stays in the shipped data and shows its id as its name. | It spawns from real unit tables (units_Civilian, units_ColonyFarm, quarantine raid), so it is not a test row under D-004; the game has no name key for it, and a made-up name would break P1. | DAT-4, IDX-6 |
| D-010 | 2026-12-09 | The planner's merc header shows the class emblem, not a merc portrait. | The game has no 2D merc portrait: it draws the merc as an actor (ActorId, skin, hair) (research_ui.md § 5). | UI-1, SPEC § 6 |
| D-011 | 2026-12-09 | The vs-enemy distance control is in tiles counted the way the bullet counts them: grid steps along the line, i.e. the larger of the two axis distances (answers DQ-5). | `DamageHitInfo` receives `Ballistic.PassedDistance`, +1 per ray step (BallisticSystem.cs:395); `VisionRayMath` steps the major axis, TotalSteps = max(abs dx, abs dy) (VisionRayMath.cs:33-50). The health-bar damage preview instead uses rounded straight-line distance (CreatureHealthBarHint.cs:225), so it can disagree on diagonals (P8). | PLN-5 |

## Discovery items
Open questions only the game (or the user) can answer. Answered ones keep their row with the answer.

| ID | Question | Why it matters | Blocks | Answer |
|---|---|---|---|---|
| DQ-1 | Which three builds are the worked in-game checks, and who reads the numbers off the in-game class / augmentation screens? | PLN-4's acceptance needs real screen values; the user has the game. | PLN-4 verified | Claude picks (D-007); the user reads the screens in R1-6. |
| DQ-2 | Do the likely game bugs show in game (`added_projectile` ammo never charged, Stonewalk 3 walls vs tooltip 6, Root Network heal never applied, Blood Rain / Barrier hitting allies, `income_critchance` melee only)? List: `_quasi_extract/CONTEXT_MAP.md` § Likely game bugs. | MEC-2 marks each quirk confirmed or code-only; P8 says the app shows the code's number either way. | MEC-2 verified | Not pursued (D-008). |
| DQ-3 | Is the game's UI font sans-serif? If it is a serif or pixel face, A-game-ui and A-sans-serif conflict. | Decides the type in `DESIGN.md`; a conflict needs a user ruling and a decision entry. | UI-1 (R1-1 survey) | Answered 2026-12-09 (R1-1): the game's face is Noto Sans (LocalizationFontKeeper presets), a sans-serif; no conflict. |
| DQ-4 | The 6 pact points and 2 effect-key points still marked [U] in the extract notes. | They feed PLN-9 and MEC-1 numbers. | PLN-9, MEC-1 | — |
| DQ-5 | Which distance does `DamageSystem.FalloffDamage` receive (tiles; straight-line or grid steps)? The combat note § 3.3 does not say; decode the caller in R1-1. | PLN-5 shows damage at a chosen distance; the control must use the game's measure. | PLN-5 | Answered 2026-12-09: grid steps along the bullet's line (D-011). |
