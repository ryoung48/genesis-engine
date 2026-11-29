# Government types

Each procedural realm has one government type. The catalog defines its family, succession, description and city profile. The government map uses a separate color for each type. Hover and the nation wiki show the type and its description. Earth imports use their four EU4 families and reform colors.

Code lives in `src/model/society/government` and `src/model/history/sim/nations/government`. For the rules after generation, see [government and succession](government-and-succession.md).

## Catalog

"Heir" below means `single_heir`.

| Type | Family | System | Line |
|---|---|---|---|
| chiefdom | tribal | heir, partitions | One chief rules; the realm is divided among the chief's children. |
| tribal_monarchy | tribal | heir, partitions | One house rules the tribes; the realm is divided among the ruler's children. |
| tribal_federation | tribal | election | Allied tribes share power and elect their leader. |
| native_council | tribal | election | A council leads and elects the next leader. |
| feudal_monarchy | monarchy | heir | Hereditary lords serve a crown that passes to a single heir. |
| elective_monarchy | monarchy | election | Great lords share power and elect the monarch. |
| absolute_monarchy | monarchy | heir | A monarch holds supreme authority and passes the crown to a single heir. |
| warlord_state | monarchy | appointment | A strongman rules by force until another is installed. |
| constitutional_monarchy | monarchy | heir | Law and parliament govern; the crown passes to a single heir. |
| semi_constitutional_monarchy | monarchy | heir | The monarch keeps real power under a constitution; the crown passes to a single heir. |
| democratic_city_state | republic | election | Citizens rule directly and elect their officers. |
| oligarchic_republic | republic | election | Leading houses rule and elect the head of state. |
| peasant_republic | republic | election | Free farmers rule themselves and elect their headman. |
| pirate_republic | republic | election | Crews rule a haven and elect their captain. |
| dynastic_signoria | republic | heir | One house dominates a former republic; power passes to a single heir. |
| confederal_republic | republic | election | Member states share power and their delegates elect the leadership. |
| presidential_republic | republic | election | An elected president governs. |
| parliamentary_republic | republic | election | Parliament governs through a leader it elects. |
| semi_presidential_republic | republic | election | An elected president shares power with a prime minister. |
| military_junta | republic | appointment | Officers rule and appoint the next leader. |
| dictatorial_rule | republic | appointment | One person rules alone until a successor is installed. |
| socialist_state | republic | appointment | One party rules and appoints the leader. |
| fascist_state | republic | appointment | A nationalist leader holds total power until a successor is installed. |
| theocracy | theocracy | appointment | Clergy rule and appoint the next head. |
| imperial_cult | theocracy | heir | A sacred ruler reigns; the throne passes to a single heir. |
| monastic_state | theocracy | appointment | A religious order rules and appoints its master. |
| trading_company | colonial | appointment | A chartered company rules and appoints the governor. |
| crown_colony | colonial | appointment | The home state rules directly and appoints the governor. |
| settler_colony | colonial | appointment | Settlers run local affairs under an appointed governor. |

Each city profile has an urban share `U` and a rank exponent `q`. The five added types use values adapted from the closest existing profile.

| New type | U | q | Taken from | Colour (RGB 0–1) |
|---|---:|---:|---|---|
| semi_constitutional_monarchy | 0.25 | 1.0 | constitutional_monarchy | 0.30, 0.55, 0.80 |
| democratic_city_state | 0.20 | 1.1 | oligarchic republic with one dominant city | 0.66, 0.90, 0.66 |
| semi_presidential_republic | 0.40 | 1.0 | presidential_republic | 0.16, 0.76, 0.60 |
| confederal_republic | 0.20 | 0.75 | oligarchic republic share with the rank exponent of a tribal federation | 0.06, 0.38, 0.30 |
| crown_colony | 0.30 | 1.3 | trading company with one dominant port | 0.75, 0.24, 0.16 |

Each new color uses the hue of its family.

## Shares by leading tech level

The tables use the generated world's leading tech level, the slider value. Each share is linearly interpolated between anchors and held flat outside the range. The family and type rows each sum to 100%.

The Earth import measurement uses `public/earth-history` as of 2026-11-28. At each year-end, it counts the government and reforms of every nation that owns a province, excluding rebels and nations with an active vassal or dependency tie to an existing overlord. The `native` category counts as tribal.

