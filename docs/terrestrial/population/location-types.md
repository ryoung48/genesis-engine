# Location types

Scope: `:history`.

Every barony (`world.locations`, about three to a province) has one type at the displayed date. `LOCATION_TYPES.assign` works it out from a `WorldFrame`, and the infrastructure overlay draws it. It only reads the simulation: trade, taxes, wars, population and city sizes do not depend on it.

A province's **seat** is the barony of its town or road end, the same places that carried a settlement marker before types existed: at least `townMin` townspeople, or an end of a current road.

## Rules

The first match wins.

| Type | Where |
| --- | --- |
| Wasteland | Desolate provinces. |
| Wild | Uninhabited provinces, provinces whose people mostly forage, and baronies that nothing below claims and whose mean habitability is under 0.15. |
| Town | Seats that are a capital, hold at least 100,000 townspeople, or are larger than every neighbouring town of their nation. |
| Temple | Holy sites and spiritual seats outside a town, and extra sanctuaries. |
| Castle | At most one to a province of a non-tribal nation. |
| Tribal hold | At most one to a province of a tribal nation, or of stateless farmers and herders. |
| Village | Every other barony where people farm or herd. A seat that none of the above claims is a small town. |

A nation's capital that is too small to be a town becomes a castle, or a hold in a tribal nation. Towns are sized by `SETTLEMENT_TIER`: 1,000, 10,000 and 100,000 townspeople.

**Why towns are thinned.** Most provinces of a developed nation hold a town: 44% of them in the most advanced quarter of nations at TL 3.15 and 74% at TL 7 (seed 14963991, nations of ten or more provinces). Marking all of them hides everything else. A town that loses to a larger neighbour keeps its people and takes the type that its surroundings call for.

**Sanctuaries.** A share of settled provinces without a holy site get one: 10%, 20% with a spiritual ethos, and 35% in theocracies and in cultures with Fervent Temple Builders or Monastic Communities (hash channel 4120). It takes the seat when the seat is not a town, and otherwise the highest barony away from it. A holy site among foragers stays wild. The shares are design choices.

What stands there follows the displayed date, read from the frame's highest province TL:

| Leading TL | Date | Form |
| ---: | --- | --- |
| below 1.4 | before about 3000 BC | Shrines for every faith. |
| 1.4 | from about 3000 BC | Temples, and shrines for Animistic faiths. |
| 2.25 | from about 500 BC | Monasteries too, for faiths whose doctrine takes vows. A religion's own seat stays a temple. |

The dates match TLs by the leader table in [tech levels](tech-levels.md). Only the form changes with them: the same places are sacred before and after.

**Castles.** Each province puts forward its best barony: a front with a nation at war, then a road's highest point in the mountains, a road's crossing of a major river, a border with a nation that is not an ally, overlord, subject or guarantor, and a district seat. Among neighbours of one nation only the strongest claim stands. Capitals, seats and cultures with Castle Keepers, Fortified Strongholds or Fortress Mastery always keep theirs.

**Forts.** Gunpowder ends the private castle. Between leading TL 4.6 and 5.2 the provinces give up castles, the most advanced first (from TL 5 down to TL 2). After that only fronts and borders are held, by forts.

**Marks on towns.** A town that is a capital, stands on a hostile border or belongs to a castle culture has walls until its province reaches the age of forts. A town with a holy site or a spiritual seat has a sacred mark.

## Counts

Per 100 provinces of the most advanced quarter of nations with ten or more provinces. Ranges cover the seeds 14963991, 1884235247, 20251107 and 77031; "before" counts the provinces that had a marker.

| Leading TL | Before | Towns | Castles and forts | Temples | Small towns |
| ---: | ---: | ---: | ---: | ---: | ---: |
| 2.26 | 40–65 | 14–17 | 29–53 | 10–14 | – |
| 3.15 | 51–71 | 15–19 | 37–49 | 11–14 | – |
| 5 | 81–89 | 14–19 | 8–16 | 12–14 | 53–59 |
| 7 | 89–93 | 22–24 | 8–10 | 14–15 | 57–58 |

## Markers

`LOCATION_DISPLAY` turns the types into marker sites and `LOCATION_MARKERS` draws them on the globe and the flat map. Sites are ordered by rank (capitals, towns, temples and strongholds, small towns, villages, wild land) and then by townspeople, and a site is left out where it would overlap an earlier one. Towns can show at every zoom. Temples, castles, holds and small towns wait until neighbouring provinces are 30 px apart, and villages and wild land until neighbouring baronies are. Wasteland has no marker.

Markers sit on a region of their own barony: the town's own region for a seat, the summit for castles and sanctuaries, the pass or the crossing for the castles that guard one, and the most habitable region otherwise. Imported Earth worlds have no locations of their own and keep their settlement markers. Clicking a marker opens its [location page](../../development/province-wiki.md#location-pages).
