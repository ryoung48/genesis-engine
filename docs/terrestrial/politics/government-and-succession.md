# Government, rulers and succession

Scope: `:history`.

Government determines how rulers are chosen and titles pass between [rulers](rulers-and-dynasties.md). Each sovereign realm has one ruler; early plans reserve surviving direct children. [Title hierarchy](title-hierarchy.md) defines the ranks and territorial title structure.

Code lives in `src/model/history/sim/engine/events/succession` and `src/model/history/sim/engine/state/rulers`. The [government catalog](government-types.md) defines each type's succession system, partition flag and generation rules.

## Government during history

A realm reads its government from its root province and keeps the same type during a run. A released realm inherits the type of its former sovereign. When inheritance replaces the type stamped on the release seat, the engine records a `government change` note with cause `inherited`.

Government writes clear the realm economy cache and run military mutation hooks. Once the released ruler is in place, reconciliation detaches personal unions that lack single-heir succession and clears marriage ties for ineligible governments. Royal marriage alliances require single-heir succession or an election outside the republic family. See [personal unions](personal-unions.md) and [royal marriages](royal-marriages.md).

## Succession

The government at death picks the system (`GOVERNMENT_CATALOG.systemOfIndex`). `SUCCESSION_SYSTEMS.choose` uses the late person's early plan for single-heir succession; elections and appointments roll at death. All rolls use the history RNG. See [rulers and dynasties](rulers-and-dynasties.md) for the ruler record, age tables, early plans and unions.

**Single heir** (feudal, absolute, constitutional and semi-constitutional monarchy, dynastic signoria, imperial cult, and the partitioning chiefdom and tribal monarchy). One early roll picks the promised outcome:

| Outcome | Chance | House | Claim |
|---|---:|---|---:|
| Direct child (`son`) | 0.75 | same | 3 |
| Daughter's line | 0.19 | other | 3 |
| Brother's line | 0.035 | same | 2 |
| Distant kin | 0.015 | same | 1 |
| No heir | 0.01 | new | 0 |

The chances assume a sovereign's sons and daughters are independent Poisson counts with mean ln 4, so that a quarter of reigns leave no surviving son, the failure fraction McFarlane (*The Nobility of Later Medieval England*, 1973) finds for peerage families per 25 years; the collateral lines repeat that proxy. The figures are rounded to sum to 1. They are an assumption transferred from peerages to sovereigns, not a measurement, and the report's `succession` fields are the check. On the person model a child inherited in 85% of successions, the house was kept in 77% of inheritances and no heir occurred in 6.9%; that model generated houses only a few generations deep, so distant kin rarely existed. The unconditioned table gives 94% to direct children plus the daughter's line, 80% to the same house and 1% to no heir. Fertility rejection and government selection at death change the realized shares.

The legacy `son` label means a direct child of either sex, keeping the existing culture-based gender distribution. The probabilities retain their historical male-line calibration as an approximation. Early planning clips `INHERITED_AGE` by the parent's fertile window and draws surviving children. An empty primary window redraws over the other unchanged rows, renormalized over 0.25. Other kin still draw `INHERITED_AGE` at succession; a new house, from no heir, draws a uniform 20–50. House `other` means the crown passes through a [royal marriage](royal-marriages.md#in-succession): a random tied partner's own ruler takes the throne and the realms unite (chance 0.20, when they can), or a new ruler of the partner's dynasty does; without a tie, a new dynasty.

A succession is **disputed** when the heir is under 16 or the crown passes to a daughter's line.

**Election** (elective monarchy, tribal federation, native council, republics). With chance 0.568 (1,546 of 2,724 elected rulers on the person model) the late ruler's house keeps the crown, else a new dynasty. Claim 2 and an `ELECTED_AGE` draw either way. An election always elects.

**Appointment** (theocracy, monastic state, trading company, crown colony, settler colony, modern regimes). A new dynasty at a uniform 20–50 age. In a realm with a district the ruler is a notable with chance 0.293 (22 of 75), claim 1; otherwise claim 0.

**Claim**, by how the ruler took the throne, feeds title founding and weak-crown rebellions:
- 3: a son, a daughter's line, a pretender, a founder and a junior heir who received a realm in a partition;
- 2: a brother's line, an elected ruler, a ruler of a union that ended;
- 1: distant kin, an appointed notable, a usurping kinsman;
- 0: a new house, a lord protector, or the crown-land ruler after an interregnum.

