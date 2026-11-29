# Government axes and assignment

Each procedural realm has a form, an authority and a succession value. The three values are packed into a byte in the province column and recorded as a `form/authority/succession` key. For succession and government inheritance during history, see [government and succession](government-and-succession.md).

| Axis | Values |
|---|---|
| Form | Tribal, Monarchy, Republic, Theocracy, Colonial |
| Authority | Autocratic, Assembly, Oligarchic, Confederate |
| Succession | Partition, Single heir, Elected, Appointment |

Confederate authority requires at least two provinces.

Hover and the nation wiki show one government line, for example `Monarchy (Oligarchic, Single heir)`. On the government map, tribal, monarchy, republic, theocracy and colonial use orange, blue, green, purple and red respectively. Authority controls lightness and succession controls saturation. Earth imports retain their four EU4 families and reform labels with palettes drawn from the corresponding form hues.

## City profiles

Each form and authority combination supplies an urban share `U` and a rank exponent `q`. Succession has no effect on the profile.

| Form | Autocratic | Assembly | Oligarchic | Confederate |
|---|---|---|---|---|
| Tribal | .015/.9 | .015/.8 | .015/.8 | .03/.75 |
| Monarchy | .12/1.2 | .25/1 | .05/.85 | .07/.8 |
| Republic | .3/1.3 | .4/.9 | .2/1.1 | .2/1.1 |
| Theocracy | .1/1.3 | .08/1.2 | .08/1.2 | .06/1.3 |
| Colonial | .3/1.3 | .15/1 | .3/1.3 | .15/1 |

## Shares by leading tech level

Tables use the leading tech level shown on the generator slider. Interpolate each column linearly between anchors and use the nearest endpoint outside the range.

**Form, % of non-colonial realms**

| Leading TL | Year | Tribal | Monarchy | Republic | Theocracy |
|---|---|---:|---:|---:|---:|
| 1.33 | pre-Bronze | 100 | 0 | 0 | 0 |
| 1.4 | 3000 BCE | 80 | 15 | 0 | 5 |
| 2.0 | 1000 BCE | 65 | 28 | 4 | 3 |
| 2.25 | 500 BCE | 60 | 22 | 16 | 2 |
| 2.5 | 2 | 72 | 24 | 3 | 1 |
| 2.85 | 476 | 67 | 32 | 0.5 | 0.5 |
| 3.15 | 867 | 58 | 41 | 0.5 | 0.5 |
| 3.3 | 1066 | 48 | 46 | 2 | 4 |
| 4.66 | 1701 | 51 | 40 | 6 | 3 |
| 6.2 | 1914 | 5 | 52 | 42 | 1 |
| 7.8 | 2025 | 0 | 20 | 79 | 1 |

