# Government types

Each procedural realm has one government type. The catalog defines its family, succession, description and city profile. The government map uses a separate color for each type. Hover and the nation wiki show the type and its description. Earth imports use their four EU4 families and reform colors, plus a Colonial family for the `colonial_nation` and `chartered_company` reforms, whatever their base type. It is its own class in the planet wiki government distribution and is red on the government map: colonial nations are dark red and chartered companies light salmon, the same colours as the two procedural colony types.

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
| constitutional_monarchy | monarchy | heir | Law and parliament govern; the crown passes to a single heir. |
| semi_constitutional_monarchy | monarchy | heir | The monarch keeps real power under a constitution; the crown passes to a single heir. |
| oligarchic_republic | republic | election | Leading houses rule and elect the head of state. |
| dynastic_signoria | republic | heir | One house dominates a former republic; power passes to a single heir. |
| presidential_republic | republic | election | An elected president governs. |
| parliamentary_republic | republic | election | Parliament governs through a leader it elects. |
| semi_presidential_republic | republic | election | An elected president shares power with a prime minister. |
| military_junta | republic | appointment | Officers rule and appoint the next leader. |
| one_party_state | republic | appointment | One party rules and appoints the leader. |
| theocracy | theocracy | appointment | Clergy rule and appoint the next head. |
| imperial_cult | theocracy | heir | A sacred ruler reigns; the throne passes to a single heir. |
| monastic_state | theocracy | appointment | A religious order rules and appoints its master. |
| chartered_company | colonial | appointment | A chartered company rules and appoints the governor. |
| colonial_nation | colonial | appointment | An overseas colony ruled by a governor its overlord appoints. |

Each city profile has an urban share `U` and a rank exponent `q`. The three types below use values adapted from the closest existing profile.

| New type | U | q | Taken from | Colour (RGB 0–1) |
|---|---:|---:|---|---|
| semi_constitutional_monarchy | 0.25 | 1.0 | constitutional_monarchy | 0.30, 0.55, 0.80 |
| semi_presidential_republic | 0.40 | 1.0 | presidential_republic | 0.16, 0.76, 0.60 |
| colonial_nation | 0.30 | 1.3 | chartered company with one dominant port | 0.75, 0.24, 0.16 |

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

**The modern list** is Wikipedia's [countries by system of government](https://en.wikipedia.org/wiki/List_of_countries_by_system_of_government) (read 2026-11-28), 205 entries: 30 constitutional and 10 semi-constitutional monarchies, 4 absolute monarchies (the Vatican counted as theocracy), 3 theocracies (Vatican, Iran, Afghanistan) and 158 republics. Republics: 49 parliamentary plus 4 assembly-independent, 54 presidential, 31 semi-presidential, 7 one-party, 6 juntas, 1 directorial (as oligarchic), 6 provisional (2 each to parliamentary, presidential and semi-presidential).

### Colonial land

Percent of state-held land

| Leading TL | 3.3 | 4.21 | 4.4 | 4.66 | 5.64 | 5.93 | 6.2 | 6.56 | 7.08 | 7.8 |
|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Year | 1066 | 1492 | 1600 | 1701 | 1836 | 1876 | 1914 | 1939 | 1975 | 2025 |
| Colonial | 0 | 0.2 | 14 | 19 | 11 | 14 | 27 | 29 | 4 | 1 |

