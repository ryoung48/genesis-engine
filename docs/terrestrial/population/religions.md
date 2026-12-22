# Religions

Scope: `:history`. Religion placement and type are fixed at world generation and inform doctrine generation and the religious gender preference used to constrain culture gender systems.

## Placement and types

Religion is per province: each inhabited province holds one faith. Procedural worlds place faiths after tech levels, urbanization and routes exist (see [history sources](../mechanics/history-pipelines.md#procedural-religion-placement)).

**Sources.** Candidates are every non-forager city (urban population at least the `SETTLEMENT_TUNING` city minimum) and every active non-forager cradle. Within each land component, cradles come first, then cities by urban population. The route network's major-settlement spacing thins the candidates; cradles are not thinned against each other. Taken in founding order (cradles, then larger cities), a candidate within half the faith reach (500 effective km) of an accepted source is absorbed: it founds nothing and its land goes to whichever faith reaches it. Every other candidate becomes a faith source, whatever its type.

**Lineages.** A source within 1,000 effective km of faith travel from an earlier lineage head of the same type becomes a branch faith in the nearest such head's family; otherwise it heads a new family. Branches stay separate religions with their own territory, so a family holds several related faiths with shared traits and hues.

**Spread.** All sources grow together over faith travel cost until each reaches 1,000 effective km, the minor-road reach. Faith cost is `1 + (culture factor - 1) * 0.42` per km, where the culture factor is the culture travel cost of the terrain; start-date road links cost 0.25 per km and sea links 1 per km. Equal costs go to the larger source settlement, then the lower province id.

**Steered types.** Territories are fixed before types are chosen. The target is the odds table's row at the leading TL, as shares of residents; forager residents count as Animistic first, and if they exceed the Animistic share the other targets are scaled to fill the rest in their row proportions. Source territories and non-forager folk religions are typed largest first, each draw weighting a type by the table at the unit's own TL times how far that type still falls short of its target (channel 4108 for sources, 4110 for folk). On `0uhxys` at TL 3.15 this gives 29 % Polytheistic, 3 % Dualistic, 41 % Monotheistic and 13 % Non-theistic residents against targets of 29, 4, 40 and 13.

**Forager peoples.** A province where more than half the residents forage (foraging is the complement of farming plus herding) is Animistic unless its people have converted. A founded faith otherwise only travels through such provinces to farmland beyond (transit): travel is not adoption. Colonial land with a settler majority is separate and takes [the settlers' religion](colonial-cultures.md#who-holds-a-province).

**Forager conversion.** The share of forager peoples that convert rises with the leading TL (`CONVERSION`), interpolated between:

| Leading TL | Year | Converted | Basis |
| ---: | ---: | ---: | --- |
| 4.1 or less | 1500 | 0% | No overseas missions before the first ocean voyages. |
| 6.1 | 1900 | 24% | Traditional religions held 76% of sub-Saharan Africans (Pew 2010). |
| 7.64 or more | 2010 | 87% | They held 13% (Pew 2010). |

Years map to TLs by `LEADER_DATES`. **Assumption:** the African figures cover farmers and herders as well as foragers, and stand in for forager peoples because no comparable series exists for them.

Each native culture draws once (channel 4114), so a people converts as a whole and stays converted at every later start. Its forager provinces take the faith that reaches them at the lowest travel cost, with no distance limit, because missions followed traders and ships rather than neighbours. Land no faith can reach by land or sea link stays Animistic, and forager land still founds no faith of its own. Farmland spread keeps its 1,000 km limit. On `0uhxys` at TL 7.8, 3,766 of 4,435 forager provinces (85%) convert, and Animistic land falls from 44% to 7% of inhabited provinces. At TL 3.15 nothing changes.

**Folk faiths.** Inhabited land no faith reached is grouped into connected components within one heritage and one livelihood class (forager, farming or herding). Forager components are Animistic; the others are typed by the steering above. A component under 4 provinces (CK3's p10 counties per culture) joins the same-livelihood folk component it borders most, or failing that the nearest one of at least 4 provinces over inhabited land. Adjacent folk religions of the same type are grouped about three per family (channel 4109), so neighbouring folk faiths are kin across heritage and livelihood lines, but a forager folk faith never shares a family with a farming or herding one of another type.

**Types and families.** Every family holds one type: branches join only a same-type lineage head, and folk faiths group only with same-type neighbours. Faith names use the source province's culture language.

**Border bleed.** Procedural worlds mark a deterministic subset of religion borders as bled, as cultures do: the same `computePartitionBorderBlend` pass over province adjacency (channel 4111, uninhabited provinces masked out) gives a province on the smaller side of a border a secondary faith from the larger neighbour, drawn as diagonal stripes in the faith's color (its type color in the Types view). It is visual only and feeds no simulation; Earth imports have none.

**Earth imports** keep the culture-based religion derivation (religions partition the culture adjacency graph, families partition the religion graph), normalised to province indices with ids, families, colors and types preserved. The imported Earth record keeps precedence.

The odds table below gives the target shares (row at the leading TL) and the local bias (row at each unit's own TL). The TL interpolates between rows, a source with no tech value uses the first row, and a seed hash draws without consuming engine randomness. Earth fallback religions still draw once per family at the family source's TL.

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

Types are assigned at initialization and remain fixed as tech advances.

## Holy sites

Procedural worlds give every religion up to five holy sites after religions are placed (`HOLY_SITES.place`, the "holy sites" stage after "religions"; Earth imports have none). The first two are eminent. The count and the eminent split are CK3's modes (1.19 `faith_types`: 93 of 104 faiths have exactly 5 sites, and 74 of 104 mark 2 as eminent) and ck3procedural's `HolySitesPerFaith`.

**Candidates and sanctity.** Candidates are the religion's inhabited, non-forager provinces (a religion with none uses the forager rule below). Each scores `urban rank + 1.0 founding + 0.5 cradle + 0.25 relief`:

| Term | Meaning |
| --- | --- |
| urban rank | Province urban population over the religion's largest, in 0 to 1. Development is the only ranking ck3procedural uses. |
| founding | 1 for the religion's source province, so a founding city normally ranks first. |
| cradle | 1 for an active migration cradle, which `findCandidates` already prefers as a founding source. |
| relief | 1 for the highest mean-elevation province of the religion, a tie-breaker-level nudge toward sacred mountains. |

Sites are picked greedily by score (ties to the lower province). A pick within the major-settlement spacing of an accepted site is skipped (`SPACING.greedy`, the same pass that thins founding cities), and spacing is dropped if too few candidates remain.

**Family core.** The founder of each family is its lineage head (the "founded" candidate; folk families have none, so it is the lowest-index religion with candidates). Procedural religions have no founding year, so this stands in for "oldest". The founder places first, and its first two sites are the family core. Every other religion of the family holds the core as its first two sites, even outside its land, and fills the other three from its own land with the same spacing. This mirrors CK3, where the median number of sites shared by all faiths of a multi-faith religion is 2, and ck3procedural's `Math.Round(0.5 x 5)` core, which C# rounds to the even 2. Sites are never shared across families: our families are contiguous lineages, so a foreign family's site inside a religion's land would need conquest or migration history that generation does not model. CK3 shares 21 % of sites across religions; that figure is measured here, not targeted.

**Wild sites.** A religion whose hash (channel 4112, salted by its source province) is below 0.15 takes one site in the adjacent inhabited forager province with the highest mean elevation (ties to the lower index). Uninhabited and desolate land never holds a holy site, as CK3 wastelands hold none. It replaces the last site when the religion already has five, and is appended otherwise. 0.15 is ck3procedural's `WildernessHolySiteShare`.

**Forager religions.** A religion with no settled candidate draws from its inhabited forager provinces, because foragers have no cities. Each scores `population rank + 0.5 cradle + 0.25 relief`, where population rank is rural population over the religion's largest. It holds at most `FORAGER_SITES = 2` sites, its two most sacred places, and neither is eminent: eminence marks the great shrines of settled faiths, so forager sites draw as minor slate stars. They are spaced at twice the settled spacing (`FORAGER_SPACING_FACTOR = 2`), both for sparseness, and a candidate within that distance of an accepted site is dropped with no fallback. A forager religion takes no wild site and no family core (its family has no settled founder). If no settled religion exists in a family, a forager religion can be its founder. It never gets a seat: its `head_of_faith` doctrine counts toward the head share below, but it has no seat and no head realm.

## Tenets

The tenet stage runs right after holy sites. It reads holy sites (Sea Worship), way of life (Sacred Hunt, Animal Totems) and province borders between religion families (Syncretism). See [tenets](../people/religion-and-doctrines.md#tenets).

## Religious seats

The `head_of_faith` doctrine decides what a religion's head is (see [religion and doctrines](../people/religion-and-doctrines.md#head-of-faith-share)). The doctrine is read with `RELIGION_DOCTRINE.of`, the same call the wiki makes. Exactly `round(0.22 x religions)` religions have a head (spiritual or temporal), because 23 of CK3 1.19's 104 faiths do (21 `religious_head` plus the Papacy and Ecumenical Patriarchate via `head_of_rite`).

- **Spiritual.** The seat is the religion's own-land holy site with the highest `sanctity + 0.6 inland + 1 theocracy-capable capital`. Inland (not ocean-coastal) is ck3procedural's +60 against its +100 for a holy site, scaled to a unit site weight. The capital bonus goes to a province that is the capital of a sovereign realm that could hold a theocracy: it passes the size, capital-tech and tribal checks against at least one realm still pending theocracy (see [government types](../politics/government-types.md#theocracy-placement)), or is itself pending. It is computed before any pairing, and the seat is chosen before pairing. A religion with no holy site inside its land has no seat and no head.
- **Temporal.** The head is the sovereign (non-colony) realm that holds most of the religion's provinces (ties to the lower nation index); its capital is the seat, a holy site only if sanctity already chose it. It never becomes landed, and a temporal head is a lay ruler.
- **None.** No seat.

Per religion the world stores `religiousSeat` (province or -1), `headRealm` (nation or -1, set for temporal heads), `headKind` (0 none, 1 spiritual, 2 temporal), `landed` and `forager` (1 for a religion with no settled candidate).

**Holy Sees.** A spiritual head whose seat is the capital of a realm that became a theocracy rules its seat: that seat is a Holy See. Every other spiritual seat sits under a secular ruler, like the Ecumenical Patriarch under the Byzantine emperor, and temporal heads are lay rulers by definition. A theocracy is placed only on a spiritual head's seat, so every theocracy capital is a Holy See.

## Map display

A **Holy sites** checkbox in the always-visible Settings area, next to the latitude/longitude lines checkbox (default off, saved with the view preferences), is a global overlay toggle: it persists across map modes and works in both globe and flat views. It draws map badges like eruptions and quakes (merged with them in the volcanic and earthquake modes): a star for a holy site (white icon for eminent sites, slate for the rest), a mitre for a Holy See (white), the same mitre in slate for a seat under a secular ruler, and a crown for a temporal head, each with the religion's colour. A Holy See badge reads "Holy See · name" and its hover "Holy See of name (theocracy)"; any other spiritual seat reads "Seat · name" and "Seat of name". One badge is drawn per province, using the strongest kind; seats win overlaps, then eminent sites. Hover lists the religions that hold the site and the seat or head, in every map mode while the toggle is on. Earth imports have no holy sites, so the checkbox does nothing there.

### Holy-site measurements

`src/test/history-run/holy-sites.smoke.test.ts` writes `stats/placement/holy-sites-<seed>-<TL>.json` for the 204k verification world. The report adds the doctrine head share, Holy Sees and other seats, theocracy count against the table quota, pending realms left unmatched, and forager-religion sites (mean, share with at least one). Measurements are recorded in the implementation notes of the change, not here, because they move with every retune.

## Gender preference

Each religion is either male-dominated or equal. The preference is drawn once per family, at the family's dominant type (most members; ties go to the first member's type), and each religion copies it, then flips it with probability 0.118 at its own type's odds. The source tables are CK3 1.19.0.6 faith counts of the gender doctrine by religion type:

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

`GENDER_SYSTEM.restrict` reads the preference of the faith in the culture's seed province. A culture whose religion is male-dominated is forced to patriarchal. A culture whose religion is equal draws patriarchal, equal or matriarchal at 0.14, 0.29 and 0.57 from a separate stream (salt 7414, culture stride 8191). Cultures without a religion keep their system. Rulers' sex follows the culture's system (`GENDER_SYSTEM.resolveLeaderGender`): patriarchal 95% male, equal 50%, matriarchal 95% female; succession does not read sex.

## Verification and report

`src/test/history-run/religion-gender.smoke.test.ts` checks the male-dominated share of each religion type against the smoothed CK3 rate within sampling error, family coherence, determinism, the forced patriarchy and the 0.14/0.29/0.57 split. `pnpm report:history` records the male-dominated share per religion type under `diagnostics.religion` and the cultures by preference and system under `diagnostics.religionGenderSystems`.
