# Quasimorph Codex — Project notes

A public, phone-first codex for **Quasimorph** built from the local `_quasi_extract` datamine: a mercenary loadout
planner (final stats and weapon vs enemy by the game's own formulas) as the home screen, plus indexes of every
build-relevant entity. Static site on GitHub Pages, repo `misterwtheface-oss/quasi-codex` (D-001), live at https://misterwtheface-oss.github.io/quasi-codex/ (Pages deploys main on push).

## Read order
1. `PRD.md` § Status, then the requirement section the session works on (never the whole file).
2. `DECISIONS.md` for the reason behind a choice; § Discovery items for open questions.
3. `PLAN.md`: find the current chunk and its requirement IDs; update its status at the end of the session.
4. `SPEC.md`: open only the section the chunk needs (pipeline § 2, data model § 3, planner math § 4, assets § 5,
   UI § 6, offline § 7). Look: `DESIGN.md`; screen jobs: `PRODUCT.md`.
5. Game rules: `../_quasi_extract/CONTEXT_MAP.md`, then the cited `notes/research_*.md` section only.

## Working rules (anti-drift)
- **Build only against requirement IDs.** A session states its chunk and IDs at the start and checks each acceptance
  criterion at the end before marking it `built` / `verified`.
- **New ideas go in as `proposed` first**, as a new row in PRD § 5; never stretch an existing requirement to cover them.
- **Changes of direction go through `DECISIONS.md`** (what, why, which IDs), then the PRD is edited. Never renumber or
  reuse an ID; retire it as `dropped`.
- **Principles P1-P8 overrule requirements**; on a conflict, stop and raise it. **Non-goals N1-N5 stay out** unless a
  decision moves one in.
- **Game logic lives in the extract** (P2): a new rule or join goes into `_quasi_extract/tools/build_app_data.py` with
  its code citation, never into `app.js` / `calc.js` as a guess.
- **Nothing from the extract in this repo** (P3, G-extract-not-in-app): runtime files only.
- **Workspace app rules (A-*) all apply** except A-private-naming (no sign-in here). If the game's font is not
  sans-serif, A-game-ui and A-sans-serif conflict: raise it (DQ-3).
- Update `PRD.md` § Status and `PLAN.md` § Status at the end of every session.
