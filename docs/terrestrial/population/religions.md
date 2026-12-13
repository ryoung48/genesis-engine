# Religions

Scope: `:history`. Religion type is fixed at world generation and informs doctrine generation and the religious gender preference used to constrain culture gender systems.

## Placement and types

Religions partition the culture adjacency graph, targeting six active cultures per religion. Families partition the religion adjacency graph, targeting three active religions per family. These partitions do not depend on the gender preference.

Every family has one type. All its religions share that type. Its source is the province with the largest urban population in the family at the start date. When the family has no urban population, the generator follows the family's seed religion to its seed culture and then to that culture's seed province. A populated source where more than half the residents forage at the start date always produces an Animistic family. Foraging is the complement of farming plus herding.

For other sources, the province's starting TL sets the odds by interpolation. A source with no tech value uses the first row. A seed hash draws from these percentages without consuming engine randomness.

| Source TL | Animistic | Polytheistic | Dualistic | Monotheistic | Non-theistic |
| ---: | ---: | ---: | ---: | ---: | ---: |
| 0.5 | 60 | 34 | 1 | 4 | 1 |
| 1.0 | 35 | 52 | 2 | 9 | 2 |
| 1.5 | 22 | 55 | 3 | 16 | 4 |
| 2.0 | 14 | 52 | 4 | 23 | 7 |
| 3.0 | 8 | 33 | 4 | 42 | 13 |
| 4.0 | 5 | 21 | 4 | 49 | 21 |
| 5.0 | 0 | 17 | 3 | 46 | 34 |
| 7.8 | 0 | 8 | 2 | 45 | 45 |

Family type is assigned at initialization and remains fixed as tech advances. A province inherits the type of its assigned family, so the foraging rule applies to the source province.

## Gender preference

Each religion is either male-dominated or equal. A family draws one preference and each religion copies it, then flips it with probability 0.118. The source tables are CK3 1.19.0.6 faith counts of the gender doctrine by religion type:

| Type | Male-dominated | Equal |
|---|---:|---:|
| Animistic | 26 | 13 |
| Polytheistic | 6 | 1 |
| Dualistic | 10 | 2 |
| Monotheistic | 35 | 2 |
| Non-theistic | 8 | 0 |

An option's probability is `(type count + pooled share) / (type faith total + 1)`: one pseudo-faith distributed according to the pooled frequencies. A flip draws from the same type's smoothed distribution with the original option removed, which for two options is the other one.

Code: `src/model/history/sim/religion/gender` (`RELIGION_GENDER`). The draws are hashes of the world seed, channel 7415 for the family and 7416 for each religion's two flip draws (attempt, then choice), salted by family or religion index, so they consume no engine randomness and individual religions differ from earlier worlds while the rates do not. `religionGender` is a `Uint8Array` with one entry per religion (0 male-dominated, 1 equal); the generation pipelines, worker protocol and engine state carry it, and Earth imports omit it.

## Culture gender systems

`GENDER_SYSTEM.restrict` reads the preference. A culture whose religion is male-dominated is forced to patriarchal. A culture whose religion is equal draws patriarchal, equal or matriarchal at 0.14, 0.29 and 0.57 from a separate stream (salt 7414, culture stride 8191). Cultures without a religion keep their system. Rulers' sex follows the culture's system (`GENDER_SYSTEM.resolveLeaderGender`): patriarchal 95% male, equal 50%, matriarchal 95% female; succession does not read sex.

## Verification and report

`src/test/history-run/religion-gender.smoke.test.ts` checks the male-dominated share of each religion type against the smoothed CK3 rate within sampling error, family coherence, determinism, the forced patriarchy and the 0.14/0.29/0.57 split. `pnpm report:history` records the male-dominated share per religion type under `diagnostics.religion` and the cultures by preference and system under `diagnostics.religionGenderSystems`.
