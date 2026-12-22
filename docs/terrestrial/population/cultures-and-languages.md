# Cultures and languages

Scope: `:history`. Procedural worlds nest their peoples as heritage → culture, with language areas grouping whole cultures inside each heritage. Each layer grows over terrain-weighted travel cost and is fixed at world generation. Earth imports keep the culture-adjacency partitions (cultures of about 17 provinces, heritages of 4 adjacent cultures) and have no language areas. Each procedural culture's ethos and traditions are described in [ethos and traditions](../people/ethos-and-traditions.md). These are the native layers; settlers are overlaid on them afterwards, see [colonial cultures](colonial-cultures.md).

## Travel cost

Growth uses the province graph. An edge from a to b costs the great-circle km between their seed regions times a factor read at b (`TRAVEL_COST.cultureEdges`).

| Topography | flat | plateau | hill | marsh | mountains |
|---|---:|---:|---:|---:|---:|
| Factor | 1.0 | 1.7 | 2.2 | 3.5 | 8.0 |

| Vegetation | grasslands | woods | sparse | forest | jungle | desert |
|---|---:|---:|---:|---:|---:|---:|
| Factor | 1.0 | 1.5 | 1.7 | 1.9 | 4.5 | 6.0 |

- The two factors combine as `max(t, v) + 0.5 × (min(t, v) − 1)`.
- The terrain factor is ×0.9 with a visible river and ×0.8 on the coast.
- It is ×2 when b's dominant way of life (forage, farm or herd) differs from a's, so a livelihood change counts like one more edge.

The values are ck3procedural's culture crossing costs. Faith spread uses a damped version of the same factor (see [religions](religions.md#placement-and-types)).

## Weighted growth

`GRAPH_PARTITION.computeWeightedPartition` grows several groups at once from a priority heap. A province goes to the group that reaches it at the lowest accumulated cost. Each group's strength `exp(0.45 z)` (z standard normal) divides its edge costs, so group sizes vary rather than clustering at the target.

- σ = 0.45 is a calibration hypothesis. Area scales roughly with strength squared, so it implies a spread in log area of about 0.9, matching CK3's spread for cultures, languages and heritages (0.84–0.96).
- Seeds are allocated across connected components by province count (largest remainder). Within a component, seeds are spread by hex exclusion.

## Layers

`PEOPLES.derive` grows heritages over every non-desolate province (one parent covering all of them), then cultures inside each heritage. Land settled after the start already has a people and a name.

| Layer | Provinces per group | Basis |
|---|---:|---|
| Heritage | 64 | 3,512 ÷ 55 on-map heritages |
| Culture | 17 | 3,512 ÷ 206 on-map cultures |

Each parent grows `max(1, round(members / perGroup))` children. Nested layers salt their seed by parent index × 8191. The channels are 4106 for heritages and 4101 for cultures.

**Ancestry joins.** A connected component that gets no seed inside its parent is attached by migration ancestry. This includes islands and pockets enclosed by other groups.

