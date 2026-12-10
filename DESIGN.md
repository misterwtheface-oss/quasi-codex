# Design

The game's own UI, as surveyed from the extract (A-game-ui; game apps take structure-only impeccable commands,
`../skill_vault/impeccable/HOUSE.md`). Product truth: `PRODUCT.md`. Survey source: `../_quasi_extract/notes/research_ui.md`
(every value below is read from the game's sprites, its `Colors` component or its font presets).

## World
The game's tooltip and inventory screens: dark, see-through black panels over the scene, thin teal frame lines with
cream corner studs, cream text, green for gains, light red for losses, yellow for the selected thing. The planner
borrows the class screen's stat list and the augmentation screen's body-slot list; item and perk cards borrow the
tooltip (header row, then icon + name + right-aligned value rows).

## Colour
Tokens (`styles.css :root`), from the `Colors` MonoBehaviour unless noted:
| Token | Value | Source |
|---|---|---|
| `--q-text` | #FFFEC1 | _whiteColor |
| `--q-yellow` | #FBE343 | _yellowColor |
| `--q-muted` | #8E8D6B | _darkYellowColor |
| `--q-red` | #8D1131 | _redColor |
| `--q-red-hi` | #D31949 | _lightRedColor |
| `--q-green` | #81B57A | _greenColor |
| `--q-teal` | #397966 | _altGreenColor |
| `--q-green-dk` | #1F3D2E | _darkGreenColor |
| `--q-panel` | rgba(0,0,0,.9) | fill of `tooltypeGreenBorder` (alpha 229) |
| `--q-slot` | #030509 | fill of `slothItem` |
| `--q-page` | #0F1010 | fill of `headerBackground` |

## Type
Noto Sans Regular (the game's `LocalizationFontKeeper` Latin preset; SIL OFL, shipped as a web font), one
`--font` variable (A-sans-serif). No serif or pixel face exists in the game, so DQ-3 has no conflict. Sizes:
15 px body, 13 px secondary, 17 px headers; tabular numbers for every figure.

## Signature
9-slice frames drawn with CSS `border-image` from the game's sprites at 2x whole-pixel scale
(`image-rendering: pixelated`):
| Element | Sprite | Slice (px) |
|---|---|---|
| Panel / card / overlay | `tooltypeGreenBorder` | 4 |
| Panel header | `tooltypeGreenHeaderBorder` | 3 3 3 4 (CSS order top right bottom left) |
| Warning / code-vs-tooltip | `tooltypeRedBorder` | 4 |
| Item / body slot | `slothItem`, hover `slothHovered`, empty `slothEmpty` | 3 / 3 / 1 |
| Button | `RegularButton_Normal` / `_Hover` / `_Pressed` | 2 |
| Section tab / toggle | `MenuButton_Normal` / `_Selected` | 3 4 (t/b 3, l/r 4) |
| `<select>` | `dropdownBackground` | 2 17 2 2 |
| Top bar | `headerBackground` | 3 3 2 4 |
Stat and effect rows: the game's 11x11 tooltip icon (tag from the data) drawn at 2x, label left, value right.
Icons: items 20-24 px, perks 24 px, class emblem 92 px (merc header), unit portraits 64-72 px; all at whole-pixel
scale. Mercenaries have no 2D portrait in the game; the merc header uses the class emblem.

## Structure
Planner home: merc header (class emblem, merc, class, rank), body slot list, gear slot list, stats table, weapon vs
enemy card. Top bar: section `<select>` and search. Selection in fixed-size overlays; Back closes one layer.

## Checks
- Phone shot at 390 px beside a game screenshot of the same panel (UI-1).
- Pixel art at whole-pixel scale only, no upscaler (G-no-ai-scaler).
- No sideways scroll; tap targets ≥ 44 px (UI-2).