**Leading TL per year.** Years on the historical clock of [tech levels](../population/tech-levels.md#state-held-land-and-realm-sizes) use `TECH_LEVEL.leaderLevel` of that clock value. 1492, 1836, 1939 and 1975 are interpolated by year between their neighbours.

### Family shares

Percent of non-colonial realms

| Leading TL | Year | Tribal | Monarchy | Republic | Theocracy | Basis |
|---:|---|---:|---:|---:|---:|---|
| 1.33 | pre-Bronze | 100 | 0 | 0 | 0 | owner rule |
| 1.4 | 3000 BCE | 85 | 12 | 0 | 3 | judgment |
| 2.0 | 1000 BCE | 72 | 24 | 2 | 2 | judgment |
| 2.25 | 500 BCE | 68 | 19 | 11 | 2 | judgment, measured monarchy:republic ratio (62:36) |
| 2.5 | 2 | 73 | 24 | 2 | 1 | measured 75.8/24.2/0/0 of 368, plus missing gana-sanghas and temple states |
| 2.85 | 476 | 66 | 33 | 0.5 | 0.5 | measured 66.8/32.9/0/0.3 of 383 |
| 3.15 | 867 | 60 | 39 | 0.5 | 0.5 | measured 60.0/39.1/0.2/0.4 of 448 |
| 3.3 | 1066 | 51 | 43 | 2 | 4 | measured 51.1/43.2/1.6/3.9 of 511 |
| 4.21 | 1492 | 53 | 39 | 5 | 3 | measured 53.2/38.1/5.2/3.2 of 554 |
| 4.66 | 1701 | 55 | 36 | 6 | 3 | measured 55.5/35.5/5.6/3.2 of 375 |
| 5.64 | 1836 | 42 | 46 | 11 | 1 | measured 42.1/45.9/10.3/1.2 of 242 |
| 6.2 | 1914 | 8 | 58 | 32 | 2 | measured 8.4/57.8/31.3/2.4 of 83 |
| 7.08 | 1975 | 0 | 21 | 78 | 1 | measured 0/20.8/79.2/0 of 154, plus the Vatican |
| 7.8 | 2025 | 0 | 21 | 77 | 2 | counted from the modern list, below |

The import omits most tribes before 2 CE (3–50 nations), hence judgment there.

**The modern list** is Wikipedia's [countries by system of government](https://en.wikipedia.org/wiki/List_of_countries_by_system_of_government) (read 2026-11-28), 205 entries: 30 constitutional and 10 semi-constitutional monarchies, 4 absolute monarchies (the Vatican counted as theocracy), 3 theocracies (Vatican, Iran, Afghanistan) and 158 republics. Republics: 49 parliamentary plus 4 assembly-independent, 54 presidential, 31 semi-presidential, 7 one-party, 6 juntas, 1 directorial (as confederal), 6 provisional (2 each to parliamentary, presidential and semi-presidential).

### Colonial land

Percent of state-held provinces

| Leading TL | 4.21 | 4.66 | 5.93 | 6.2 | 6.56 | 7.08 | 7.8 |
|---|---:|---:|---:|---:|---:|---:|---:|
| Colonial | 0 | 10 | 17 | 43 | 35 | 1 | 0.5 |

5.93 (1876) and 6.2 (1914) are colonial area over 133.9 M km² from Supan and Hübner as tabulated in [Lenin, *Imperialism*, ch. 6](https://www.marxists.org/archive/lenin/works/1916/imp-hsc/ch06.htm) (23.4 and 57.5 M km²). The rest are judgment.

### Tribal types

Percent within each family

| Leading TL | chiefdom | tribal_monarchy | tribal_federation | native_council |
|---:|---:|---:|---:|---:|
| 2.5 | 39 | 23 | 3 | 35 |
| 3.15 | 28 | 31 | 2 | 39 |
| 4.21 | 24 | 33 | 4 | 39 |
| 4.66 | 24 | 34 | 4 | 38 |
| 5.64 | 36 | 37 | 1 | 26 |

Measured from tribal reforms: despotism, barbarian, Siberian, Polynesian tribe and chiefdom as chiefdom; tribal and Polynesian kingdoms, Gond and steppe horde as tribal_monarchy; federations; clan councils, settling tribes and stateless societies as native_council. Rare other reforms are spread to make 100.

### Monarchy types

Percent within each family

| Leading TL | feudal | elective | absolute | warlord | constitutional | semi_constitutional |
|---:|---:|---:|---:|---:|---:|---:|
| 1.4 | 0 | 35 | 60 | 5 | 0 | 0 |
| 2.0 | 0 | 25 | 70 | 5 | 0 | 0 |
| 2.5 | 29 | 5 | 61 | 5 | 0 | 0 |
| 2.85 | 55 | 8 | 32 | 5 | 0 | 0 |
| 3.15 | 66 | 10 | 18 | 6 | 0 | 0 |
| 3.3 | 68 | 12 | 14 | 6 | 0 | 0 |
| 4.21 | 60 | 10 | 24 | 6 | 0 | 0 |
| 4.66 | 45 | 5 | 45 | 3 | 2 | 0 |
| 5.64 | 35 | 2 | 45 | 3 | 7 | 8 |
| 6.2 | 12 | 1 | 27 | 5 | 30 | 25 |
| 7.08 | 3 | 3 | 27 | 3 | 48 | 16 |
| 7.8 | 0 | 0 | 9 | 0 | 68 | 23 |

- 7.8: the modern list (30, 10 and 4 of 44).
- 2.5–4.66: the feudal column and absolute follow the measured split between feudal-like reforms (feudalism, iqta, mandala, nayankara, salic, rajput, principalities, margraviates, marches, daimyo, sultanates) and autocracy: 31:66 at 2, 60:37 at 476, 74:21 at 867, 75:19 at 1066, 65:23 at 1492, 50:35 at 1701. The elective and warlord shares are judgment. Absolute also includes bureaucratic empires.
- Other rows: judgment.

### Republic types

Percent within each family

| Leading TL | democratic_city_state | oligarchic | peasant | pirate | signoria | confederal | presidential | parliamentary | semi_presidential | junta | dictatorial | socialist | fascist |
|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 2.0 | 30 | 65 | 0 | 0 | 0 | 5 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2.25 | 40 | 50 | 0 | 0 | 0 | 10 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2.5 | 15 | 70 | 0 | 0 | 0 | 15 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2.85 | 0 | 70 | 10 | 5 | 0 | 15 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 3.3 | 0 | 68 | 12 | 5 | 5 | 10 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 4.21 | 0 | 70 | 8 | 3 | 9 | 10 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 4.66 | 0 | 70 | 5 | 5 | 5 | 15 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 5.64 | 0 | 15 | 0 | 0 | 0 | 10 | 55 | 5 | 0 | 5 | 10 | 0 | 0 |
| 6.2 | 0 | 0 | 0 | 0 | 0 | 4 | 62 | 12 | 0 | 8 | 14 | 0 | 0 |
| 6.56 | 0 | 0 | 0 | 0 | 0 | 3 | 35 | 22 | 2 | 8 | 15 | 3 | 12 |
| 7.08 | 0 | 0 | 0 | 0 | 0 | 1 | 25 | 15 | 3 | 25 | 15 | 16 | 0 |
| 7.8 | 0 | 0 | 0 | 0 | 0 | 1 | 21 | 35 | 13 | 4 | 22 | 4 | 0 |

- 7.8: the modern list, which records constitutions. Personal rule is taken out of the presidential and semi-presidential counts: personalist regimes were 40% of dictatorships ([Kendall-Taylor and co-authors](https://cnas.org/publications/commentary/how-personalist-politics-is-changing-democracies), data to 2010), applied to 91 autocracies in the [V-Dem Democracy Report 2025](https://www.v-dem.net/documents/60/V-dem-dr__2025_lowres.pdf), giving 36 states. Judgment: all 36 are republics, taken from the two rows in proportion.
- Earlier rows: judgment. The import's reforms guide the medieval and early modern mix of city oligarchies, peasant communes, cantons and signorie. Fascist states appear only around 1919–1945.

### Theocracy and colonial types

Percent within each family

| Leading TL | theocracy | imperial_cult | monastic_state |
|---:|---:|---:|---:|
| 2.5 | 55 | 45 | 0 |
| 3.3 | 87 | 0 | 13 |
| 4.66 | 90 | 0 | 10 |
| 6.2 | 100 | 0 | 0 |

| Leading TL | trading_company | crown_colony | settler_colony |
|---:|---:|---:|---:|
| 4.21 | 0 | 100 | 0 |
| 4.66 | 30 | 50 | 20 |
| 5.64 | 15 | 60 | 25 |
| 6.2 | 3 | 85 | 12 |
| 7.8 | 0 | 60 | 40 |

Judgment: Iberian viceroyalties first, then chartered companies, then direct rule.

## Eligibility limits

| Limit | Value | Source |
|---|---|---|
| democratic_city_state, peasant_republic | at most 4 provinces | the previous `CITY_MAX_PROVINCES` and peasant republic bound |
| peasant_republic | capital habitability at least 0.3 | the previous assignment |
| pirate_republic | at most 3 provinces, capital water access at least 2 | the previous assignment |
| monastic_state | at most 9 provinces | today, 10 or more is a plain theocracy |
| tribal_federation, confederal_republic | at least 2 provinces | shared power needs two units |
| premodern republic and theocracy | at most 40 provinces | the previous `maxRepublicSize` and `maxTheocracySize` |
| premodern | TL below 5.0, using leading TL in the first pass and capital TL in the second | Industrial Revolution on the [descriptor scale](../population/tech-levels.md) |

## Assignment

Procedural nations are placed largest first and grow contiguously. When physical province areas are available, targets come from the historical country-count and area distributions scaled to state-held area, and growth stops when claimed physical area reaches the target. Province counts estimated from mean province area still guide seed selection and title-sized claims. Targets below 10 provinces receive the existing water-access preference for capital selection and frontier claims. Targets of 10 or more receive no water-access bonus in either step; they can still claim coastal land through habitability, available space and proximity. The cutoff reuses the placement algorithm's existing lower boundary for large-nation continent preference and the 10–24 province size bucket.

Seed placement uses a reproducible weighted draw over active, unclaimed provinces, preferring connected components that can accommodate the target size and falling back to smaller components only when none can. Placement scores determine selection probabilities rather than guaranteeing the highest-scoring location. Habitability's contribution to seed and frontier scores decreases linearly from full weight at 10 provinces to half weight at 50 provinces and above. The late-migration seed penalty follows the same size ramp, reaching a maximum of 17.5%. These reductions halve the previous large-nation biases so fertile, early-settled regions are less consistently consumed first. The continental preference is retained. Capitals must sit where at least half the people farm or herd at the start (`PLACEMENT_FRONTIER.capitalEligible`), and each candidate's score is multiplied by that farm-plus-herd share, so realms grow out of the most agrarian places. When a claimed title's seat is not eligible, the capital stays on the chosen seed province. Unclaimed pockets left after placement join a neighbouring realm only if that realm stays inside its realm-size bucket. When every neighbour would cross a bucket edge, the pocket founds its own realm if it has an eligible capital and otherwise joins the largest neighbouring realm, where a few extra provinces move the size profile least. Leftover land therefore rarely pushes small realms into the next bucket. Pockets with no eligible province and no neighbouring realm stay stateless. Realms may still hold foraging land.

### First pass

1. Allocate the colonial fraction of state-held provinces as a land budget. A potential colonizer has an ocean-coastal capital and at least eight provinces. Targets hold ocean coast and fall outside that candidate group. Each target goes to the closest eligible colonizer beyond 1.5 times the realm spread radius. A colony is assigned whole, so the last one can take the result over the budget.
2. Apportion non-colonial family shares to whole realms. Give tribal quotas to the latest-settled capitals and skip realms that actually gained colonies. Assign eligible theocracies in seed-shuffled order and eligible republics by capital water access. Monarchies take the remaining realms.
3. Apportion the types within each family. Fill eligible pirate, monastic, peasant and democratic city-state quotas first. Prefer capitals with habitability at least 0.5 for settler quotas. Each remaining realm takes the eligible type with the largest unfilled quota, or the largest eligible table share after those quotas run out. The seed plus 7919 determines shuffle order.

### Capital tech adjustment

The relative city pass uses first-pass governments to establish province development. After province tech is assigned, non-colonial, non-colonizer realms below capital tech 1.33 become tribal. Tribal realms at capital tech 4.0 or above become non-tribal. These thresholds are the Bronze Age and Renaissance on the [tech level scale](../population/tech-levels.md).

A colonial overlord's capital must have strictly higher tech than its colony's capital. If the existing overlord is tied or behind, the colony moves to the nearest eligible realm with higher capital tech under the same coastal, size, and distance rules. If none qualifies, the colony becomes independent and draws a non-colonial government before the final city pass.

A type introduced after its family's opening row requires at least the capital TL of its first positive share anchor. For example, constitutional monarchy requires 4.66, parliamentary republic requires 5.64, and fascist state requires 6.56. Types already present in the opening row have no additional type minimum. Colonial and colonizing realms also undergo the type check.

Match the lowest-tech tribal-bound violations with the highest-tech violations first. Where an opposite violation cannot trade types, use the highest-tech eligible tribal or lowest-tech eligible non-tribal partner in the middle tech range. Both types must fit the receiving capital and realm. Reroll any assignment still outside its limits, keeping its family where possible. Use the leading-TL shares among eligible types, then the capital-TL shares when the leading-TL weights are all zero. Final cities use the adjusted government and the same province tech. Heightmap imports that generate procedural realms use the first pass.