- Its anchor is its most populous province.
- If the anchor was contacted at least 100 years before the start (ck3procedural's rooting time), follow its migration `predecessor` chain to the first province that the growth assigned at this layer.
- If that province lies in the same parent, the whole component joins its group. Otherwise the component becomes a local group seeded at the anchor.

This applies at both layers, so an old island or an enclosed pocket joins the people it was settled from.

**Outputs.**

- `cultures` maps province → culture.
- `heritages` maps culture → heritage.

Each layer's seeds index its immediate input layer. Identity seeds hash the group's original province on the layer's channel, so names do not change when a seed is projected to a child. Heritages get their own hues, and culture colors derive from their heritage, so the culture map tells heritages apart.

## Language areas

`LANGUAGE_AREA.compute` groups whole cultures within each heritage into language areas of about 41 provinces (3,512 CK3 counties ÷ 85 on-map languages). Because the areas are made of whole cultures, a culture never spans two areas. The stage runs after the start-date routes are built (see [history pipelines](../mechanics/history-pipelines.md#procedural-language-areas)).

**Links.** Two cultures of the same heritage are linked when they share a land border or a start-date sea route joins their territories. Both endpoint provinces must have been contacted at least 100 years before the start; recent or unknown contact makes no link. A land link costs the mean of the two directed culture travel costs across the border. A sea link costs the route's km. The cheapest crossing between two cultures counts.

**Growth.** Weighted growth runs on the culture link graph with each culture weighted by its province count. A heritage grows `max(1, round(provinces / 41))` areas, capped by its culture count. Seeds are drawn from the shuffled cultures without spacing, on channel 4107 salted by heritage. Cultures can share an area through intermediate cultures. A culture with no eligible link to a seeded area, such as a recent colony or an isolated island, becomes its own area.

**Names.** Each heritage keeps its own sound system. An area's speech is one `LANGUAGE.dialect` step from the heritage of its seed culture, and a culture's is one step from its area. A language shift (below) can put a culture in an area of another heritage, so the culture's speech follows the area's heritage, not its own. An area's identity seed hashes its seed culture's seed province.

Areas have no name of their own. The speech chain uses only the area's language seed, and the UI names a language by the heritage whose language it speaks (`NAMES.heritage`).


## Language shift

`LANGUAGE_SHIFT.apply` runs on the area partition right after `LANGUAGE_AREA.compute`. In CK3 1.19, language and heritage are independent culture pillars: 25 of 92 languages are spoken by cultures of more than one heritage, and 29 of 255 cultures (11.4 %) speak a language whose main heritage is not their own. A language's main heritage is the heritage with the most cultures speaking it, ties to the alphabetically first. The shifted CK3 cultures are diaspora minorities, enclaves under a larger neighbour, elites taking the land's language and border peoples.

A shifted culture keeps its heritage, religion and territory. Only its culture → area mapping changes, so its names become a dialect of the adopted area.

**Contacts.** `LANGUAGE_AREA.contacts` counts contact units between every pair of cultures, whatever their heritage, and the area links use the same walk. A unit is one undirected land edge between inhabited provinces, or one start-date sea route. A unit counts only if both endpoint provinces were contacted at least 100 years before the start (ck3procedural's rooting time). `share(C, A)` is the culture's contact units with the cultures of area A of another heritage, divided by all its contact units.

**Eligibility.** A culture C is eligible for area A when all of these hold:

- `share(C, A) ≥ 0.5`, so A is C's main contact and a majority of its neighbours speak A.
- `pop(A) / pop(own area of C) ≥ 1`. Shift flows toward the more widely spoken language (Fishman 1991, *Reversing Language Shift*).
- C is not the seed culture of an area with other members, so every remaining area keeps its seed culture.

**Selection.** `pressure(C, A) = share × ln(1 + pop(A) / pop(own area))`. Each eligible culture takes its highest-pressure area, ties to the lower area index. Eligible cultures are ranked by pressure, ties to the lower culture index, and the first `floor(0.114 × cultureCount)` shift: 0.114 is CK3's 29 of 255 shifted cultures. Every decision reads the pre-shift partition. A candidate is skipped when its own area is already another shift's target, or its target area has been emptied by an earlier shift, so shifts never cascade.

**Rewrite.** The area partition is rebuilt with the shifted cultures moved. An area left with no cultures is removed. The remaining areas keep their relative order and their original language seeds, so speech does not change. `cultures`, `heritages` and `religions` are untouched. The diagnostics (shifted culture, from and to area, share, ratio, pressure, eligible count) stay on the generating thread as `world.languageShift`.

## Culture wiki

There is no language map mode. The culture wiki page shows a **Language** row naming the heritage whose language the culture speaks (`LANGUAGE_DISPLAY.speechHeritage`, `src/ui/genesis/shared/language-display`): the heritage of the culture's area's seed culture, or the culture's own heritage when it has no area. A culture moved by the language shift speaks another heritage's language, The row's swatch takes the colour of the heritage whose language it is. For a shifted culture the swatch becomes a "≠" in that colour, with a dotted underline and a tooltip naming the heritage the language was adopted from.

## Measurements

These figures are from the 204k verification world at seeds 51225652 and 1, TL 2.35 and 3.15, written by `src/test/history-run/peoples-placement.smoke.test.ts` to `stats/placement/peoples-<seed>-<tl>.json`.

The language shift rows come from `src/test/history-run/language-shift.smoke.test.ts`, which writes `stats/placement/language-shift-<seed>-<tl>.json`. They are compared with CK3, not gated.

The border ratios are the share of culture-border edges touching mountain, desert or jungle (or crossing a livelihood change), divided by that share among all inhabited edges.

| Statistic | Before | After | CK3 |
|---|---|---|---|
| Cultures | 596–678 | 597–682 | 206 on map |
| Culture land share in 1–9 / 50+ provinces | 8–9 / 1–4 % | 11–13 / 12–16 % | 11 / 22 % |
| Culture border ratio, rough terrain | 0.97–0.99 | 1.10–1.11 | — |
| Culture border ratio, livelihood | 0.99–1.18 | 1.37–1.51 | — |
| Heritages | 158–174 | 156–178 | 55 on map |
| Language areas (median provinces) | — | 240–280 (32–35) | 85 on map (29) |
| Stage time, peoples + language areas | 9–24 ms | 124–200 + 55–115 ms | — |
| Language areas before shift (after) | — | 273–317 (243–281) | 85 on map |
| Eligible cultures (share of cultures) | — | 39–48 (6.0–7.7 %) | — |
| Shifted cultures (share of cultures) | — | 38–47 (6.0–7.5 %) | 29 of 255 (11.4 %) |
| Eligible pressure p50 / p90 | — | 1.23–1.64 / 2.53–3.36 | — |
| Languages spoken by more than one heritage | 0 | 36–41 (13.6–16.9 %) | 25 of 92 (27 %) |
| Stage time, language areas with shift | 24–56 ms | 55–115 ms | — |

Removing the family layer left heritages as the top layer, so heritage count fell about 4–7 % and the other rows moved by the reseeded growth. The shifted share fell from 7.3–8.8 % to 6.0–7.5 %.
