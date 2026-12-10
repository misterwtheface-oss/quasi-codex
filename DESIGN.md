# Design

The game's own UI, as surveyed from the extract (A-game-ui; game apps take structure-only impeccable commands,
`../skill_vault/impeccable/HOUSE.md`). Product truth: `PRODUCT.md`. Survey source: `../_quasi_extract/notes/research_ui.md`.

**Frame only.** Every section below is filled by PLAN chunk R1-1 from the survey; nothing here is invented.

## World
To fill from R1-1: which in-game screens the app borrows from (class screen, augmentation screen, inventory, item
tooltip) and what each lends.

## Colour
To fill from R1-1: the game's colour constants as tokens (`--q-*`), with the sprite or code site each comes from.

## Type
To fill from R1-1: the game's fonts (`LocalizationFontKeeper` list, AssetStudio Font export), sizes at whole-pixel
scale. DQ-3: if the face is not sans-serif, raise the A-sans-serif conflict before choosing.

## Signature
To fill from R1-1: the panel and button sprites with their 9-slice margins, the tooltip layout, icon sizes.

## Structure
Planner home: merc header (portrait, profile, class, rank), body slot list, gear slot list, stats table, weapon vs
enemy card. Top bar: section `<select>` and search. Selection in fixed-size overlays; Back closes one layer.

## Checks
- Phone shot at 390 px beside a game screenshot of the same panel (UI-1).
- Pixel art at whole-pixel scale only, no upscaler (G-no-ai-scaler).
- No sideways scroll; tap targets ≥ 44 px (UI-2).