- **2 to 1701, and 2025:** realm-count shares measured on the Earth import (`public/earth-history`, 2026-11-28), rounded. Measured tribal+native/monarchy/republic/theocracy: 2: 72.7/27/0/0.3; 476: 67.3/32.6/0/0; 867: 58.3/41/0.2/0.4; 1066: 47.9/46.5/1.8/3.8; 1701: 51.2/40/5.5/3.3; 2025: 0/20.3/78.6/1. The 2 CE row adds 3% republic and 1% theocracy for gana-sanghas and temple states the import codes as tribal.
- **3000 to 500 BCE:** judgment. The import has 1–50 polities there and omits most tribes. 500 BCE keeps its measured republic-to-monarchy ratio.
- **1914:** judgment. The import's 66% monarchy counts Indian princely states, which are colonial here.
- **Leading TL per year:** for the years in the historical-profile clock of [tech levels](../docs/terrestrial/population/tech-levels.md#state-held-land-and-realm-sizes), `TECH_LEVEL.leaderLevel` of that year's clock value; other years (1492, 1776, 1876, 1975) are interpolated linearly by year between their neighbours.

**Colonial, % of state-held provinces, chosen after province tech**

| Leading TL | 4.3 | 4.66 | 5.9 | 6.2 | 7.8 |
|---|---:|---:|---:|---:|---:|
| Colonial | 0 | 10 | 18 | 43 | 0.5 |

5.9 (1876) and 6.2 (1914) come from Supan and Hübner as tabulated in [Lenin, *Imperialism*, ch. 6](https://www.marxists.org/archive/lenin/works/1916/imp-hsc/ch06.htm): colonial area over world area 133.9 M km², excluding Russia's contiguous holdings (23.4 and 57.5 M km²). The rest are judgment; 4.3 is the 1492 level, before ocean empires.

**Authority, % within form** (autocratic/assembly/oligarchic/confederate)

| Leading TL | Monarchy | Republic |
|---|---|---|
| 1.4 | 60/0/35/5 | — |
| 2.0 | 45/0/50/5 | 5/35/55/5 |
| 2.25 | 55/2/38/5 | 15/40/40/5 |
| 2.5 | 65/0/32/3 | 5/30/60/5 |
| 2.85 | 45/0/50/5 | 10/20/65/5 |
| 3.15 | 30/0/65/5 | 10/20/65/5 |
| 3.3 | 25/1/69/5 | 10/20/65/5 |
| 4.66 | 60/8/27/5 | 5/10/80/5 |
| 6.2 | 35/45/18/2 | 30/45/22/3 |
| 7.8 | 18/72/5/5 | 44/45/10/1 |

| Form | Leading TL | Mix |
|---|---|---|
| tribal | all | 20/20/15/45 |
| theocracy | all | 55/5/37/3 |
| colonial | ≤ 4.66 | 40/20/35/5 |
| colonial | 5.9–6.2 | 40/15/40/5 |
| colonial | 7.8 | 20/75/0/5 |

Confederate republics are capped at 5% at every tech anchor. Any excess from the earlier table goes to oligarchic republics. Tribal confederate and oligarchic authority use 45% and 15%, respectively. Theocratic assembly and colonial confederate each use 5% as a small share at all tech levels. Theocrats draw that share from oligarchic authority. Colonies draw it from the largest authority in each row.

Below 2.0 the republic column uses the 2.0 row. Judgment, following the dominant political organisation of each date (bureaucratic empires at 2, feudal rule through great lords 476–1066, absolutism at 1701, constitutional monarchy from 1914, indirect colonial rule 1876–1914). Tribal councils are common, following Ahmed and Stasavage, [*Origins of Early Democracy*](https://doi.org/10.1017/S0003055419000741). Check: at 7.8 the assembly share of all realms is about 50%, against 87 democracies of 179 states in the [V-Dem Democracy Report 2026](https://www.v-dem.net/documents/75/V-Dem_Institute_Democracy_Report_2026_lowres.pdf).

**Succession, % within each form and authority** (partition / single heir / elected / appointment)

| Form | autocratic | assembly | oligarchic | confederate |
|---|---|---|---|---|
| tribal | 90/0/0/10 | 40/0/60/0 | (2875/45)/0/(1625/45)/0 | 30/0/70/0 |
| monarchy | 0/95/0/5 | 0/95/5/0 | by TL | 0/30/70/0 |
| republic | 0/10/0/90 | 0/0/100/0 | 0/0/100/0 | 0/0/100/0 |
| theocracy | 0/15/0/85 | 0/0/0/100 | 0/0/0/100 | 0/10/0/90 |
| colonial | 0/0/0/100 | 0/0/0/100 | 0/0/0/100 | 0/0/0/100 |

| Oligarchic monarchy, leading TL | 1.4 | 2.0 | 2.25 | 2.5 | 2.85 | 3.15 | 3.3 | 4.66 | 6.2 | 7.8 |
|---|---|---|---|---|---|---|---|---|---|---|
| Single heir % | 69 | 77 | 74 | 78 | 82 | 85 | 86 | 78 | 70 | 50 |
| Elected % | 31 | 23 | 26 | 22 | 18 | 15 | 14 | 22 | 30 | 50 |

These succession weights carry forward the earlier choices within each authority. The tribal oligarchic row blends the former 20% oligarchic group (50% partition) and 25% fragmented group (75% partition). The current authority mix implies about 49% tribal partition succession. The [Ethnographic Atlas, EA072](https://d-place.org/parameters/EA072) provides inheritance context (509 of 828 societies with hereditary succession), a broader category than partition. Colonial appointment matches the current catalog. The by-TL monarchy row keeps the earlier blend of elected-council and formerly fragmented shares. Other weights carry forward the previous proposal's judgment for each form and authority.

## Eligibility limits

In worlds below leading TL 5.0, a theocracy or a republic with assembly or oligarchic authority can hold at most 40 provinces. The repair uses the capital's TL for this check. Confederate governments require at least two provinces.

## Assignment

Procedural nations are placed largest first and grow contiguously. When physical province areas are available, targets come from the historical country-count and area distributions scaled to state-held area, and growth stops when claimed physical area reaches the target. Province counts estimated from mean province area still guide seed selection and title-sized claims. Targets below 10 provinces receive the existing water-access preference for capital selection and frontier claims. Targets of 10 or more receive no water-access bonus in either step; they can still claim coastal land through habitability, available space and proximity. The cutoff reuses the placement algorithm's existing lower boundary for large-nation continent preference and the 10–24 province size bucket.

Seed placement uses a reproducible weighted draw over active, unclaimed provinces, preferring connected components that can accommodate the target size and falling back to smaller components only when none can. Placement scores determine selection probabilities rather than guaranteeing the highest-scoring location. Habitability's contribution to seed and frontier scores decreases linearly from full weight at 10 provinces to half weight at 50 provinces and above. The late-migration seed penalty follows the same size ramp, reaching a maximum of 17.5%. These reductions halve the previous large-nation biases so fertile, early-settled regions are less consistently consumed first. The continental preference is retained. Capitals must sit where at least half the people farm or herd at the start (`PLACEMENT_FRONTIER.capitalEligible`), and each candidate's score is multiplied by that farm-plus-herd share, so realms grow out of the most agrarian places. When a claimed title's seat is not eligible, the capital stays on the chosen seed province. Unclaimed pockets left after placement join a neighbouring realm only if that realm stays inside its realm-size bucket. When every neighbour would cross a bucket edge, the pocket founds its own realm if it has an eligible capital and otherwise joins the largest neighbouring realm, where a few extra provinces move the size profile least. Leftover land therefore rarely pushes small realms into the next bucket. Pockets with no eligible province and no neighbouring realm stay stateless. Realms may still hold foraging land.

### First pass

No colonies exist yet; they are chosen in the second pass.

1. Apportion the non-colonial form shares over every realm, since none is a colony yet. Draw the tribal quota by seeded weighted sampling without replacement. Assign eligible theocracies in seeded shuffle order and republics by capital water access. Monarchies take the remaining realms.

   A realm's tribal weight is `0.198 + 0.55 × prior + 0.8 w² − 0.35 (1 − w)²`, at least 0.01. `w` is the rank of its capital's settlement wave among the candidates, from 0 (earliest) to 1 (latest); without settlement data the two `w` terms are dropped. The prior by province count is 0.72 for 1, 0.55 for 2–4, 0.28 for 5–9, 0.10 for 10–24, 0.03 for 25–49, 0.01 for 50–99 and 0 beyond. These are the tribal terms of the earlier late medieval size prior and settlement modifiers, so small and frontier realms are likelier to be tribal without a hard line between core and frontier. The weights decide who receives the quota, not how large it is. The earlier ranking by settlement wave alone put every tribe on the frontier side of one cut.
2. Apportion each form's authority shares. In seeded shuffle order, assign each realm the largest eligible remaining authority quota. If every eligible quota is filled, use the largest eligible share.
3. Apportion succession within each form and authority.

### Colonies

The relative city pass ignores government when it establishes province development (see [tech levels](../population/tech-levels.md#province-tech-level)). Colonies are chosen once, after province tech is assigned. The budget is the colonial share of state-held provinces. A potential colonizer has an ocean-coastal capital and at least eight provinces. A target owns ocean coast and falls outside the candidate group. It goes to the closest candidate that has a strictly higher capital tech and a capital at least 1.5 times the realm spread radius away, and that shares no land border with it. Land borders are read from adjacent land cells, so a narrow sea crossing is not one. A target with no such candidate is skipped and the next one is tried. Colonies are assigned whole, so the budget can be exceeded by the last colony. Colonies then draw colonial authority and succession from the tables by the same quota rules.

Relative size does not matter: a colony may be larger than its overlord. The tech rule applies at selection, so no colony is released afterwards. An earlier version chose colonies before province tech existed and released those whose overlord was not ahead; a few very large colonies made up most of the share, so releasing them left 7% of provinces colonial against a 43% target at leading tech 6.2.

### Capital tech adjustment

After colonies are chosen, an independent realm below capital tech 1.33 becomes tribal unless it holds colonies. Tribal realms at capital tech 4.0 or above become non-tribal, and so do tribal colonizers. The limits correspond to the Bronze Age and Renaissance on the [tech level scale](../population/tech-levels.md).

The repair first exchanges entire government codes between compatible realms. Low-tech violations are processed from lowest tech upward and high-tech violations from highest tech downward. If no opposite violation can trade, the repair seeks a compatible realm between the two tribal thresholds. If a swap cannot repair the assignment, reroll, keeping the form where possible. Rerolls use the leading-tech weights, then capital-tech weights if the eligible leading-tech shares are zero. The premodern size limit uses capital tech in this pass.

The final city pass uses the repaired government and the same province tech. Heightmap imports with procedural realms use the first pass only, so they have no colonies.
