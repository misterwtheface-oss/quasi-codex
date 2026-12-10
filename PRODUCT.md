# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
- **Player between raids:** plans the next loadout on a phone in a few minutes: merc, class, augs, gear, and what the
  final sheet looks like.
- **Player planning a fight:** picks weapon and ammo for a known target and wants hit chance and damage, not prose.
- **Theorycrafter:** longer desk sessions reading exact formulas and where the game's own text is wrong.

## Product Purpose
Answer "what does this build really do" with the game's own numbers. Success: a build entered in the planner shows the
same figures as the game's class and augmentation screens, and every entity a build touches is one tap from its card.

## Positioning
A companion that looks like part of the game (its own panels, font and colours), but tells you the numbers the game
hides: final stats after every modifier, real damage after resists, and the places the tooltips are wrong.

## Operating Context
Phone first, often next to the game on a PC. Short visits: change one piece of the build and read the effect. Works
offline after the first load. Public and anonymous: no sign-in.

## Capabilities and Constraints
Static site, no server; all data shipped in one `data.js` built from the datamine. Only runtime files and referenced
art are public. Every number traces to decoded code (PRD P1).

## Brand Commitments
The game's own UI at whole-pixel scale (A-game-ui); fan-made notice; nothing that implies Magnum Scriptum's endorsement.

## Evidence on Hand
Decoded code and data in `_quasi_extract` (notes cite file and line); the game's sprites and fonts (UI survey, PLAN
R1-1); in-game screens for the worked checks (DQ-1).

## Product Principles
- **The build is home.** The planner opens first; indexes exist to feed it and link back into it.
- **Numbers, then words.** Stats and odds as aligned figures with magnitude bars; explanations behind a toggle.
- **One change, one visible effect.** Changing any pick updates the sheet in place, scroll kept.
- **Truth over text.** Where the tooltip and the code disagree, show the code's number and mark it.
- **Lean choices.** Drop-downs and overlays, never chip walls (A-lean-selection).

## Screens and their one job
- **Planner (home):** shape a build and read its final stats.
- **Weapon vs enemy card (in the planner):** pick a target and distance, read hit chance and damage per weapon.
- **Index list (per section):** find an entity fast; search spans all sections.
- **Detail card (overlay):** everything about one entity, with links to related ones and "Use in planner" / "Use as
  target" where it applies.
- **About:** sources, fan-made notice, version.

## Accessibility & Inclusion
Readable text at phone size, tap targets ≥ 44 px (UI-2), tabular numbers; colour never the only signal (bars carry
their figure in text).