**Order within one succession.** Seating previously ensured plans for the ruler and their primary child. At death, the deceased ruler, their plan, dynasty and eligible tied partners are snapshotted. Government selects the system; single-heir succession consumes the plan and preserves a direct child's identity, while other successors are selected at this point. An interregnum, if rolled, frees its districts; the successor is installed with union and tie consequences and their two levels of plans are ensured; then partition runs, then revolts if the realm was not divided, then government review and coronation. Transaction reconciliation prunes unused plans before the journal flush. Heap events scheduled by the new rulers belong to the final arrangement of any union.

**Pretender revolts.** Rolled for a disputed inheritance or any election, in a realm with at least one district seat, never in a republic and never when the succession divided the realm or broke it up. An adult heir of the house faces none.

| Constant | Value | Source |
|---|---:|---|
| Pretender, disputed inheritance | 0.34 | 435 pretender seats in 3,076 inherited successions with a district (0.14) on the person model, assumed to fall on the disputed ones, which are `1 − 0.72 × 0.81 = 0.417` of inheritances |
| Pretender, election | 0.073 | Person model, kept as measured |
| Each other district joins, inheritance | 0.59 | 1,285 of 1,483 other held districts joined (0.866), times the held share 472 / 697 |
| Each other district joins, election | 0.30 | 78 of 175 (0.446), times the same held share |