Measured from the [Earth data with colonies as separate tags](distribution-history.md#colonies-as-separate-tags): the area of owned, non-wasteland provinces held by a colony or chartered company, over all such area, on 1 January of the year (1.9.1701 and 28.7.1914 for those two). Procedural provinces are about equal in area, so area is the comparable measure. Self-governing dominions have their own tags and are not counted. The 1836 dip follows American independence. What colonies do to culture is in [colonial cultures](../population/colonial-cultures.md).

### Former colonial land

Independent realms whose capital was once a colony, in percent of state-held land, and the older states' part of that land.

| Leading TL | 4.66 | 5.64 | 5.93 | 6.2 | 6.56 | 7.08 | 7.8 |
|---:|---:|---:|---:|---:|---:|---:|---:|
| Year | 1701 | 1836 | 1876 | 1914 | 1939 | 1975 | 2025 |
| Former colonies | 0 | 23 | 30 | 35 | 35 | 61 | 64 |
| Of which Old World | | 4 | 3 | 5 | 7 | 44 | 46 |

Measured from the same data and dates by `python scripts/measure-eu4-colonies.py`: a realm counts whole when a colony or chartered company held its capital province at any earlier date, so the United States and Canada count with all their land. Self-governing dominions count here. The 1701 value is 0.2, rounded to 0.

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

| Leading TL | feudal | elective | absolute | constitutional | semi_constitutional |
|---:|---:|---:|---:|---:|---:|
| 1.4 | 5 | 35 | 60 | 0 | 0 |
| 2.0 | 5 | 25 | 70 | 0 | 0 |
| 2.5 | 34 | 5 | 61 | 0 | 0 |
| 2.85 | 60 | 8 | 32 | 0 | 0 |
| 3.15 | 72 | 10 | 18 | 0 | 0 |
| 3.3 | 74 | 12 | 14 | 0 | 0 |
| 4.21 | 66 | 10 | 24 | 0 | 0 |
| 4.66 | 48 | 5 | 45 | 2 | 0 |
| 5.64 | 38 | 2 | 45 | 7 | 8 |
| 6.2 | 17 | 1 | 27 | 30 | 25 |
| 7.08 | 6 | 3 | 27 | 48 | 16 |
| 7.8 | 0 | 0 | 9 | 68 | 23 |

- 7.8: the modern list (30, 10 and 4 of 44).
- 2.5–4.66: the feudal column and absolute follow the measured split between feudal-like reforms (feudalism, iqta, mandala, nayankara, salic, rajput, principalities, margraviates, marches, daimyo, sultanates) and autocracy: 31:66 at 2, 60:37 at 476, 74:21 at 867, 75:19 at 1066, 65:23 at 1492, 50:35 at 1701. The elective share is judgment. Absolute includes bureaucratic empires. The feudal column takes the former warlord share (3–6% in every row before 7.8), since a strongman ruling by force is a lord-led realm rather than a personal autocracy.
- Other rows: judgment.

### Republic types

Percent within each family

| Leading TL | oligarchic | signoria | presidential | parliamentary | semi_presidential | junta | one_party |
|---:|---:|---:|---:|---:|---:|---:|---:|
| 2.0 | 100 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2.25 | 100 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2.5 | 100 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2.85 | 100 | 0 | 0 | 0 | 0 | 0 | 0 |
| 3.3 | 95 | 5 | 0 | 0 | 0 | 0 | 0 |
| 4.21 | 91 | 9 | 0 | 0 | 0 | 0 | 0 |
| 4.66 | 95 | 5 | 0 | 0 | 0 | 0 | 0 |
| 5.64 | 15 | 0 | 69 | 6 | 0 | 10 | 0 |
| 6.2 | 0 | 0 | 73 | 13 | 0 | 14 | 0 |
| 6.56 | 0 | 0 | 46 | 22 | 2 | 15 | 15 |
| 7.08 | 0 | 0 | 41 | 15 | 3 | 25 | 16 |
| 7.8 | 0 | 0 | 32 | 35 | 13 | 16 | 4 |

- 7.8: the modern list, which records constitutions. Personal rule is taken out of the presidential and semi-presidential counts: personalist regimes were 40% of dictatorships ([Kendall-Taylor and co-authors](https://cnas.org/publications/commentary/how-personalist-politics-is-changing-democracies), data to 2010), applied to 91 autocracies in the [V-Dem Democracy Report 2025](https://www.v-dem.net/documents/60/V-dem-dr__2025_lowres.pdf), giving 36 states. Judgment: all 36 are republics, taken from the two rows in proportion.
- Earlier rows: judgment. The import's reforms guide the medieval and early modern mix of city oligarchies, cantons and signorie. One-party states, the [one-party state](https://en.wikipedia.org/wiki/One-party_state) type, appear from the interwar years, and the 1919–1945 fascist regimes are part of this share. The oligarchic column also takes the former peasant, pirate, democratic city-state and confederal shares, the nearest remaining republic type for each. The junta column also takes the former dictatorial shares, the nearest authoritarian type. The one-party column merges the former socialist and fascist shares.

### Theocracy and colonial types

Percent within each family

| Leading TL | theocracy | imperial_cult | monastic_state |
|---:|---:|---:|---:|
| 2.5 | 55 | 45 | 0 |
| 3.3 | 87 | 0 | 13 |
| 4.66 | 90 | 0 | 10 |
| 6.2 | 100 | 0 | 0 |

| Leading TL | chartered_company | colonial_nation |
|---:|---:|---:|
| 4.4 | 0 | 100 |
| 4.66 | 28 | 72 |
| 5.64 | 13 | 87 |
| 6.2 | 3 | 97 |
| 7.08 | 0 | 100 |

Measured as shares of colony nations, not of land, in the Earth data on the dates above. The Dutch East India Company is one nation. Procedural worlds and the Earth data use the same two colony types.

## Eligibility limits

| Limit | Value | Source |
|---|---|---|
| monastic_state | at most 9 provinces | today, 10 or more is a plain theocracy |
| chiefdom | at most 4 provinces | small realms are chiefdoms |
| native_council | at most 9 provinces | small frontier councils; the previous size bands |
| military_junta | at most 99 provinces | juntas are not the largest realms |
| absolute_monarchy | at least 20 provinces | the previous `ABSOLUTE_MIN_PROVINCES`; smaller realms fall back to elective or feudal |
| tribal_monarchy | at least 5 provinces | the previous hereditary tribal size band |
| tribal_federation | at least 10 provinces | the previous federation size band |
| premodern republic and theocracy | at most 40 provinces | the previous `maxRepublicSize` and `maxTheocracySize` |
| premodern | TL below 5.0, using leading TL in the first pass and capital TL in the second | Industrial Revolution on the [descriptor scale](../population/tech-levels.md) |

## Assignment

Procedural nations are placed largest first and grow contiguously. When physical province areas are available, targets come from the historical country-count and area distributions scaled to state-held area, and growth stops when claimed physical area reaches the target. Province counts estimated from mean province area still guide seed selection and title-sized claims. Targets below 10 provinces receive the existing water-access preference for capital selection and frontier claims. Targets of 10 or more receive no water-access bonus in either step; they can still claim coastal land through habitability, available space and proximity. The cutoff reuses the placement algorithm's existing lower boundary for large-nation continent preference and the 10–24 province size bucket.

Seed placement uses a reproducible weighted draw over active, unclaimed provinces, preferring connected components that can accommodate the target size and falling back to smaller components only when none can. Placement scores determine selection probabilities rather than guaranteeing the highest-scoring location. Habitability's contribution to seed and frontier scores decreases linearly from full weight at 10 provinces to half weight at 50 provinces and above. The late-migration seed penalty follows the same size ramp, reaching a maximum of 17.5%. These reductions halve the previous large-nation biases so fertile, early-settled regions are less consistently consumed first. The continental preference is retained. Capitals must sit where at least half the people farm or herd at the start (`PLACEMENT_FRONTIER.capitalEligible`), and each candidate's score is multiplied by that farm-plus-herd share, so realms grow out of the most agrarian places. When a claimed title's seat is not eligible, the capital stays on the chosen seed province. Unclaimed pockets left after placement join a neighbouring realm only if that realm stays inside its realm-size bucket. When every neighbour would cross a bucket edge, the pocket founds its own realm if it has an eligible capital and otherwise joins the largest neighbouring realm, where a few extra provinces move the size profile least. Leftover land therefore rarely pushes small realms into the next bucket. Pockets with no eligible province and no neighbouring realm stay stateless. Realms may hold foraging land up to the [forager limit](land-status-and-targets.md#forager-limit). A pocket that would take its new realm past the limit is shared out one province at a time, each to the neighbouring realm whose capital is nearest for that realm's size (distance over the square root of its provinces), and land that no neighbour has room for stays stateless.

### First pass

No colonies exist yet; they are chosen after province tech.

1. Apportion non-colonial family shares to whole realms. Draw the tribal quota by seeded weighted sampling without replacement. Choose the eligible theocracy-quota realms in seed-shuffled order and give them a provisional monarchy type from the monarchy shares, flagged pending (`pendingTheocracy`; theocracy is placed later, see below) and eligible republics by capital water access. Monarchies take the remaining realms.

   A realm's tribal weight is `0.198 + 0.55 × prior + 0.8 w² − 0.35 (1 − w)²`, at least 0.01. `w` is the rank of its capital's settlement wave among the candidates, from 0 (earliest) to 1 (latest); without settlement data the two `w` terms are dropped. The prior by province count is 0.72 for 1, 0.55 for 2–4, 0.28 for 5–9, 0.10 for 10–24, 0.03 for 25–49, 0.01 for 50–99 and 0 beyond. These are the tribal terms of the earlier late medieval size prior and settlement modifiers, so small and frontier realms are likelier to be tribal without a hard line between core and frontier. The weights decide who receives the quota, not how large it is.
2. Apportion the types within each family. Fill the eligible monastic quota first. Each remaining realm takes the eligible type with the largest unfilled quota, or the largest eligible table share after those quotas run out. The seed plus 7919 determines shuffle order.

### Theocracy placement

The first pass reserves the theocracy quota as pending realms; each holds a provisional monarchy type, and `settle`, the colonial pass and `fix` run on those types unchanged. The pending flag follows the realm (the nation index), not the type, and a pending realm that becomes a colony loses it. After religions and their holy sites exist (see [religions](../population/religions.md#religious-seats)), `GOVERNMENT.placeTheocracies` places the theocracies:

1. **Targets** are the sovereign, non-colonial realms whose capital is a spiritual head's seat, larger religion first (by province count), then the lower religion index. Temporal heads and plain holy sites are not targets.
2. **Pairing.** A target that is itself pending just becomes a theocracy. Otherwise the target must be no larger than the largest pending realm (the size cap, so theocracies never exceed the largest realm the table's random draw reserved) and eligible for a theocracy-family type, and it needs a pending realm of any size that could hold the target's current type (size limits, capital tech minimum and the tribal bounds, `allowsAnchoredType`). The pending realm closest in size is used, the smaller and then the lower nation index on ties. The two exchange types and the pending flag clears.
3. **Type.** The matched targets share the theocracy table (`theocracy`, `imperial_cult`, `monastic_state`) by apportioned quota, as in the first pass, respecting each type's size and tech limits.
4. **Leftovers.** A pending realm with no matching target keeps its provisional monarchy type.

The theocracy count is therefore the smaller of the table quota and the matched heads, every theocracy capital is a spiritual head's seat, and no other realm holds a theocracy type. Realm sizes and non-theocracy family counts are unchanged.

### Colonies

The relative city pass ignores government when it establishes province development (see [tech levels](../population/tech-levels.md#province-tech-level)). Colonies are chosen once, after province tech is assigned. The budget is the colonial share of state-held provinces. A potential colonizer is not tribal and has an ocean-coastal capital and at least eight provinces; every other realm, including every tribal one, is a possible target.

- **Coastal colonies:** a target that owns ocean coast goes to the closest candidate that has a strictly higher capital tech, a capital at least 1.5 times the realm spread radius away, and no shared land border with it. A coastal target with no such candidate is skipped.
- **Inland colonies:** a target without ocean coast can be colonized only while it shares a land border with a colony. It takes that colony's overlord, which must have a strictly higher capital tech than the target and no land border with it. It also takes the government type of the coastal colony its chain started from. Inland colonies count against the same budget and can extend further inland.

Land borders are read from adjacent land cells, so a narrow sea crossing is not one. Relative size does not matter. Colonies are assigned whole, so a budget can be exceeded by the last one. Coastal colonies then draw colonial types by the same quota rules.

#### Newest and older states

Realms are ranked by the year their capital's land came into routine contact with the origin's network, newest first, with its arrival year breaking ties. The newest realms are taken from the top of that ranking until they hold the share of state land that is new since 1066: `1 - held(TL 2.45) / held(start TL)`, from the [state-held curve](../population/tech-levels.md#state-held-land-and-realm-sizes). All other realms are older. Migration timing separates new state land from old well, but not from land that stays stateless, so it only ranks realms that already exist.

The budget is split between the two groups. Every step colonizes the first realm that is eligible and still has budget: newest realms in ranking order, then older realms in a fixed shuffled order. An inland realm therefore gets its turn as soon as a neighbour is colonized. A share that a group cannot fill stays empty.

| Leading TL | Older states' share of the colonial budget % |
|---:|---:|
| 4.21 | 20 |
| 4.66 | 30 |
| 5.64 | 72 |
| 6.2 | 97 |

The Earth data's Old World share of newly colonised provinces, counting each province's first colonisation: 20% before 1650, 30% for 1650-1759, 72% for 1760-1869 and 97% from 1870. The colony boundaries behind these tables are estimates.

#### Former colonies

Independent realms that were once colonies are chosen in the same step, right after the live colonies, which they never change. `COLONIAL.assignColonialRelations` writes their colonizer to `formerColonizer`. They are ordinary realms: they keep the government they already had, have no overlord and start with no tie to their colonizer. Only their [cultures](../population/colonial-cultures.md) and religion remember the settlers.

The budget is the [former colonial share](#former-colonial-land), split between newest and older states by its Old World row. Ranking, coastal and inland rules are those of live colonies, with these differences:

- **Colonizers** are the potential colonizers among the older states. A former colony never has colonies or former colonies of its own.
- **Targets** are all other realms, including large ones that could have been colonizers. Live colonies, their overlords and tribal realms are left out.
- **Tech.** A realm on the newest land may be as advanced as its old colonizer or more, as the United States is. Older states must still have the lower capital tech.
- **Borders.** A former colony may not share a land border with its own colonizer, but may border other colonizers.

A share that a group cannot fill stays empty.

### Capital tech adjustment

Before colonies are chosen, realms below capital tech 1.33 become tribal and tribal realms at capital tech 4.0 or above become non-tribal. Non-colonial governments do not change after this, so a tribal realm never has colonies. After colonies are chosen, only colonies get new governments. These thresholds are the Bronze Age and Renaissance on the [tech level scale](../population/tech-levels.md).

As the last step of this adjustment, every tribal realm with more than 125 provinces becomes a `tribal_federation`; a realm with exactly 125 keeps its type.

A type introduced after its family's opening row requires at least the capital TL of its first positive share anchor. For example, constitutional monarchy requires 4.66, parliamentary republic requires 5.64, and one-party state requires 6.56. Types already present in the opening row have no additional type minimum. Colonial and colonizing realms also undergo the type check. Colonies skip the capital tech minimum, so their types follow the leading-TL colonial table, though size and family limits still apply.

Match the lowest-tech tribal-bound violations with the highest-tech violations first. Where an opposite violation cannot trade types, use the highest-tech eligible tribal or lowest-tech eligible non-tribal partner in the middle tech range. Both types must fit the receiving capital and realm. Reroll any assignment still outside its limits. The family is drawn by weight from the capital-TL family shares among families the capital can hold, so a low-tech capital is not kept in its old family. Only families and types with a positive leading-TL share are eligible, so a type with zero weight at the leading TL, such as oligarchic republic at TL 6.2, is never a fallback. Within the drawn family the type is drawn by the leading-TL shares among eligible types. Final cities use the adjusted government and the same province tech. Heightmap imports that generate procedural realms use the first pass only, so they have no colonies.
