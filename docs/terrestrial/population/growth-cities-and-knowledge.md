# Population growth, cities, knowledge and development

Scope: `:history`.

Population counts aggregate residents; the only individual the simulation tracks is each realm's [ruler](../politics/rulers-and-dynasties.md). Cities, knowledge and development share the census update and feedback loop; [economic output and taxation](output-and-taxation.md) consumes their values.

This document describes the current historical simulation. Population is a headcount split into rural and urban residents. Knowledge is a continuous province value. Development is a local 0–1 style settlement and infrastructure value, not a population count or an EU4 development total. Urbanization is the assignment and gradual movement of residents into ranked towns and cities.

The main implementations are `src/model/society/population/`, `src/model/society/urbanization/`, `src/model/history/sim/engine/knowledge/`, `src/model/history/sim/engine/events/population/`, and `src/model/history/sim/engine/economy/`.

## How a new world starts

World generation first gives each province a habitability score from climate, vegetation, terrain, water access, and a seeded random variation. Physical region area enters the **worldwide population target**: the model weights habitability by region area over settled land and scales the [tech level](tech-levels.md#world-population)'s world population by the resulting settled habitability score. The default tech level 2.35 gives 284 million people before that scaling. Provinces then receive shares of the total according to habitability and their place in the [migration arrival field](migration-and-settlement.md); land nobody has reached by the start year is uninhabited and unpopulated. When settlers arrive later in a run, the new province takes rural population from its predecessor, split by habitability, and the predecessor's knowledge, so population is conserved. Province area is not a direct multiplier on each province's assigned headcount.

The generated world calculates its initial urban population and development map once, with `URBANIZATION.computeUrbanization`, from its government types, settlements, province adjacency and each realm's [tech level](tech-levels.md#urban-share-and-city-size): the realm's urban share and city cap come from its population-weighted TL, with government shifting it around the world mean. A procedural history starts from that same result rather than calculating its own: each non-desolate province begins with the generated urban population, the remainder of its generated population as rural, and the generated development. Routes, settlement markers and the history engine therefore agree on which provinces are urban at the start. Rural population is then reduced by military initialisation, so the history state's starting total need not equal the generated population total. History initialisation recalculates the same tech-level result, so the two agree in every start year.

Starting knowledge follows a year baseline for the default late medieval history: 0.42 in 867, 1 in 1300, 1.44 in 1500, and 2.38 in 1800, with interpolation between those years. Other generated eras use their era baseline when no explicit start year is given. The start is a spin-up, not a formula: every non-desolate province begins at the preceding era's baseline (`era baseline − 1`, 0 for late medieval), then the yearly knowledge rule below runs in ten-year steps with development, population and borders held at their starting values. The step that would pass the start baseline is applied as a fraction, so the population-weighted world mean lands exactly on the baseline. The 867 start takes about 630 years of spin-up, spreading realms from about 0.05 to 0.62 (tribal realms average about 0.34, monarchies about 0.46). The start consumes no random numbers; a world with no population gets a uniform baseline. `initial.spinUp` in the history report records the origin and years. The first knowledge-driven development floor applies at the following census, after knowledge has been initialized.

## Annual update order

The history engine schedules a census one year after initialization and schedules the next one each time a census runs. Each census performs these steps in order:

1. Advance knowledge from the previous knowledge and development values.
2. Grow rural and urban population by the same local, knowledge-dependent annual rate.
3. Recalculate each realm's city targets and move population between rural and urban pools toward them.
4. Recalculate each province's development target and move its current development partway toward that target.

The growth and knowledge steps multiply their rates by the elapsed fraction of a year. The city adjustment limit also uses that fraction. Development's 10% rise and 5% fall are applied per census. Battle losses can additionally reduce rural population between censuses.

## Population growth

The annual growth rate is interpolated from local knowledge:

| Knowledge | Annual population growth |
| ---: | ---: |
| 0 | 0.08% |
| 1 | 0.10% |
| 2 | 0.25% |
| 2.5 | 0.40% |
| 3 | 0.80% |
| 3.5 | 1.00% |
| 4 | 0.50% |

Values outside the table use the nearest endpoint rate. For a one-year census, each province's rural and urban populations are multiplied by `1 + growthRate(knowledge)`. Growth is calculated before people move between rural and urban pools. The census has no explicit food, land, or carrying-capacity term that reduces this rate as population rises. Military casualties subtract from rural population separately.

## Urbanization and city sizes

A realm's urban target follows the [city profile](../politics/government-types.md#city-profiles) for its government form and authority. A released realm uses the profile it inherits from its former sovereign.

Each sovereign realm has a government profile with an urban share `U` and a city-rank exponent `q`. For example, `U` is 1.5% for a chiefdom, 5% for a feudal monarchy, 12% for an absolute monarchy, and 20% for an oligarchic republic. At censuses the realm's target urban share is `min(85%, U × urbanFactor(realm knowledge) / urbanFactor(era baseline))`; world generation uses the tech-level share instead. The urban factor is 0.7 at knowledge 0, 1 at 1, 1.1 at 2, 1.6 at 3, and 4 at 4. Realm knowledge is the population-weighted mean of its provinces' knowledge.

| Government | Urban share `U` | City-rank exponent `q` |
|---|---:|---:|
| Semi-constitutional monarchy | 25% | 1.0 |
| Democratic city-state | 20% | 1.1 |
| Semi-presidential republic | 40% | 1.0 |
| Confederal republic | 20% | 0.75 |
| Crown colony | 30% | 1.3 |

The model distributes the target urban population among ranked cities. Rank one is the sovereign seat; other titled seats follow, then provinces are ordered by habitability. `q` controls how strongly the population concentrates in the highest ranks. Candidate cities below 5,000 people are dropped, and the list cannot exceed the realm's province count. Each city's size is limited by knowledge, total realm population, and rank. The city-size base rises from 350,000 at knowledge 1 to 5 million at knowledge 4; small realms receive a lower cap. Population that exceeds these caps may be redistributed into towns below 25,000 people.

The same city-target function (`URBANIZATION.cityTargets`, including the knowledge-based size cap and redistribution) is used at world generation and at every census. At initialization, provinces jump directly to their city targets. At later censuses, urban population moves by at most 10% of the gap to the target and at most 3% of the greater of its current urban population or 1,000 per year. The realm's rural population is scaled in the opposite direction to account for those migrants. Thus urbanization can rise or fall without treating every urban resident as a new person.

Urban population sets [road-network membership](../mechanics/road-network.md) on ten-year batches, with a 70% release threshold and two-batch dwell; route endpoints keep settlement markers and labels even below `townMin`.

## Knowledge growth and diffusion

Knowledge grows through a province's own development and contact with more knowledgeable neighbors:

`new knowledge = old knowledge + (own advance + strongest neighbor pull) × years elapsed`

Own advance is a knowledge-dependent rate multiplied by current development: 0.18% per year at knowledge 0, 0.36% at 0.5 and 0.6% from knowledge 1 upward, interpolated. The rate shrinks linearly as the province's lead over the population-weighted knowledge of realm-held land grows, and stops at a lead of 0.45 to 2 (larger as that level rises). Stateless land is left out of this reference: it has no cities, so it sits near the 0.05 development floor and advances mostly by neighbour pull. Counting it (a third of the 867 population, at about 0.2) held the reference about 0.1 below realm-held land and slowed every realm above it.

Below knowledge 1 these rates are 1.2 times the earlier table, measured on seed 14963991 with a 204,000-point world: with the realm-held reference alone the world mean reached 1.26 by 1517 against the year baseline's 1.49, while 1.2 times kept it within about 0.06 of the baseline to 1667. Above knowledge 1 the rate stays flat. Knowledge, development and own advance reinforce each other, so a rising rate ran away after 1667: the world mean reached 2.83 in 1800 against the baseline's 2.38, leaders 3.67, and their industrial-era field-army knee produced a 1.7 million army. With the flat rate the world mean is 2.33 in 1767 and 2.49 in 1800. Neighbor pull uses only neighbors with higher knowledge: 4% of the gap for a neighbor in the same sovereign realm, or 1.5% across a sovereign border. Only the strongest neighbor pull is used, and all provinces read the previous knowledge values before the new values are committed.

An isolated low-development realm with no more knowledgeable neighbour advances very slowly and can fall behind the world without limit.

Knowledge also affects population growth, the urban share and city-size cap, and the minimum development target. It can therefore raise development indirectly even where no large city appears.

## Development

An urban population of 0 / 1,000 / 5,000 / 20,000 / 100,000 / 1 million corresponds to local development of 0 / 0.05 / 0.10 / 0.25 / 0.65 / 0.95. Intermediate values are interpolated, and values outside the table use its endpoints. A province with no town has no local development; there is no 0.05 baseline.

Cities spread some development into neighboring provinces. A same-realm hop retains 75% of the incoming value; a hop across a sovereign border retains 65%. A destination marked with river access multiplies that retained value by 1.1. Spreading stops below 0.01 or after 20 hops. Only cities above the era's city threshold seed this spread: 8,000 urban residents in the late medieval era, 12,000 in early modern, and 20,000 in industrial. The province's own urban population contributes even if it is below that threshold.

Knowledge supplies a further floor: 0.05 at knowledge 1, 0.10 at 2, 0.25 at 3, and 0.45 at 4, with interpolation. The development target is the highest of local urban development, city-spread development, and this floor. At each census, current development closes 10% of a positive gap to the target or 5% of a negative gap. The initial development, calculated at generation, is set directly from cities, before the knowledge floor is applied.

**Spread calibration note (2026-11-21).** A faster-decay sweep (50% / 40% per hop, 8 hops, no floor) was tried to match EU5's near-empty development map and reverted: it left 65% of land under 0.05 and a land median of 0.011, against 0.052 for the current 75% / 65%, 20 hops, 0.05 floor.

The report's `development` block records these bands. No EU5 development numbers are on hand to fit to, so the setting matches the shape rather than the values. The people-to-development curve without its floor also feeds history's census development, where the knowledge floor still applies.

Development is therefore an **intensity** associated with settlement, nearby cities, and knowledge. The current live value is not multiplied by province area. A larger province does not automatically have more development points than a smaller province with the same local value. Any future conversion into area-total units, such as EU4-style province development, is a separate calculation.

## Knowledge map

In Society → Development, select Knowledge in the map controls. The map uses a relative yellow-to-purple scale for each selected frame: the lowest knowledge among non-desolate provinces is yellow and the highest is purple. Desolate provinces are excluded from the range. When all values are equal, they use the palette's midpoint. Colors show relative standing within a year rather than absolute progress between years. Hovering a province shows its actual knowledge to two decimal places. Annual census snapshots retain knowledge alongside population and development, so scrubbing the timeline displays knowledge for the selected year. This mode is available for procedural histories; Earth imports have no simulated knowledge.

## Economic output

See [output and taxation](output-and-taxation.md) for productivity, tax extraction, state maintenance and the worked treasury example.

## Main feedback loop

`knowledge → population growth and urban targets → urban residents and cities → development → knowledge's own advance and economic output`

This loop has delays: knowledge and population update at the census, urban populations move toward targets gradually, and development moves toward its target gradually. Knowledge can spread across borders even when city-driven development spreads more weakly there.
