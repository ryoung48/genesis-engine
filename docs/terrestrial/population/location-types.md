# Location types

Scope: `:history`.

Every barony (`world.locations`, about three to a province) has one type at the displayed date. `LOCATION_TYPES.assign` works it out from a `WorldFrame`, and the infrastructure overlay draws it. It only reads the simulation: trade, taxes, wars, population and city sizes do not depend on it.

A province's **seat** is the barony of its town or road end, at least `townMin` townspeople, an end of a current road, or a [market center](market-regions.md).

## Rules

The first match wins.

| Type | Where |
| --- | --- |
| Wasteland | Desolate provinces. |
| Wild | Uninhabited provinces, provinces whose people mostly forage, and baronies that nothing below claims and that are nearly unfarmable (mean habitability under 0.15) or empty because the whole province lives in its town. |
| Town | Seats that are a capital, hold at least 100,000 townspeople, are a market center, or are larger than every neighbouring town of their nation. |
| Temple | Holy sites and spiritual seats outside a town, and extra sanctuaries. |
| Castle | At most one to a province of a non-tribal nation, in three levels. |
| Tribal camp or stronghold | At most one to a province of a tribal nation, or of stateless farmers and herders. |
| Village | Every other barony where people farm or herd. A seat that none of the above claims is a small town, and a barony of fewer than 1,000 people is a hamlet. |

A nation's capital that is too small to be a town becomes a castle, or a stronghold in a tribal nation. Towns are sized by `SETTLEMENT_TIER`: 1,000, 10,000 and 100,000 townspeople.

**Why towns are thinned.** Most provinces of a developed nation hold a town: 44% of them in the most advanced quarter of nations at TL 3.15 and 74% at TL 7 (seed 14963991, nations of ten or more provinces). Marking all of them hides everything else. A town that loses to a larger neighbour keeps its people and takes the type that its surroundings call for.

**Sanctuaries.** A share of settled provinces without a holy site get one: 10%, 20% with a spiritual ethos, and 35% in theocracies and in cultures with Fervent Temple Builders or Monastic Communities (hash channel 4120). The shares grow with the founding of monasteries: by a quarter at TL 3.15, twofold from TL 3.6 to 4.1, and back to one by TL 5. It takes the seat when the seat is not a town, and otherwise the highest barony away from it. A holy site among foragers stays wild. The base shares are design choices.

What stands there follows the displayed date, read from the frame's highest province TL:

| Leading TL | Date | Form |
| ---: | --- | --- |
| below 1.4 | before about 3000 BC | Shrines for every faith. |
| 1.4 | from about 3000 BC | Temples, and shrines for Animistic faiths. |
| 2.25 | from about 500 BC | Monasteries too, for faiths whose doctrine takes vows. A religion's own seat stays a temple, and so does every sanctuary on tribal or stateless land. |

The dates match TLs by the leader table in [tech levels](tech-levels.md). Only the form changes with them: the same places stay sacred.

**Castles.** Each province puts forward its best barony: a front with a nation at war, then a road's highest point in the mountains, a road's crossing of a major river, a border with a nation that is not an ally, overlord, subject or guarantor, and a district seat. Among neighbours of one nation only the strongest claim stands. From leading TL 3.15 (900) every province with at least 5 country people per km² has a lord's castle and keeps it whatever its neighbours hold. Capitals, seats and cultures with Castle Keepers, Fortified Strongholds or Fortress Mastery always keep theirs.

