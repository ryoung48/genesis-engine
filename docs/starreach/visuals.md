# Map and system visuals (DP49)

All of it is our own drawing: an empire is a color and a name, planets are procedural discs, icons are our own line icons. Colors, sizes and strokes are the `uiStarreach` tokens in `src/ui/components/tokens.ts` (`map`, `relation`, `warSide`, `economyBin`, `icon`, `planetClass`, `disc`).

## Map modes

`VIEWS.of({ state, view, mode })` (`src/model/starreach/views`) returns one category per system. The worker sends it in every `snapshot` as `mapView { mode, categories, legend, empireColored }`; components only color it. `set-map-mode { mode }` is a UI message, not a game command, and resets to `ownership` when a game starts.

| Mode | Category per system | Colors |
| --- | --- | --- |
| `ownership` | owner (fog hides unsurveyed owners) | empire colors |
| `diplomacy` | self, federation member, ally or defensive pact, subject or overlord, other pact, neutral, rival, at war (viewer is the selected empire) | `uiStarreach.relation` |
| `wars` | own side, enemy side, occupied by own side, occupied by enemy, uninvolved (the viewer's wars) | the viewer's color, `uiStarreach.warSide` |
| `federations` | the federation president's id; non-members are unfilled | empire colors |
| `economy` | rank bin of the owner's output per system (positive colony flows at market base price, `MARKET.basePrice`), 5 equal bins over owned systems | `uiStarreach.economyBin` |

Diplomacy and wars need an empire view; in the all view they fall back to ownership (the mode bar disables them). The partition overlay is reused: the scene passes `categories` plus the palette from `MAP_PALETTE`; its own capital labels are switched off (zero sizes) because the 2D overlay draws every label.

## Labels, badges, fleets and battles

The scene stacks a 2D canvas (`map/overlay`) over the WebGL canvas. WebGL only re-renders when the camera or the layers change; the 2D layer redraws every frame while fleets glide or a ring is visible (about 1 ms, `canvas.dataset.frameMs`).

| Zoom factor | Shown |
| --- | --- |
| below 3 (`LABEL_ZOOM_SYSTEMS`) | empire names, sized by `sqrt(systems / largest)` |
| 3 and up | system names, placed in priority order capital, colony, outpost, empty |
| 4 and up (`LABEL_ZOOM_FLEETS`) | fleet power beside each military marker |
| 6 and up (`LABEL_ZOOM_COLONY_ICONS`) | badges: colony count, starbase level, war (occupied colony), blocker |

`MAP_LABELS.cull` is pure: boxes in, visible ids out, a box that overlaps an already placed one is skipped. System names come from `NAMES.system`, so they match the event log text; they are sent once in `map.systemNames`.

**Fleets.** `TRAFFIC.tracks` packs each military or transport fleet as 7 floats (from, to, progress, rate, owner, power, kind). Only the last day of a worker batch carries them, in the `delta` message (about 28 bytes per fleet, so 300 fleets is about 8 KB, far under 80 KB). The UI extrapolates `progress + rate x elapsedDays` for at most one game day (`FLEET_MOTION`), which glides along the lane exactly like interpolating to the next delta but without a day of lag. Marker side is `clamp(10 + 5 log10(1 + power / 100), 10, 24)` px, with a light outline; a transport is a diamond, a military fleet a triangle pointing along its lane.

**Battles.** Every `delta` carries `battles` (system, kind) from `BATTLES.marks`: space (a fleet fought today), ground (hostile armies at one colony), bombard (a planet hit today). `BATTLE_MARKERS` keeps a ledger: live rings pulse at 1.5 x the system marker every 1000 ms, then fade over `BATTLE_FADE_DAYS` = 30 game days; a bombardment ring is smaller and static.

## Icons and discs

`src/ui/starreach/icons`: path data on a 24 grid with a 1.5 stroke (`ICONS.PATHS`), the `Icon` component, and the same paths drawn with `Path2D` on the map. 14 resource icons, one strategic glyph tinted per resource (8 tints), blocker, three feature badges (by sign), plus deposit, colony, starbase and war glyphs. `ICONS.forDeposit` maps a deposit id such as `hab-gas-2` to an icon and amount.

`src/ui/starreach/system-view`: `DISCS.plan` is seeded by body id: radius `4 + 1.2 x size` px; radial gradient from the class color to a darker rim; habitable classes get 3-6 lighter blotches, gas giants 3 bands, frozen, glacial and barren-cold a polar cap, asteroids an irregular 7-gon, a ringed body an ellipse ring; stars use `scene.starFamilyColors` with a glow for black holes, neutron stars and pulsars. `DIAGRAM.build` lays the star at the center, planets outward by orbit (never closer than their discs allow), moons around their planet, asteroid bodies on a dashed belt ring.


## Design system

All values live in `uiStarreach` (`src/ui/components/tokens.ts`); shared tokens used by other pages are untouched, and the shared `Button`, `Surface`, `SegmentedControl` and `DataTable` are no longer used by Starreach. The Starreach kit is `src/ui/starreach/kit`: `ActionButton` (variants `solid`, `ghost`, `primary`; `selected` state), `Segmented`, `Card` (title, count chip, collapse toggle), `Table`, `SectionTitle`/`PanelTitle` and `TextLink`.

- **Surfaces.** Near-black navy: map and page `#050a18`, floating cards `#0a0f1e` at 75 % opacity with `backdrop-blur-xl`, a 1 px `white/7%` border, `rounded-2xl` and one deep shadow. Cards float over the full-bleed map with a 12 px (`3`) gap to the viewport and between cards.
- **Color.** One accent, cyan (`cyan-400` fills at 15 to 20 % for selected states, `cyan-300` for focus rings, links and the primary button). Semantic net-income colors: `emerald-400` good, `rose-400` bad, `slate-500` flat (`FORMAT.netTone`); the start-screen error uses `rose-300` on `rose-500/10`. All text is `slate-200` to `slate-500` on the dark surface (4.5:1 or better down to `slate-400`; `slate-500` is only used for secondary hints and zero values).
- **Type.** UI is Inter with system fallbacks (`font-sans`, also the map label font `uiStarreach.map.fontFamily`); every number uses `tabular-nums`. Scale: 10 px uppercase column and section captions (0.06 to 0.1 em tracking), 11 px body, controls and table cells, 12 px section titles, 13 px date and panel titles, 22 px wordmark (Jedar, as before).
- **Spacing and radius.** 4 and 8 px steps (`1`, `2`, `3`, `4` Tailwind units): control height 28 px (`h-7`) and 40 px for the primary action, table cells `px-2.5 py-1`, card header `px-3 py-2`. Radii: 6 px controls, 8 px chips and tables, 12 px floating bars, 16 px cards, 24 px start card.
- **Interaction.** Every control has hover, `focus-visible` (2 px cyan ring), active (1 px press) and disabled (40 % opacity) states, `transition-colors` at 150 ms, all gated by `motion-reduce:transition-none`. Selected rows (outliner, empire list) get a cyan tint and a 2 px left bar; table rows zebra at 2 % white and hover tint cyan at 8 %.
- **Tables.** Sticky uppercase header (`max-h-[22rem]` scroll box so the header sticks), right-aligned tabular numbers, empty state as a dashed box.
- **Map.** Hyperlanes are drawn thin (1 px), `sky-300` at 20 % opacity with additive blending so crossing lanes glow (set in `scene.ts` on the shared lane builder's material, the genesis galaxy is unaffected). Labels use the sans stack with the dark halo (`haloColor` `rgba(3, 7, 18, 0.85)`, 3 px). The legend and mode bar are floating cards at the bottom center; legend swatches are round.
- **Start screen.** A single card on a radial navy gradient: wordmark, tagline, seed field, 3-column shape grid and a glowing primary Start button.

The history chart (`SeriesLineChart`) and its colors are light-themed shared code, so it sits on a light inset (`dock.chart`) inside the dark dock.
