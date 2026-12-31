# Fleet makeup

Scope: `:history`, display only.

The [navy simulation](navies.md) gives each sovereign realm one count of whole ships. The nation page breaks that count down in a tooltip on the ships of its Military line: warships, ship levies, hired ships, tribal boats and support ships, each with its number of ships, and under each one line per kind of ship, most numerous first. The breakdown is worked out when a nation's page is open, for the date on screen, and stored nowhere. Nothing in the simulation reads it, so wars, costs and recorded history do not depend on it.

It works as the [army makeup](army-makeup.md) does and shares its rules (`FORCE` in `src/model/history/force`): every weight is a base plus gains times the signals the realm shows, there are no random numbers, and the lines always add up to the count on the page. The army tooltip shows shares; this one shows ships, because the middle fleet holds eight and a third of all fleets hold four or fewer.

Imported Earth has no navies, so its nation pages have no breakdown.

Code: `FLEET.makeup` in `src/model/history/fleet`; what is read from the coast in `fleet/conditions`; groups, arms and ships in `fleet/catalog`; the page's side in `src/ui/genesis/wiki-bridge/nation-forces` and `src/ui/wiki/stats/nation/NationForceTooltip.tsx`.

## Causes

All the army's [signals](army-makeup.md#causes), and:

| Signals | Read from |
| --- | --- |
| Narrow and open sea | Share of the ocean ports that face another shore across the water, from none at 60% to full at 100%; open sea is the rest |
| Rivers, cold and warm coasts | Share of the ocean ports on a river, in a snowy climate, or in a subtropical or tropical one |
| Island | No land border with another realm |
| Fleet size | Small from 30 ships down to 3, large from 30 up to 300 |
| Stronger rival | The largest fleet of a neighbor by land or across a strait, full at 16 times the realm's own |

## Shipbuilding styles

Before gun ships that sail every ocean replace them, most hulls belong to one of four styles. A realm builds in the style its coast and people score highest for, so its fleet looks like one people's ships. Kinds that every shipyard builds, such as guard boats, round ships, fire ships and everything from the frigate on, have no style.

| Style | Base | What calls for it |
| --- | --: | --- |
| Galleys | 0.35 | Narrow seas 0.4, towns 0.25, republics 0.15 |
| Overlapping planks | 0.1 | Cold coasts 1.3, woods 0.45, open sea 0.25 |
| Flat bottoms | 0.35 | Rivers 0.9, marsh 0.6, farmers 0.2, bureaucracy 0.6, paddy farming and water works 0.8 each, irrigation and intensive farming 0.5 each, scholar officials 0.6, scattered peoples 0.4 |
| Outriggers | 0.05 | Warm coasts 0.4, jungle 0.5, open sea 0.4, islands 0.4, seafaring traditions 0.3 to 0.5 each |

Fleets of more than 30 ships also take in ships of the second-best style, at up to 15% of their usual weight in a fleet of 300. The scores are design values, set so that no style leads everywhere. A realm that conquers a different coast can change its style.

## The five groups

| TL | 1 | 1.5 | 2 | 2.5 | 2.85 | 3.15 | 3.5 | 4.1 | 4.4 | 4.7 | 5 | 5.6 | 6.1 | 6.5 | 7 | 7.8 |
| --- | --: | --: | --: | --: | --: | --: | --: | --: | --: | --: | --: | --: | --: | --: | --: | --: |
| Warships | 35 | 45 | 62 | 70 | 56 | 42 | 42 | 50 | 60 | 74 | 80 | 82 | 78 | 64 | 66 | 70 |
| Ship levies | 45 | 36 | 20 | 10 | 24 | 30 | 24 | 12 | 7 | 5 | 4 | 1.5 | 0 | 0 | 0 | 0 |
| Hired ships | 0 | 9 | 9 | 9 | 12 | 20 | 26 | 28 | 24 | 13 | 7 | 3.5 | 4 | 3 | 1.5 | 1.5 |
| Support ships | 12 | 10 | 9 | 11 | 8 | 8 | 8 | 10 | 9 | 8 | 9 | 13 | 18 | 33 | 32 | 28 |

