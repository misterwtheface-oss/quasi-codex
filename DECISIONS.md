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

## Discovery items
Open questions only the game (or the user) can answer. Answered ones keep their row with the answer.

| ID | Question | Why it matters | Blocks | Answer |
|---|---|---|---|---|
| DQ-1 | Which three builds are the worked in-game checks, and who reads the numbers off the in-game class / augmentation screens? | PLN-4's acceptance needs real screen values; the user has the game. | PLN-4 verified | — |
| DQ-2 | Do the likely game bugs show in game (`added_projectile` ammo never charged, Stonewalk 3 walls vs tooltip 6, Root Network heal never applied, Blood Rain / Barrier hitting allies, `income_critchance` melee only)? List: `_quasi_extract/CONTEXT_MAP.md` § Likely game bugs. | MEC-2 marks each quirk confirmed or code-only; P8 says the app shows the code's number either way. | MEC-2 verified | — |
| DQ-3 | Is the game's UI font sans-serif? If it is a serif or pixel face, A-game-ui and A-sans-serif conflict. | Decides the type in `DESIGN.md`; a conflict needs a user ruling and a decision entry. | UI-1 (R1-1 survey) | — |
| DQ-4 | The 6 pact points and 2 effect-key points still marked [U] in the extract notes. | They feed PLN-9 and MEC-1 numbers. | PLN-9, MEC-1 | — |
| DQ-5 | Which distance does `DamageSystem.FalloffDamage` receive (tiles; straight-line or grid steps)? The combat note § 3.3 does not say; decode the caller in R1-1. | PLN-5 shows damage at a chosen distance; the control must use the game's measure. | PLN-5 | — |