**Levels.** What a castle guards and how populous its nation is add up to its level. A capital, a front or a pass scores 3, a crossing or a district seat 2, a border 1, and anything else 0. The nation adds 2 with at least four times the people of the mean nation of the date, and 1 with at least twice. A score of 3 makes the second level and a score of 4 or more the third. Castles are keeps, castles and citadels; forts are outposts, forts and fortresses. The weights are design choices, set against the shares under [Targets](#targets).

**Forts.** Gunpowder ends the private castle. Between leading TL 4.2 and 4.8 (about 1530 to 1730) the provinces give up castles, the most advanced first (from TL 4.2 down to TL 2). After that only fronts and borders are held, by forts, and every border province keeps its own.

**Tribal land.** It has no castles, forts or monasteries. The one tribal place of a province stands at the seat, or else in its most populous barony. It is a stronghold where it is the nation's capital, where the province has a front, a pass, a crossing or a hostile border to guard (and then it stands there), or where the culture has one of the castle traditions above. Border strongholds are thinned among neighbours as castles are. Every other one is a camp, and stateless people only have camps. When a tribal nation takes another kind of government, its land follows the rules for castles from that date.

**Hamlets.** The cutoff is fixed, so hamlets thin out as people multiply: they are 83% of villages and hamlets at TL 0.84, 48% at TL 1.47, 32% at TL 2, 16% at TL 3.15 and 7% at TL 5.

**Marks on towns.** A town that is a capital, stands on a hostile border or belongs to a castle culture has walls. They come down between leading TL 4.95 and 5.8 (about 1780 to 1870), in the most advanced provinces first. A town with a holy site or a spiritual seat has a sacred mark.

## Targets

A barony averages 4,400 km², about 66 km across, so it holds many real places and its type names the leading one. Counts per barony below divide a source's number by the land area it covers (areas are ours, rounded).

| Place | Evidence | Per barony | What the rules take from it |
| --- | --- | ---: | --- |
| Cities | [1,388 in the Roman world](https://bmcr.brynmawr.edu/?p=35566); China's county units stayed at [1,115 to 1,385 from Han to Qing](https://www.cambridge.org/core/product/AFCCD15C2EE6085DF295CD56EBF60EEF/core-reader) | 1.3 | Towns of some kind are everywhere in state land, so only the leading ones are drawn as towns and the rest give way to castles, sanctuaries or small towns. |
| Large cities | In 14th-century Europe [about 210 of 1,450 cities passed 8,000 to 12,000 people; in 800 only 36 passed 2,000](https://repec.cepr.org/repec/cpr/ceprdp/DP14828.pdf) | 0.2 | About 10% of the baronies of settled state land at TL 3.15, between the two dates. |
| Castles | [1,761 in England and Wales](https://gatehouse-gazetteer.info/stats3.html) over all periods, [about 400 in England in 1216](https://en.wikipedia.org/wiki/Castles_in_Great_Britain_and_Ireland); [330 built in Hungary from 1222 to 1400](https://www.medievalists.net/2014/08/castle-building-social-significance-medieval-hungary/); [nearly 3,000 in Japan, cut to about 170 in 1615](https://www.japanesewiki.com/history/Decree%20of%20One%20Castle%20Per%20Province.html) | 5 to 45, then 3 | One to every province of settled state land from [the 900s](https://en.wikipedia.org/wiki/Castle), when castle building took off. |
| Castle levels | Of the 1,761, [59% were only ever timber, 28% gained stone and 13% were stone from the start](https://gatehouse-gazetteer.info/stats3.html); Japan kept 6% | | Keeps about two thirds, castles a quarter, citadels under a tenth. |
| Forts | Bastioned forts spread in [the 1530s and 1540s and ruled until the early 1800s](https://en.wikipedia.org/wiki/Star_fort); Vauban left France [about 150](https://en.wikipedia.org/wiki/Fortifications_of_Vauban) | 1 | Forts replace castles from about 1530 to 1730, one to every border province. |
| Town walls | [At most a quarter of English and a third of Welsh towns, and about half of 1,083 German ones](https://core.ac.uk/download/12825406.pdf); [88% of Qing administrative cities](https://wordpress.clarku.edu/wp-content/uploads/sites/423/2016/03/WalledCitiesJUEFinal.pdf) | | About two thirds of leading towns. Walls outlast castles: German ones fell [fastest after 1789](https://germanhistorydocs.org/en/the-holy-roman-empire-1648-1815/defortification-of-german-cities-1689-1866), Chinese ones in the 1900s. |
| Monasteries | France had [1,636 in the 9th century, 8,564 in the 13th and 7,554 in the 15th](https://nightingale-owid.netlify.app/monasteries-and-universities-in-europe-over-the-long-run); Tang China [4,600 in 844](https://en.wikipedia.org/wiki/Huichang_persecution_of_Buddhism); Mongolia [750 around 1900](https://en.wikipedia.org/wiki/Tibetan_monasticism) | 2 to 70 | Sanctuaries double between 900 and 1200 and fall back by 1800. |
| Tribal strongholds | [4,147 hillforts in Britain and Ireland](https://en.wikipedia.org/wiki/Atlas_of_Hillforts_of_Britain_and_Ireland), [most under a hectare](https://en.wikipedia.org/wiki/Hillforts_in_Britain); [about 200 oppida across Europe](https://en.wikipedia.org/wiki/Oppidum) | 57, and 0.4 | A third to two fifths of tribal places, so that a stronghold means a major one. |

These are judgments, because no usable count turned up: the share of early shrines, the 1,000-person line for hamlets, the share of camps among stateless people, and how fast the change to forts and open towns crosses a world. Later dates also keep fewer towns than history had: by the 1900s nearly every barony had a city, but drawing them all would hide everything else, so towns below the regional leader are small towns.

## Counts

Per 100 provinces of the most advanced quarter of nations with ten or more provinces. Ranges cover the seeds 14963991, 1884235247, 20251107 and 77031 (two, three and two of them at 2.26, 5 and 7); "before" counts the provinces with a town.

| Leading TL | Before | Towns | Castles and forts | Sanctuaries | Small towns |
| ---: | ---: | ---: | ---: | ---: | ---: |
| 2.26 | 47–65 | 17 | 33–53 | 12–13 | – |
| 3.15 | 51–71 | 15–19 | 55–65 | 14–17 | – |
| 3.6 | 54–68 | 15–17 | 57–64 | 20–32 | – |
| 4.4 | 66–80 | 14–15 | 54–65 | 19–22 | 2–4 |
| 5 | 81–89 | 15–20 | 23–43 | 12–14 | 53–59 |
| 7 | 89–93 | 22–24 | 23–29 | 14–15 | 57–58 |

Share of settled places (everything but wild land and wasteland) over the same worlds, and of towns with walls.

| Leading TL | Villages | Hamlets | Small towns | Towns | Sanctuaries | Castles and forts | Tribal camps | Tribal strongholds | Walled towns |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 0.84 | 10% | 48% | – | – | 9% | – | 33% | – | – |
| 1.47 | 30% | 28% | – | <1% | 9% | <1% | 33% | <1% | – |
| 2 | 40% | 19% | – | 1% | 8% | 1% | 29% | 2% | 81% |
| 2.26 | 52% | 13% | – | 3% | 7% | 7% | 12% | 5% | 73% |
| 3.15 | 53% | 11% | – | 5% | 7% | 13% | 7% | 4% | 66% |
| 3.6 | 52% | 9% | – | 6% | 10% | 15% | 5% | 4% | 69% |
| 4.4 | 55% | 6% | <1% | 6% | 8% | 18% | 4% | 3% | 58% |
| 5 | 54% | 4% | 14% | 7% | 5% | 9% | 4% | 2% | 45% |
| 7 | 49% | 2% | 23% | 11% | 6% | 9% | – | <1% | 0% |

Every market center and every end of a major road is a town at each of these dates. Ends of minor roads are towns, castles, sanctuaries or, from TL 5, small towns: 40%, 47% and 12% for the first three at TL 3.15.

## Markers

`LOCATION_DISPLAY` turns the types into marker sites and `LOCATION_MARKERS` draws them on the globe and the flat map. Sites are ordered by rank (capitals, towns, temples and strongholds, small towns, villages, hamlets, wild land) and then by townspeople, and a site is left out where it would overlap an earlier one. Towns can show at every zoom. Temples, castles, tribal places and small towns wait until neighbouring provinces are 30 px apart, and villages, hamlets and wild land until neighbouring baronies are. Wasteland has no marker.

Markers sit on a region of their own barony: the town's own region for a seat, the summit for castles and sanctuaries, the pass or the crossing for the castles that guard one, and the most habitable region otherwise. Imported Earth worlds have no locations of their own and keep their settlement markers. Clicking a marker opens its [location page](../../development/province-wiki.md#location-pages).
