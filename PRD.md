# Quasimorph Codex — PRD

Agreed with the user 2026-12-09 (planner = stats + weapon vs enemy; first release = build-relevant indexes; planner
home; name Quasimorph Codex). Source of truth for what the app is.

## 1. Purpose
A public, phone-first web codex for **Quasimorph** (Magnum Scriptum, Steam app 2059170) built entirely from the
`_quasi_extract` datamine: a **mercenary loadout planner** that computes a merc's final stats and each weapon's odds
and damage against a chosen enemy with the game's own formulas, **reference indexes** for every build-relevant entity,
and later a **mechanics appendix** that states the hidden rules. Every number traces to decoded game code or data
(rule A-tags-from-code); nothing is guessed from tooltips.

## 2. Users and jobs
- A player between raids: "what does this merc end up with after this class, rank and these augs", "which implant
  fits this cyborg arm", "how much does this armour actually cut fire damage", "what does this perk do at legend grade".
- A player planning a fight: "what is my hit chance and damage per shot with this rifle and this ammo against a
  Warden", "is armour-piercing ammo worth it against this target", "how much does my backpack weight cost in dodge".
- A theorycrafter: exact formulas, where the in-game text is wrong, which perks leak bonuses to every weapon.

## 3. Scope
### P0 — live baseline
- Data build from the extract with guards (unresolved refs, missing art, provenance; `--strict`).
- **Planner (home screen)**:
  - Mercenary profile (17 playable) + class (14) + rank (0–5) + talent; each of the 6 class perks at a chosen grade
    (basic → legend); difficulty (Easy / Normal / Hard).
  - Body: per body slot the augmentation (human / cyborg / bio / quasi parts) and its implants, sockets and nature
    rules as the game enforces them.
  - Gear: primary, secondary and (if unlocked) third weapon with ammo and fire mode; helmet, armour, leggings,
    boots, backpack, vest; carried weight.
  - **Final stats**: max HP, AP per movement mode, dodge (with the weight penalty), ranged and melee accuracy, damage
    multipliers, crit chance and crit damage, every resist and the damage it really blocks, vision, pain, satiety
    cost per action, wound chances, vest size.
  - **Weapon vs enemy**: pick a target (unit + body type); per weapon and fire mode: hit chance (cap and floor, over-cap
    crit), damage range per projectile after crit, falloff by distance, the target's resist curve and armour
    penetration, expected damage per trigger pull.
  - Saved builds in localStorage; shareable link.
- **Indexes** (searchable list, detail card, deep links): Items (weapons, ammo, armour, medicine, consumables,
  augmentations, implants, grenades, devices), Perks (all grades, trigger timing), Classes, Mercenaries, Pacts and
  curses, Enemies (units + body types), Body slots and wound effects.
- Game-native look (rule A-game-ui), phone first, overlays, layer-aware Back, service worker, cache busting.
- Deployed live on GitHub Pages (`misterwtheface-oss/quasi-codex`), auto-deploy on push.

### P1 — fidelity and breadth
- Planner extras: active trigger perks (on during their active phase), wounds and amputations on a slot (suppress aug
  bonuses), an owned pact and the bramfatura curse that comes with it, Magnum mercenary projects that raise profile
  stats, target armour picked from the enemy's equipment pool.
- **Mechanics appendix**: hit roll and over-cap crit, resist curve table, damage pipeline, perk exp and ranks,
  satiety and weight, wound roll, known game quirks (class-limited perks leaking to every weapon, tooltip mismatches).
  Tables first, prose behind a toggle (rule A-appendix-explainers).
- More index sections: crafting recipes, barter and prices, missions and factions, stations, Magnum departments and
  projects, random events.
- Association edges cited from code (perk / implant / ammo → stat → weapon class), via the synergy-graph skill.

### P2 — nice to have
- Other languages (the game ships 11); room / station maps from the decoded RoomBinaries; compare two builds side by
  side.

## 4. Non-goals
- No save editor, no mod distribution, no game code or raw data in the public repo (rule G-extract-not-in-app).
- No account or server; everything is static.
- No simulation of whole fights (AI turns, movement); the planner computes one attack at a time.

## 5. Success
- Every build-relevant entity in the game data appears in an index with its real numbers and icon.
- A planner build reproduces the game's own screens: the class / augmentation screen numbers (accuracy, dodge, damage
  %, crit, resists) match in-game for at least three worked examples recorded in PLAN.
- Phone use is comfortable; no scroll jumps; Back closes one layer.

## 6. Decisions
- Name **Quasimorph Codex**; folder `quasi-codex`; repo `misterwtheface-oss/quasi-codex`.
- Planner is the home screen; indexes sit behind the section drop-down (Wanderburg Codex pattern).
- The boss-only profile (`john_hawkwood_boss`) and test rows are left out of the shipped data.
- Analytics beacon and installability (manifest) stay off until the user calls it a public release (rule A-analytics).
- Fan-made, non-commercial reference; not affiliated with Magnum Scriptum.
