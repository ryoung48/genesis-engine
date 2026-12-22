# Colonial cultures

Scope: `:history`. At world generation, right after [colonies are assigned](../politics/government-types.md#colonial-land), `COLONIAL_CULTURE.settle` (`src/model/history/sim/culture/colonial`) works out how many settlers each colony province holds and which culture they carry. It overlays the native layers described in [cultures and languages](cultures-and-languages.md). Earth imports and worlds without colonies are unchanged, and nothing spreads or assimilates after the start.

Settlers become the majority almost only where the natives were long isolated from the colonizers' diseases, the New World case. Colonies in long contact with the colonizers, the Old World case, keep a native majority. Isolation decides this, not climate alone: Algeria and South Africa had a temperate climate and kept native majorities.

## Settler share

For province `p` in colony nation `n` of colonizer `c`:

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

`distanceKm` is the shortest path over province seeds from the colonizer's ocean-coastal colony provinces, through its colonies only, so inland colonies are settled through the coast. Procedural provinces are about equal in area, so population stands for density. Native collapse enters only this share: population counts do not change.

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

- **Settler majority** (share above 0.5): the settlers' culture becomes the main one, and the native culture becomes the secondary with weight `1 − share`.
- **Settler minority**: the native culture stays, and the settlers' culture becomes the secondary with weight `share`. It replaces any border-bleed stripe.

Provinces outside colonies keep their culture and stripes. A native culture whose seed province was settled moves its seed to its most populous remaining province. A native culture can lose every province as main culture and live on only as a minority.

**Religion.** Religions are [placed](religions.md) over the native cultures. Settler-majority provinces then take the religion of the colonizer's capital, including where most people still forage: the settlers bring their faith with them rather than convert anyone. The one exception is that a religion keeps the province it was born in, so none disappears. In the measured worlds 99% of settler-majority land holds the colonizer's religion. Natives in minority-settler provinces are not converted.

## Measurements

Seed 14963991 on the 204k-point world, from `src/test/history-run/colonial-cultures.diagnostic.smoke.test.ts`, which writes `stats/colonial-cultures.json`. These are recorded, not gated.

| Statistic | TL 4.66 | TL 6.2 |
|---|---:|---:|
| Colony provinces (share of state land) | 2,080 (28%) | 3,673 (32%) |
| Provinces with a settler majority | 58% | 59% |
| Same, on land isolated 500 years or more | 59% | 66% |
| Same, on land never isolated | 7% | 10% |
| Median settler share on land never isolated | 19% | 5% |
| Forked cultures (all cultures) | 4 (687) | 7 (689) |
| Native cultures left only as minorities | 25 | 58 |
| Stage time | 19 ms | 21 ms |

`src/test/history-run/colonial-cultures.smoke.test.ts` checks the rules on small synthetic colonies.