- **Warships** belong to the state. Bureaucratic, absolute, large and rich realms and juntas keep more.
- **Ship levies** are the ships that ports and coastal districts owe. Feudal and elective monarchies and seafaring, fishing, communal and egalitarian peoples send more.
- **Hired ships** are private ships taken into service, for pay or for prizes. Chartered companies, merchant republics, ruling houses and trading, pirate and contract-minded peoples use the most.
- **Tribal boats** have no curve. A tribal government sails mostly these. A settled realm sails them in proportion to its tribal people, at half the army's rate, fading between TL 3.5 and 5.3.
- **Support ships** carry troops and supplies. Large fleets, islands and rich realms have more, small fleets fewer.

A group under 2% of the fleet is left out, and rounding leaves small fleets with only their main groups.

The anchors behind the curves:

- Of 1,291 entries for English fleets of 1337 to 1360, 31 were the king's ships. Of the 325 with a known type 187 were cogs, 12 barges and 6 galleys (Runyan).
- Of 129 ships listed for the Armada of 1588, 29 were purpose-built warships and 66 were hired or seized merchant ships.
- The orders of battle for Lepanto in 1571 list only galleys, galliots and galleasses: 212 ships on one side, 272 on the other.
- The British navy of 1837 had 78 ships of the first three rates, 110 of the next three, 70 sloops and 22 steamers.
- The United States Navy of 1914 had 34 battleships, 28 cruisers, 50 destroyers, 19 torpedo boats, 36 submarines and 26 auxiliaries. In 1970, 268 of its 743 ships were amphibious or auxiliary; in 2010, 80 of 288.
- The British navy of September 1939 had 15 capital ships, 7 carriers, 66 cruisers, 184 destroyers, 60 submarines and 45 escort and patrol vessels.

The curves between those anchors are design values, set by hand against them.

## Warships by arm

Warships are split by arm first.

| TL | 1 | 1.5 | 2 | 2.5 | 2.85 | 3.15 | 3.5 | 4.1 | 4.4 | 4.7 | 5 | 5.6 | 6.1 | 6.5 | 7 | 7.8 |
| --- | --: | --: | --: | --: | --: | --: | --: | --: | --: | --: | --: | --: | --: | --: | --: | --: |
| Battle line | 70 | 66 | 62 | 58 | 58 | 58 | 57 | 54 | 50 | 38 | 30 | 26 | 18 | 3 | 0 | 0 |
| Cruisers and scouts | 0 | 10 | 18 | 22 | 20 | 18 | 18 | 22 | 26 | 30 | 31 | 33 | 22 | 14 | 8 | 6 |
| Escorts | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 1 | 28 | 46 | 44 | 46 |
| Coastal craft | 28 | 20 | 16 | 16 | 19 | 22 | 23 | 22 | 22 | 30 | 36 | 37 | 17 | 18 | 21 | 23 |
| Submarines | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 12 | 15 | 18 | 17 |
| Carriers | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0.3 | 2.5 | 2 | 2 |

Small, poor, inward-looking and outmatched realms lean to coastal craft; outmatched ones also to submarines. Islands, open seas and traders lean to cruisers and escorts; large, rich and warlike realms to the battle line and carriers.

## Ships

Each kind has a window of tech levels in which it appears, is in full use, fades and is gone. Kinds with no base weight exist only where a cause calls for them. Warships show up to nine kinds, support ships four and every other group two.