The most populous district leads the revolt and each other district joins with the chance above; the rebel ruler has the late ruler's dynasty after an inheritance and a new dynasty after an election, claim 3. Kokkonen and Sundell (*Delivering Stability*, 2014) find for 961 European monarchs, 1000–1800, that a monarch's death raised the risk of civil war and that a living adult male heir lowered it; only that direction is used. The war rules are in [rebellion](rebellions-and-throne-wars.md). When no pretender rises, the [weak-crown](rebellions-and-throne-wars.md#triggers) check runs.

A tied partner may also press the claim of a minor's crown by war; see [foreign claims](personal-unions.md#foreign-claims).

## Partition

Chiefdoms and tribal monarchies treat the realm as the dynasty's patrimony, as in the Frankish divisions of 511 and 843, Kievan Rus' after 1054 and Poland's testament of 1138. Early planning rolls junior existence with chance 0.54 and a count of 1–5 with weights 594, 275, 96, 27 and 8, under every government. These retain the Poisson(ln 4) male-line calibration (2, 3, 4, 5 and 6+ sons conditional on two or more), now applied to direct children of either sex. Fertility and strict younger-sibling conditioning can reject draws, so the unconditioned mean of 1.6 juniors is not a forecast. At death, only a partitioning government and direct-child succession use the planned juniors. `PARTITION.divide` receives their identities, oldest first, after the primary holds the throne.

**Shares.** Junior heirs first take surplus top-tier titles, ordered by owned population in the title region and then seat id. The primary keeps the title containing the capital, or the first title if none contains it. A title share carries its crown land and every district seated inside its region, each district whole. Attached land outside that region leaves with an inside district; inside land attached to an outside district stays with that district. Crown land inside the title always leaves.

Remaining junior heirs take one titled district each, best rank and population first, excluding districts already allocated with title shares. County districts never form shares. The root and every supporting seat move before title settlement, so temporary ownership cannot move a title onto a seat. Every share is rechecked for ownership and occupation before release. Realms with no surplus title and no titled district have nothing to divide.

Each seated junior founds a realm of the late ruler's dynasty with claim 3, preserving their planned identity, sex, name inputs and birth; a child gets a regency. No replacement ruler is drawn. The oldest junior gets the first allocated share. A dropped share does not reassign that child or shift later assignments; unmatched children receive no realm. The [heir record contract](rulers-and-dynasties.md#heir-plan-record-contract) describes the promises independently of territorial outcomes.

**Cut-off land.** Before freeing anything cut off, partition joins each piece to a bordering heir realm whose top tier is equal to or above the piece's own rank. Highest top tier, then population and seat id decide ties. Occupied pieces do not join. Remaining cut-off land is released by the existing connection repair.

**No succession revolt.** A succession that creates at least one heir realm starts no pretender revolt and no weak-crown revolt. A succession that creates none keeps both. The yearly rebellion check and regent usurpation are unchanged.

**Notes.** Every succession of a partitioning realm writes one note:
- `partition skipped`, with the reason `no junior heir` or `no free seat`;
- `partition`, with the late ruler, the primary and the heirs as ruler snapshots, the seats, every resulting realm's kind (`primary`, `heir`, or `released` for cut-off land that went independent), population, province count and top tier, the districts that joined an heir realm, the shares that received nothing and why (`no seat`, `share dropped`), and the titles left without a holder.

The history report's `partition` section is built from these notes (`src/test/history-run/report/partition`).

## Interregnum

Code: `src/model/history/sim/engine/events/succession/interregnum` (`INTERREGNUM`, called from the succession event).

**Gate.** A single-heir realm (including the partitioning governments) whose succession rolls no heir and that has at least one district seat breaks up with chance 0.34 (27 of 79 such successions on the person model). Elections, appointment and a heirless realm with no district seat are unchanged.

**Sequence.**
1. A snapshot records every district seat (ascending seat id) and every top-tier title of tier duchy or above the realm holds.
2. `STATE.releaseFactions` frees all snapshot seats in one batch, so each freed realm owns exactly the provinces its seat owned at the moment of death. Each takes the realm's government and a ruler of a new dynasty with claim 3 and a uniform 20–50 age.
3. The snapshot titles are destroyed at once, with no 25-year wait. Counties are never destroyed. Every sovereign that owned land of a destroyed title, held it, or was freed is relinked, so ranks and districts are current.
4. Crown land the releases cut off from the root goes independent through the connection repair.
5. The original nation keeps the one-tier-below titles around its capital and the destroyed titles' seats, the loose land attached to them and vacant district seats. A new house (claim 0) rules it.
6. Each freed realm, in ascending id, declares a conquest war on the bordering freed realm with the lowest threat (ties to the lower id), skipping truces and ties; a realm already attacked declares nothing.

The succession starts no pretender or weak-crown revolt, as with a partition. The `interregnum` note records the late ruler, the crown's new ruler, the freed seats and their rulers, skipped seats, cut-off provinces, wars and titles lost. Destroyed kingdoms and empires return through the [coronation](#coronation); destroyed duchies return as [recovered duchies](title-hierarchy.md#founding-and-dissolving-founding-coronationelevate).

## Districts

A district is a seat exactly one tier below its realm's top tier, outside crown land, answering directly to its sovereign (`state.districtSeat`). It has no holder: it rebels, joins a pretender or takes a share in a partition as a territory. The crown keeps all top-tier seats and the one-tier-below titles around those seats and the capital. Every district seat counts, whether or not anyone would have held it on the person model.

## Regencies

- **When.** A sovereign ruler under 16 is governed by a regency council (`state.regency`) until their sixteenth birthday, their death or a usurpation. There is no regent person and no incapacity regency.
- **Coming of age.** The end is queued for the ruler's sixteenth birthday when the regency starts. A ruler who has been replaced by then leaves it stale; otherwise a ruler who [acceded to the throne](#coronation) is crowned.
- **Weak crown.** A realm under a regency starts no wars and its districts rebel more easily ([rebellion](rebellions-and-throne-wars.md)). It still defends; diplomatic disposition governs subject calls.
- **Usurpation.** Each regency has a yearly chance of 0.0065 (57 usurpations over 8,798 regency-years on the person model) that its protector seizes the throne. With chance 0.93 (53 of 57) the usurper is a kinsman: the ward's dynasty, claim 1. Otherwise a lord protector founds a new dynasty with claim 0 and the weak-crown rebellion check runs. The usurper has a uniform 20–50 age. No deposed claimant is kept. A union junior can be usurped like any realm and leaves its union.

## Coronation

Code: `src/model/history/sim/engine/events/succession/coronation` (`CORONATION.hold`, `.holdDeferred`, `.elevate`).

A coronation is the ceremony, regalia and recognition of a ruler. The realm's own treasury pays. There are two kinds.

**Accession coronation.** Held when a new ruler takes the throne of a realm that already exists and is still sovereign afterwards: by succession, usurpation or regime change, under every government type. It is held once the throne is settled, after any partition, revolt and government review. Lapsed founded titles dissolve at this point, and the realm may found one title (including a recovered duchy) [at or below its own rank](title-hierarchy.md#founding-and-dissolving-founding-coronationelevate); a title above it waits for an elevation.

Not crowned: rulers of realms created at that moment (partition heirs, breakaway and pretender realms, released provinces), the first rulers at world start, and a union junior that merges into its senior.

**Under a regency.** No coronation is held while a council governs. A child who took the throne by one of the accessions above is owed a coronation and is crowned on coming of age at sixteen, at that day's treasury and rank. One who is replaced first is never crowned. A first ruler or a partition heir who starts under a regency was never owed a coronation and gets none.

Deferral to majority is the simpler of the historical practices (Louis XIV acceded at four in 1643 and was crowned at fifteen; Henry VI of England acceded as an infant in 1422 and was crowned at seven; Henry III was crowned at nine within weeks of acceding in 1216).

**Elevation coronation.** Held when a sitting ruler [founds a title](title-hierarchy.md#founding-and-dissolving-founding-coronationelevate) above the realm's rank in the yearly pass. It needs no change of ruler. It must be at least customary at the rank it is priced at, and it is held only if the title is actually created.

**Reference fee.** Every rank has one reference price: `625 / 288` ducats per province times the rank's minimum size.

| Rank | Minimum provinces | Reference fee (ducats) |
| --- | ---: | ---: |
| County | 1 | 625 / 288 (about 2.170139) |
| Duchy | 2 | 625 / 144 (about 4.340278) |
| Kingdom | 8 | 625 / 36 (about 17.361111) |
| Empire | 40 | 3125 / 36 (about 86.805556) |
| Hegemony | 180 | 3125 / 8 (390.625) |

The price rank is the realm's top tier. For an elevation it is the founded tier, which is the realm's new rank: a ruler who founds a kingdom pays a king's coronation.

The rate is the kingdom price divided by the kingdom's minimum size. Prices that double per rank, as CK3's do, grow more slowly than minimum realm size (×2, ×4, ×5, ×4.5), so the fee would become relatively cheaper with rank; scaling by minimum size keeps it roughly proportional to the smallest realm that can hold the rank. The fee is flat within a rank: an empire of 179 provinces pays what one of 40 pays.

These are accepted gameplay calibration prices, not measured medieval coronation tariffs. The kingdom anchor comes from the [mirrored CK3 title defines](https://github.com/jesec/ck3-mod-base/blob/master/base/game/common/defines/00_defines.txt#L913-L937), which give a base price of 500 gold for a kingdom. The [army defines](https://github.com/jesec/ck3-mod-base/blob/master/base/game/common/defines/00_defines.txt#L617-L629) give 0.003 gold per soldier; [military localization](https://github.com/jesec/ck3-mod-base/blob/master/base/game/localization/english/gui/militaryview_l_english.yml) identifies levy upkeep as monthly. The fees were set by matching 0.036 gold per CK3 levy-year to 62.5 g of silver, the campaign year of a part-time soldier at 450 g output per resident-year, which gives 15,625 / 9 g silver per CK3 gold. With `ECONOMY.ducatsPerGram = 1 / 50,000`, the fixed conversion is 5 / 144 ducats per gold, and 500 gold is 625 / 36 ducats. The empire and hegemony fees no longer correspond to CK3's 1,000 and 2,000 gold; they follow this model's tier sizes. Future military upkeep changes do not change these fees.

Equivalence of soldiers, service duration, equipment and provisioning between the two upkeep models is unverified. There is no demonstrated physical coin weight for a CK3 gold unit, so no additional bullion conversion applies. [John's 1199 chancery ordinance](https://sourcebooks.web.fordham.edu/source/1199Johnfees.asp), [Charles the Bold's ducal accounts](https://www.jstage.jst.go.jp/article/jsmes/8/0/8_26/_article/-char/en), and [Van Gelder's study of coronations and inaugurations](https://cris.vub.be/ws/portalfiles/portal/121350664/Van_Gelder_introduction.pdf) support expenditure on legal instruments, regalia, ceremony and political recognition at accession in particular settings. They do not establish universal rank tariffs or scaling by rank.

**Quality.** A coronation resolves to exactly one of five qualities, from the reference fee `B`, the posted treasury `T` and the [safe reserve](armies-and-wars.md#state-maintenance-and-treasury) `S` (two years of surplus). Equality is sufficient.

| Quality | Price | Held when |
| --- | ---: | --- |
| Magnificent | 4 × B | `4B ≤ T − S` |
| Lavish | 2 × B | else `2B ≤ T − S` |
| Customary | B | else `B ≤ T` |
| Humble | B / 2 | else `B / 2 ≤ T` |
| Uncrowned | 0 | otherwise |

The customary ceremony is an obligation paid from whatever cash exists; extravagance is paid only from cash above the safe reserve, which the treasury already treats as excess. Nothing is bought on credit, so a realm in debt is uncrowned. The ×2 steps keep each quality a clearly different outlay, and magnificent stays below the next rank's customary fee from kingdom upward.

**Payment.** The price leaves the treasury once and is recorded as the negative `coronationExpenses` [one-off budget line](armies-and-wars.md#state-maintenance-and-treasury). An uncrowned ruler pays nothing.
