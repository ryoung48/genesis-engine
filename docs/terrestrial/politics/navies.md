# Navies and naval warfare

Scope: `:history`. Code: `engine/military/navy` (`NAVY`), sea crossings in `engine/military/passage` (`PASSAGE`), with the budget split in `engine/military/recruitment`, naval engagements in `engine/military` (`MILITARY.fightNaval`) and `engine/events/battle`, and blockades in `engine/events/siege`. See [armies, battles and war settlement](armies-and-wars.md) for the land rules these extend.

Every sovereign with an urban center on an ocean coast spends part of its readiness budget on a fleet of whole ships. Fleets commit to wars beside troops, carry armies over water, fight naval engagements, and decide whether a besieged port is fed by sea. There is no commerce raiding, and there are no hired fleets, storms or sailing seasons.

## Ports and reach

A province is a **port** when its coast touches an ocean: `provinceWaterBody[p] ≥ 0` holds that ocean, taken from the generated `settlementWaterLandmarks`. Lakes and enclosed seas make no ports, so a realm without an ocean coast keeps no navy.

A realm can keep a navy only if at least one of its ports is an **urban center**, a province with 1,000 or more urban residents (the town tier of `SETTLEMENT_TIER`, also the [market center](../population/market-regions.md#centers-and-territory) threshold). A port's settlement stands on the ocean shore itself, so its town faces the ocean. Without such a town the realm's ports count for nothing below: its port share and port count are 0, it builds no ships and it reaches no ocean. With one, all its ports count, whatever their size. The check follows every census, conquest and sack. A realm that loses its last ocean town reaches no ocean from then on and decommissions its ships at its next yearly army step.

Earth imports carry no such data, so they have no ports and no navies.

A realm's ships **reach** an ocean when it can keep a navy and owns at least one port on it. Ships belong to the realm and are committed to wars, never to a province or ocean. An engagement or blockade uses only committed ships of realms that reach the ocean concerned.

## Naval share and whole-ship targets

For each sovereign, over its realm provinces:

- `S` is the share of provinces that are ports, or 0 when none of them is an urban center.
- `L` is the share of provinces adjacent by land to a province of another sovereign whose relation is `NONE` or `WAR`. Allies, subjects, overlords, union partners and colonies do not count.

```text
naval share  = 0.2 × S / (S + L)              (0 when S = 0)
navy money   = naval share × B
ship price   = crew(TL) × 400 g × price scale        (home upkeep, crew plus hull)
sailor pool  = 0.01 × coastal manpower
target ships = min(floor(navy money / ship price), floor(sailor pool / crew(TL)))
army budget  = B − target ships × ship price
```

Crews come only from port provinces. Coastal manpower is the realm's [manpower](armies-and-wars.md#enrollment-and-recruitment) summed over its ports, so each port also counts less the farther it is from the capital. The sailor pool is separate from the army's [enlisted share](armies-and-wars.md#enrollment-and-recruitment): coastal seafarers and inland recruits were largely different people, so sailors are not counted against it. Navy money the sailor pool cannot crew stays in the army budget.

`B` is the readiness budget the army also draws on (`0.75 × max(0, civilian surplus)`), and the price scale is `(output per resident / 450)^0.5 × ducats per gram`. A realm that can already pay for its whole enlisted share keeps the same army with or without a navy; a poorer one loses the soldiers its ships cost. A budget too small for one ship goes to the army. Exposure is cached per realm and refreshed when the hierarchy or any relation changes. Rebellion previews apply the same split to each prospective territory; a province outside the previewed territory that shares its current sovereign counts as hostile, because it becomes a separate realm.

## Ships, crews and upkeep

| TL | 0 | 0.5 | 1.4 | 2.0 | 2.5 | 3.15 | 4.1 | 5.0 | 6.1 | 7.0 | 7.15 | 7.8 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Crew per ship | 12 | 25 | 50 | 100 | 130 | 130 | 200 | 800 | 800 | 2,730 | 2,730 | 2,730 |

Crew interpolates linearly and uses the realm capital's current TL (a monotone fit of the trireme, longship, HMS Victory, Dreadnought, USS Iowa and Ford figures, so crew never falls as TL rises; see the appendix of the growth document). Each crew member has combat strength 1, as a soldier does: a fleet's strength is whole ships × crew.

`state.shipsCurrent` holds fractional build progress `h`. The fleet that exists, fights and is billed is `round(h)` whole ships. `h` recovers toward the target in the realm's [yearly army step](armies-and-wars.md#enrollment-and-recruitment) by the same exponential rule as the army, at 0.25 per year in peace or war, so the first ship of a build from nothing is delivered after `ln 2 / 0.288 ≈ 2.4` years. The money for unbuilt ships is saved, not passed to the army. When the step finds the target below `round(h)`, `h` drops to the target and each ship removed counts as a decommission. A target that wobbles around an integer boundary can therefore decommission and rebuild ships; the report counts it. Initial fleets start at their full target.

Billing is `crew × 400 g` per ship-year at home and `crew × 1,250 g` on campaign, times the price scale: 200 g and 625 g a year for each of the crew, plus as much again as hull upkeep for construction, repairs and stores. Hulls are charged as continuing wear and tear, the way Parliament voted them, rather than as a one-time purchase. The yearly army step bills the whole ships held at the start of the year, at the home price for the part of the year at peace and the campaign price for the part at war, into `navalExpenses`; it shows as its own "Navy maintenance" treasury row. Naval upkeep accrued so far this year counts against a participant's cash like army upkeep.

## War commitment

Each member commits whole ships to each war: its whole fleet times the same [commitment fraction](armies-and-wars.md#commitments-and-coalition-strength) its army uses, rounded by largest remainder so a nation's commitments sum to its fleet. The figure is computed when read and never stored. A realm at war pays the campaign price for its whole fleet. A side's ships are its members' committed ships; the army's square-root attendance rule models foraging and does not apply at sea.

## Crossing water

An army walks wherever land takes it and needs a fleet everywhere else.

| Rule | Value |
| --- | --- |
| Land route | Provinces that share a border, held by a member of the war or by nobody. Neutral realms do not let an army through. Province adjacency also joins facing coasts; `PROVINCE_LINKS.byLand` tells the two apart. |
| Sea route | Tried only when no land route exists. It adds links between adjacent provinces on the same ocean. Both ends are ports, so enclosed seas and lakes cannot be crossed. |
| Ships needed | The side has at least one committed ship that reaches the ocean crossed. Without one the target is out of reach; if neither side can reach any target, the war ends for want of one. |
| Lift | One soldier per crew member. A side whose lead's capital has no land route to the place it fights at fields at most its fleet's lift, in battles, sieges and relief alike, whether it attacks or defends. A defender with no ships does not appear; its garrison still fights. |
| Time | 30 km a day × mobility on land, 90 km a day × sea mobility afloat, plus 5 days to load and 5 to land for each crossing. |
| Interception | If the enemy has a committed ship that reaches the ocean, it catches the convoy with 50% chance. The naval engagement below is fought off the landing province, with the crossing side attacking. |
| Turned back | A convoy that loses its battle, or every ship, returns to the port it left. |
| Through | Otherwise it lands 5 days later and fights as planned, with no second interception. |
| Drowned | The troops aboard fall by the side's ship loss share × the 40% crew death share. |
| Beaten ashore | An army beaten in a landing, or whose siege overseas fails, goes back to the port it left. |

The same rules bound who fights whom. A realm declares war on a neighbour only if it can bring at least one soldier there, its threat counts no more troops than it could ship, and a raid over water needs ships and takes no more men than they carry. Wars already under way at the start of a history have occupied land only across land borders.

Sea mobility is 1 to TL 5.0, 4 at TL 6.1 and 6 from TL 7.0, interpolated between.

## Naval engagement

A naval engagement is a battle `kind: "naval"` chosen like the field kinds.

| Rule | Value |
| --- | --- |
| Eligible | The war's target province is a port and each side has at least one committed ship that reaches its water body. An attack that itself came by sea is not eligible: it has already run the [interception](#crossing-water). |
| Weight | `0.90 × c`, `c` the mean port share `S` of the two war leads. Takes part in the same normalization as river crossing, with no terrain and no kind multiplier. A siege stays at 95% when eligible. |
| Resolution | The field resolver with ship-strength coalitions: each reaching member enters with ships × crew as both its headcount and its strength. Base losses `N × 0.10 × share^1.5`, deployment shortfall 0, the land rout chance, pursuit 30–70% of what remains of the routed side. |
| Ship losses | A side's loss `x`, scaled to its ships, becomes `floor(x)` ships plus one more with probability `x − floor(x)`. Lost ships are split among members by committed ships. |
| Crew deaths | 40% of the lost ships' crews die, taken from rural population through the same path as soldier casualties. |
| Conquest | `CONQUEST.apply` with `occupies: false`: no occupation, restoration, plunder or sack. The war score receives half the loser's loss share. Settlement checks, endings, delay and initiative run as for a land battle. |
| Location | Off the coast of the war's current target province, on its water body. Nothing in the province changes. |

The `battle` record carries `kind: "naval"`, the province, `waterBody`, ships and crews per side, ships lost and crew deaths; for a convoy also the ports it sailed between, the men aboard, those drowned and whether it got through. Land battles and sieges carry the ports too when the attacker came by sea. Timelines say "in a naval battle off the coast of <province>". If an engagement finds a side with no ship in reach it is refused and counted as a reach violation; the history report requires zero.

## Sea supply and blockade

`Siege.seaSupplied` is set when a siege begins. For a port target it starts `false` (blockaded) when the besiegers have at least one committed ship that reaches the port's water body and the defenders have none; otherwise it starts `true`. Non-port targets have `seaSupplied = false`. A port town is fed by ordinary shipping, which needs no fleet; only a blockading fleet stops it.

While supplied, modified siege rolls of 10–13 (supplies and food shortages) are stalemates. Water shortage still happens, because wells and cisterns are inside the walls. Shortages already recorded stay.

After relief each phase can add one beat, 10% chance:

| Beat | Trigger | Effect |
| --- | --- | --- |
| `blockade imposed` | Supplied; the besiegers have a reaching committed ship. | Uncontested if the defenders have none; otherwise a naval engagement with the besiegers attacking. A non-inconclusive besieger win blockades the port. |
| `blockade broken` | Blockaded; the defenders' reaching ships are at least 50% of the besiegers'. | A naval engagement with the defenders attacking. A non-inconclusive defender win restores supply. |

At the start of each phase a blockaded siege whose besiegers no longer hold a reaching committed ship returns to supplied. Blockade engagements apply ship and crew losses but add nothing to the battle score, like every other siege beat. The `siege started` record carries `seaSupplied`, `waterBody` and the reaching ship counts; timelines show how the siege began and each blockade beat.

## Threat

`MILITARY.threat` adds each side member's fleet strength (whole ships × crew, divided across its current wars as troops are) to its attended troop force before the cubed share. Ships count wherever the war would be, with no water-body check, but an attacker's troops are capped by its [lift](#crossing-water) when it can only come by sea. A crew member fights like a soldier but costs about six and a half times as much at 300 g of output per head once the hull is paid for, so a navy is by far the costlier way to buy force. War declarations, peaceful annexation and alliance checks, buy-off and indemnity chances, and interregnum targets inherit it. A rebellion preview gives the crown and the rebels the ships each would hold after splitting the overlord's current fleet by port-province count. Strength exhaustion, the `no troops` ending and the rule that an unarmed realm cannot join a war stay troop-only.

## Realm changes

- **Annexation.** The fleet and war commitments disappear (peace terms, peaceful annexation, any other loss of sovereignty).
- **Splits.** Rebellion and faction release, partition, interregnum and cut-off districts divide the old realm's whole ships among it and the new realms by port-province count, largest remainder; a part without an ocean town counts no ports, so it gets no ships unless no part has one. New realms start at their share; the old realm keeps `h` minus the ships given away, with its fractional part. Each then builds or decommissions toward its own target.

## Record and reports

Census snapshots carry each realm's whole ships; naval upkeep is the `navalExpenses` budget row. The nation page shows a "Ships" figure, with the kinds of ships worked out from the finished count (see [fleet makeup](fleet-makeup.md)), and the "Navy maintenance" row. `pnpm report:history` adds a per-window `navy` section: naval share of military spending (mean and p10/p50/p90 over realms with an ocean town), the share of realms with ships, ships per realm, naval upkeep over revenue, engagements (count, share of battles, outcome mix), ships lost and crew deaths, port sieges split by start state and defender fleet, decommissions, reach violations, blockade beats, and crossings with those intercepted, turned back and the men drowned.

The map draws fleets beside armies; see [campaigns on the map](armies-and-wars.md#campaigns-on-the-map).

## Constants

| Constant | Value | Basis |
| --- | --- | --- |
| Naval share cap | 0.2 of the readiness budget | The most naval power, Britain, spent about 20–36% of military money on the navy; the Seven Years' War navy took about a quarter of war spending, and the French navy 5–6% of the state budget, 1715–1789. The cap is a share of the whole readiness budget, most of which a realm at peace leaves unspent, so it is lower than a share of actual military spending. Over three worlds of 100 years, the median realm with ships puts 18% of its peacetime military upkeep into them at a leading TL of 3.15 and 28% at 5.0, inside the British range. It rises to 40–47% at TL 6.1 and 7.0, above it. |
| Land-border weight | 1 | **Assumption.** A land invasion cannot be avoided, while a sea threat can be waited out. Lowered from 2 so port-heavy realms with land neighbours still build ships. Checked by the naval-share distribution in the report. |
| Crew curve | 60 / 200 / 250 / 375 | 867: longships carried 30–80 men, 60–70 typical for war. 1300: Michael of Rhodes' war galley (1401) about 215 men. 1500: the Armada about 29,500 men on about 130 ships. 1800: 120,000 men voted for about 320 ships in commission in 1805. |
| Sailor share | 0.01 of coastal manpower | The Royal Navy's peak, about 113,000 seamen and 31,400 marines (138,000 active in 1813), was about 0.9% of the roughly 16 million people of Britain and Ireland in 1801; it is the highest naval share of the sailing era. By the 1780s the British and French fleets already needed all the seamen their countries had (Frykman 2009), and the Dutch could crew only two-thirds of theirs in 1780–1784, so the limit is the seafaring population, not money. France's maritime registry (classes, 1668–1670) called one class in about three each year and classed 16,000–17,000 sailors a year in 1756–1760. All of Britain counts as coastal, so 1% of coastal manpower sits just above its peak. |
| Hull upkeep | 1 × crew pay | Parliament voted navy money per man per month in heads: wages, victuals, wear and tear (hulls, repairs and building) and ordnance. Wear and tear alone was about £3 per man per month by 1808 against victuals of 19s (Commons, 3 February 1809), ordnance was 7s in 1820, and the whole rate rose from £4 in the 1660s to about £7, so hull and guns took roughly half of the navy's money. A 74-gun ship cost about £44,000–50,000 to build in 1789–1793 (£62,000 in 1816), about a year of its roughly 590 men's pay at £81 each. Any value from 0.7 to 1 is defensible from these mixed-year figures. |
| Crew prices | 200 g home, 625 g campaign | A sailor at sea cost about 2.7× a soldier at home (£81 against £25–35 a year), close to the 3.1× between the campaign and home prices. Sailors cost more than soldiers here because a crew is kept and paid all year, while the soldier's price averages in men who serve part of the year or feed themselves. |
| Build rate | 0.25 per year | A 74 took about 3 years from laying down to launch and about 4 from order; France grew from about 23 to about 196 ships in about 10 years under Colbert. |
| Naval kind weight | 0.90 × c | **Assumption.** Raised from 0.30 to move the naval share of battles from 1.2–2.1% to 2.7–7.3%. Wikipedia's battle lists give roughly 4–10% by century (10th–18th), a crude count that mixes sieges and uneven coverage. A port town that is siege-eligible still takes 95% of selections, so the weight mostly acts on ports that are not towns. |
| Naval base loss | 0.10 × share^1.5 | Half the land scale with the land exponent: about 3.5% per side in an even fight, matching Ushant 1778, Chesapeake 1781 and Gravelines 1588. |
| Naval rout pursuit | 30–70% of what remains | A routed loser loses 34–72% in total, bracketing Trafalgar and Lepanto. |
| Crew death share | 0.40 | Trafalgar about 25% of the lost ships' crews, Lepanto about 55%. |
| Naval score weight | 0.5 | **Assumption.** At full weight a defender's battle part could win a war at sea alone. Checked by the war-ending mix. |
| Blockade beat chance | 0.10 per phase | **Assumption.** Mirrors siege relief (0.06), higher because a fleet already present is easier to commit. |
| Break threshold | 0.5 of besieger ships | **Assumption.** Mirrors relief's 0.25 strength threshold, doubled because a fleet must face the blockaders directly. |
| Lift | 1 soldier per crew member | The Armada left Lisbon with 19,315 soldiers and 10,138 sailors on 141 ships, and the French sailed for Egypt in 1798 with 35,000–40,000 soldiers and 10,000 sailors, so 2–4 soldiers per sailor; but both counts lean on hired merchantmen, which the model does not have, and its crew figure is that of a warship, which includes marines and gun crews. |
| Sailing speed | 90 km a day | About 2 knots. Casson (1951) has ancient ships making 4–6 knots over open water with the wind and 2–2.5 or less against it. The low end, because a fleet with troops aboard keeps to its slowest ship and waits for wind. |
| Sea mobility | 4 / 6 | 8 knots and 12 knots. The slow Atlantic convoys of the Second World War made 8 knots or less, and fast ones seldom passed 12. |
| Loading, landing | 5 days each | Edward III landed at Saint-Vaast on 12 July 1346 and marched on 18 July. Loading is **assumed** equal. |
| Interception chance | 0.5 | **Assumption.** Fleets often missed each other: the French reached Egypt in 1798 past Nelson's search. |
| Shortages suppressed when supplied | Supplies, food | Sea supply replaces both; water stays. |
