# Colonial cultures

Scope: `:history`. At world generation, right after [colonies are assigned](../politics/government-types.md#colonial-land), `COLONIAL_CULTURE.settle` (`src/model/history/sim/culture/colonial`) works out how many settlers each colony province holds and which culture they carry. It treats [former colonies](../politics/government-types.md#former-colonies), realms that have since become independent, exactly like live ones, so later eras keep the cultures of earlier settlers. It overlays the native layers described in [cultures and languages](cultures-and-languages.md). Earth imports and worlds without colonies are unchanged, and nothing spreads or assimilates after the start.

Settlers become the majority almost only where the natives were long isolated from the colonizers' diseases, the New World case. Colonies in long contact with the colonizers, the Old World case, keep a native majority. Isolation decides this, not climate alone: Algeria and South Africa had a temperate climate and kept native majorities.

## Settler share

For province `p` in colony or former colony `n` of colonizer `c`:

```text
isolation = max(0, contactYear[p] − arrivalYear[p])
survival  = 1 − 0.9 × min(1, isolation / 500)
fitness   = by climate zone difference between p and c's capital
years     = max(0, startYear − contactYear[capital of n])
age       = min(1, years / 150)
reach     = max(0, 1 − distanceKm[p] / (5 × max(1, years)))
settlers  = 0.25 × fitness × age × reach
natives   = survival × population[p] / median inhabited population
share[p]  = settlers / (settlers + natives)
```

`distanceKm` is the shortest path over province seeds from the ocean-coastal provinces of the colonizer's colonies and former colonies, through those only, so inland colonies are settled through the coast. Procedural provinces are about equal in area, so population stands for density. Native collapse enters only this share: population counts do not change.

| Constant | Value | Basis |
|---|---|---|
| `MAX_NATIVE_COLLAPSE` | 0.9 | The Americas fell about 90%, from 60.5 million in 1492, within a century (Koch et al. 2019). |
| `FULL_COLLAPSE_ISOLATION_YEARS` | 500 | Hawaii was settled between 1190 and 1290 (Wilmshurst et al. 2011) and contacted in 1778. Its population fell from about 300,000 to 73,138 by the 1853 census (Schmitt 1968), about 75%, so collapse is nearly complete after 500 years apart. Land-connected Afro-Eurasia shared one disease pool (McNeill 1976), which is isolation near 0. |
| `ZONE_FITNESS` | 1, 1, 0.2, 0, 0, 0 for a difference of 0–5 zones | Settler deaths per 1,000 a year (Acemoglu, Johnson and Robinson 2001): 8.55–16 in Australia, New Zealand, the US, Canada and South Africa, 68.9 in Argentina, 71 in Brazil, 130 in Jamaica, 668 in Ghana, 2,004 in Nigeria. Infernal and chaotic zones are always 0. |
| `SETTLEMENT_MATURITY_YEARS` | 150 | British North America had about 1.17 million colonists by 1750, 143 years after Jamestown (Historical Statistics of the US, Series Z 1–19). |
| `FRONTIER_KM_PER_YEAR` | 5 | The Anglo-American frontier was 300–400 km inland by 1763, about 2.5 km a year, then moved about 40 km a year in the railway age. The least certain value. |
| `SETTLER_DENSITY` | 0.25 | **Calibrated.** Fully fit settlers among undiminished natives of median density make 20% (Algeria about 10% in 1954, South Africa 21% in 1911), and 93% among collapsed natives at a fifth of the median. |

`contactYear` is the first year from which routine voyages span the crossings to a province, not the year a colony was founded (see [migration and settlement](migration-and-settlement.md)). On generated worlds it lies thousands of years before the start, so `age` is 1 and `reach` stays near 1. In practice isolation, climate and native density decide the share.

## The settlers' culture

A **colony group** is a coastal colony with every inland colony that grew from it. When its shares add up to at least 8 provinces (`MIN_FORK_SETTLER_PROVINCES`, half a typical culture of 17), the group forks its own culture. Otherwise its settlers carry the culture of the colonizer's capital.

A fork is a new row after the native cultures:

- **Heritage and gender system** are its parent's.
- **Speech** is its parent's: it copies the parent's language seed and joins the parent's [language area](cultures-and-languages.md#language-areas). Areas are grown over the native cultures first, so colonies do not move anyone else's language and a fork never adopts the natives' speech.
- **Name** comes from its own seed, hashed from the coastal colony's capital on channel 4110.
- **Colour** is a new sibling in its heritage's family. The heritage's other cultures shift slightly in shade, because siblings share one hue range.
- **Ethos and traditions** are drawn for its own land, like any culture's.

## Who holds a province

- **Settler majority** (share above 0.5): the province takes the settlers' culture alone. It has no secondary culture, so the map draws no stripes there.
- **Settler minority**: the native culture stays, with whatever border stripe it already had. The settlers draw nothing.

Either way the culture that lost out is kept as data in `colonialCultures.minorityCulture`, next to `settlerShare`. Provinces outside colonies and former colonies keep their culture and stripes. A native culture whose seed province was settled moves its seed to its most populous remaining province. A native culture can lose every province as main culture and live on only as a minority.

**Religion.** Religions are [placed](religions.md) over the native cultures. Settler-majority provinces then take the religion of the colonizer's capital, including where most people still forage: the settlers bring their faith with them rather than convert anyone. The one exception is that a religion keeps the province it was born in, so none disappears. In the measured worlds 99% of settler-majority land holds the colonizer's religion. Natives in minority-settler provinces are not converted.

## Measurements

Share of state-held land with a settler majority on the 204k-point world, for seeds 14963991, 20251107 and 77031, against the Earth data. "Live colonies only" is the rule before former colonies were added.

| Leading TL | Year | Live colonies only | With former colonies | Earth |
|---:|---:|---:|---:|---:|
| 5.64 | 1836 | 5, 3, 7% | 21, 14, 18% | 24% |
| 6.2 | 1914 | 4, 2, 1% | 24, 22, 17% | 27% |
| 7.08 | 1975 | 2, 2, 2% | 31, 33, 30% | 26% |
| 7.8 | 2025 | 0, 0, 1% | 36, 26, 25% | 26% |

The Earth column is `python scripts/measure-eu4-colonies.py`: land whose EU4 province culture became a western European one after 1402, over all state-held land. It counts a province by its one main culture, so mixed Latin American provinces count as settled. It is a comparison, not a calibration target: no settler constant was fitted to it.

Former colonies hold 25–26%, 30–37%, 47–65% and 47–67% of state land in those four rows, against table values of 23, 35, 61 and 64%.

Seed 14963991 in more detail, from `src/test/history-run/colonial-cultures.diagnostic.smoke.test.ts`, which writes `stats/colonial-cultures.json`. Rows from "settler majority" down cover colonies and former colonies together. All of this is recorded, not gated.

| Statistic | TL 4.66 | TL 5.64 | TL 6.2 | TL 7.08 | TL 7.8 |
|---|---:|---:|---:|---:|---:|
| Colony provinces | 1,452 | 1,671 | 1,542 | 589 | 127 |
| Former colony provinces | 0 | 2,636 | 3,463 | 7,460 | 7,644 |
| Provinces with a settler majority | 48% | 49% | 55% | 44% | 53% |
| Same, on land isolated 500 years or more | 51% | 60% | 66% | 49% | 57% |
| Same, on land never isolated | 0% | 8% | 14% | 12% | 22% |
| Forked cultures (all cultures) | 13 (695) | 11 (695) | 18 (700) | 40 (722) | 36 (717) |
| Native cultures left only as minorities | 11 | 34 | 48 | 52 | 100 |
| Settler-majority land with the colonizer's religion | 99% | 99% | 99% | 99% | 99% |
| Stage time | 11 ms | 24 ms | 21 ms | 10 ms | 12 ms |

`src/test/history-run/colonial-cultures.smoke.test.ts` checks the rules on small synthetic colonies.
