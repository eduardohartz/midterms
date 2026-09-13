# Interface tokens

The implementation lives in `app/globals.css`. Tailwind's spacing scale is the primitive scale; semantic color tokens adapt to the selected theme.

## Color

- `paper`: page, cool off-white / deep slate.
- `surface`, `surface-raised`: map and controls / floating tooltips. Dark surfaces are white mixed into the base.
- `ink`, `muted`: primary and secondary text.
- `rule`, `control`, `focus`: quiet dividers, visible control boundaries and keyboard outlines.
- `action`, `on-action`, `action-hover`: high-contrast neutral buttons.
- `notice`, `notice-ink`, `success`, `success-ink`: operational messages with matching readable text.
- `dem`, `rep`, `other` and their tints: stable party chart fills, shared with `lib/party.ts`.
- `dem-text`, `rep-text`, `other-text`: party labels adjusted for text contrast in each theme.
- `chart-1` through `chart-6`: neutral category bars, brighter in dark mode for separation from the track.
- `not-up`, `map-race`, `map-even`, `map-boundary`, `map-hatch`: neutral map states and boundaries.

System is the initial preference. CSS follows the operating system even without JavaScript. A small script applies a saved explicit choice before paint. The native appearance selector saves light, dark or system locally.

## Type

Public Sans only. Sizes 14 / 16 / 20 / 28 / 40px; 14px for metadata, 16px for body and inputs. Page headings use 28px on narrow screens and 40px with room. Numbers use tabular figures. Sentence case throughout.

## Space and shape

4 / 8 / 12 / 16 / 24 / 32 / 48 / 64px. At least 44px for standalone controls. A 1152px content container with 16px mobile and 24px desktop gutters. Map/main column with a smaller sidebar; stack on mobile. Controls use 6px corners; the map and tooltip use 8px. Fine rules separate sections; avoid extra cards.

## Depth and motion

Only the map tooltip has a layered shadow. Tooltip level 10; skip link level 20. Control color changes take 150ms and map fills take 300ms. Reduced-motion preferences disable transitions. No entrance animation.

## Signature

The national map is the focal point, with a labeled color scale, a compact office switch and an equivalent race table. Neutral navigation and section headings leave visual emphasis to election data.