| Kind | Ships | What calls for them |
| --- | --- | --- |
| Battle line, every shipyard | Oared war boats, large ocean ships, galleons, ships of the line | Few of the oared war boats where galleys are built |
| Battle line, galleys | Fifty-oared, two-banked, three-banked, heavy war, large war and war galleys, gun galleys | Republics and egalitarian peoples for three banks, wealth and size for heavy galleys |
| Battle line, overlapping planks | Planked sailing warships, shallow warships, high-sided warships | Seafarers and coastal warriors for shallow warships, open sea for high-sided ones |
| Battle line, flat bottoms | Decked war boats, tower ships, covered assault ships, paddle-wheel ships, flat-bottomed warships | Rivers, bureaucracy, engineers and castle builders |
| Battle line, outriggers | Outrigger warships | Coastal warriors |
| Battle line under steam | Steam ships of the line, ironclads, coastal defense ships, battleships, battlecruisers | Small or outmatched realms for coastal defense ships |
| Cruisers and scouts | Scout boats, thirty-oared, light and small war galleys, raiding ships, oared sailing barges, light ocean ships, pinnaces, fast sailing raiders, frigates, sloops of war, corvettes, steam frigates and sloops, protected, armored, light, heavy and missile cruisers | Narrow seas for small galleys, open sea for light ocean ships, pirates and raiders for raiding ships |
| Escorts | Torpedo gunboats, destroyers, destroyer escorts, escort corvettes, missile destroyers, frigates, corvettes | Size and wealth for missile destroyers, small fleets and narrow seas for corvettes |
| Coastal craft | Guard, river and patrol boats, oared barges, fire ships, gunboats, cutters, brigs, schooners, bomb vessels, floating batteries, monitors, torpedo boats, river gunboats, minelayers, minesweepers, minehunters, motor torpedo boats, submarine chasers, missile boats, ocean patrol ships, uncrewed boats | Rivers and marsh; stronger rivals; fortress builders for floating batteries |
| Submarines and carriers | Coastal, ocean, diesel, nuclear attack and ballistic missile submarines; seaplane, aircraft, escort and helicopter carriers | Large realms for nuclear submarines and aircraft carriers |
| Ship levies | Oared war boats, fishing boats, outrigger boats, shallow warships, galleys, trading ships, high-sided traders, barges, gunboats, coasters | The coast and its people |
| Hired ships | Round ships, galleys, flat-bottomed and high-sided traders, heavy cargo ships, large ocean ships, armed merchant ships, company ships, privateers, pirate ships, chartered steamers, armed merchant cruisers, armed trawlers, chartered cargo ships and tankers | War and piracy for privateers, chartered companies for company ships |
| Tribal boats | War canoes, raiding, sewn-plank, fishing, skin and reed boats, outrigger, double-hulled and river canoes, swivel-gun boats | Woods, snow, marsh, warm coasts, rivers |
| Support ships | Troop and horse transports, supply ships, dispatch boats, state barges and yachts, sacred ships, hospital, survey, training and repair ships, colliers, tugs, icebreakers, submarine tenders, oilers, landing ships, amphibious assault ships | Horses, courts, sea worship, charity, learning, icy coasts |

Names are plain descriptions. No ship is named after a people or place on Earth, and types that belong to one region go by what they are; `fleet-makeup.smoke.test.ts` checks both. The catalog's keys keep the real type:

| Shown | Real type |
| --- | --- |
| Two-banked, three-banked and heavy war galleys | Bireme, trireme, quinquereme |
| Large war galleys | Dromon |
| Small war galleys, gun galleys | Galliot, galleass |
| Fast sailing raiders | Xebec |
| Shallow warships | Longship |
| High-sided warships and traders | Cog |
| Heavy cargo ships, oared sailing barges | Hulk, balinger |
| Flat-bottomed warships and traders | Junk |
| Large and light ocean ships | Carrack, caravel |

## How alike fleets are

Measured on 825 fleets in 16 worlds (four seeds, starting tech levels from 1.47 to 7.8). Two fleets of one world and date share 16 to 41% of their ships by kind, 21 to 53% where they are neighbors. In almost every world at most 1 pair in 30 lists the same fleet, and those are mostly fleets of one or two ships.

## Limits

- The simulation gives every ship the crew of a large warship and has no hired fleets, transports or commerce raiders. The breakdown describes the ships; it does not change what they do.
- Tech levels follow the capital, so one fleet can mix ships from neighboring eras while one fades and the next comes in.
- The gains are design values, chosen so that the shares match the anchors above and special ships stay special.
