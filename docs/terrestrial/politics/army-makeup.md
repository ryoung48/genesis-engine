# Army makeup

Scope: `:history`, display only.

The [army simulation](armies-and-wars.md) gives each sovereign realm one soldier count. The nation page breaks that count down in a tooltip on its Military line: regulars, levies, mercenaries and tribesmen, each with its share of the army, and under each one line per kind of troops with its own share of the whole army, largest first. The breakdown is worked out when a nation's page is open, for the date on screen, and stored nowhere. Nothing in the simulation reads it, so wars, costs and recorded history do not depend on it.

It uses no random numbers: the same realm at the same date always gives the same answer. Soldiers are split with `MATH.apportion`, so the groups always add up to the army size on the page. The percentages are rounded the same way: the groups add up to 100% and the lines under a group add up to its share.

Imported Earth has no simulated army, so its nation pages have no Military line and no breakdown.

Code: `ARMY.makeup` in `src/model/history/army`; the rules shared with the [fleet makeup](fleet-makeup.md) in `src/model/history/force`; what is read from a realm in `army/conditions`; groups, arms and units in `army/catalog`; the page's side in `src/ui/genesis/wiki-bridge/nation-forces` and `src/ui/wiki/stats/nation/NationForceTooltip.tsx`.

## Causes

Every weight below is `base + Σ (gain × signal)`, where a signal is a number from 0 to 1 that the realm shows:

| Signals | Read from |
| --- | --- |
| Land | Share of the realm's people on open grassland, woodland, jungle, desert, hills and plateaus, mountains, marsh, snowy climates and ocean coast; share in towns (full at 30%); share living by farming, herding and foraging |
| Horses | Provinces where herds have [arrived](../population/farming.md), raised by open land, herding, horses as a local good and the horse breeder tradition, lowered by jungle, mountains and woods |
| Camels, elephants, iron, oil | Herds in desert; ivory made in a subtropical or tropical province; iron and petroleum as local goods |
| Government | Its family and type |
| Culture and religion | Share of the people whose culture has each [ethos or tradition](../people/ethos-and-traditions.md), or whose religion has each [tenet](../people/religion-and-doctrines.md#tenets) |
| Realm | Population (large from 2 to 40 million, small from 1 million down to 100,000, for a world of 300 million; the bounds grow with the world's people); revenue per person against the ordinary realm's on the same date (fully rich at 2.8 times, fully poor at a third); empty treasury, war, fleet, share of people outside the main culture |
| Neighbors | Herders, horses and mountain people just beyond the border, for hired troops |

The tech level is the capital's.

Customs and beliefs have strong gains, mostly between 0.5 and 3 on a single unit, so a custom that a whole people share can make its unit the largest in the army. Their gains on the four groups are smaller, up to 0.8 with a few exceptions, because a group is a large part of the army: without that limit a faith that forbids war would leave an army of nothing but hired troops.

## The four groups

Each group has a curve over tech level, multiplied by its causes:

| TL | 1 | 1.5 | 2 | 2.5 | 2.85 | 3.15 | 3.5 | 4.1 | 4.4 | 4.7 | 5 | 5.6 | 6.1 | 6.5 | 7 | 7.8 |
| --- | --: | --: | --: | --: | --: | --: | --: | --: | --: | --: | --: | --: | --: | --: | --: | --: |
| Regulars | 10 | 18 | 25 | 42 | 38 | 28 | 30 | 40 | 50 | 66 | 66 | 60 | 52 | 52 | 62 | 74 |
| Levies | 87 | 77 | 69 | 46 | 50 | 63 | 56 | 36 | 22 | 18 | 27 | 37.5 | 47 | 47.5 | 37 | 23.5 |
| Mercenaries | 0 | 4 | 6 | 12 | 12 | 9 | 14 | 24 | 28 | 16 | 7 | 2.5 | 1 | 0.5 | 1 | 2.5 |

- **Levies** are called up from field and town. Conscripts and reservists take their place from about TL 5. Feudal and elective monarchies, communal and egalitarian cultures, small realms and realms at war call up more; elected governments, juntas and pacifist faiths fewer. Faiths that bind their people into one community call up more.
- **Mercenaries** peak around TL 4.1 to 4.4. Merchant republics, ruling houses and chartered companies hire the most; wealth, big towns and pacifist faiths raise the share. Poverty, an empty treasury, ascetic faiths and isolationist customs cut it.
- **Tribesmen** have no curve. A tribal government fields mostly tribesmen (weight 130 against the regulars' 7 to 50) and no levies. Any other realm fields them in proportion to the people who still live as tribes, counted as provinces where herding and foraging feed at least half or that lie below the tech level of settled government. They fade between TL 4.5 and 6.5 in settled realms.
- **Regulars** are what is left. Large and rich realms, absolute monarchies, juntas, elected governments and bureaucratic or warlike cultures keep more.

A group under 2% of the army is left out.

The anchors behind the curves:

- Alexander's foot in 334 BC was 12,000 Macedonians, 7,000 allies, 5,000 mercenaries and 8,000 tribal foot, with 5,100 horse (Diodorus 17.17).
- At Bouvines in 1214 town militia made up about half of the French army, knights and sergeants about a quarter.
- Florence hired 84% of its cavalry in 1325 (Leeson and Piano). Foreigners were 18 to 31% of the French infantry from 1643 to 1789 (Wilson).
- More than 60% of country-years from 1816 to 2000 had conscription, and about 80% before the First World War. Democracies use it 12 points less often (Asal, Conrad and Toronto).

The curves between those anchors are design values.

## Regulars by arm

Regulars are split by arm first. Foot takes the rest.

| TL | 1 | 1.5 | 2 | 2.5 | 2.85 | 3.15 | 3.5 | 4.1 | 4.4 | 4.7 | 5 | 5.6 | 6.1 | 6.5 | 7 | 7.8 |
| --- | --: | --: | --: | --: | --: | --: | --: | --: | --: | --: | --: | --: | --: | --: | --: | --: |
| Horse and camels | 0 | 14 | 16 | 20 | 34 | 42 | 42 | 38 | 33 | 28 | 20 | 14 | 7 | 1 | 0 | 0 |
| Elephants | 0 | 1 | 3 | 3 | 3 | 3 | 3 | 2 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| Artillery | 0 | 0 | 2 | 4 | 4 | 4 | 5 | 6 | 7 | 8 | 10 | 14 | 20 | 18 | 11 | 8 |
| Guard | 25 | 20 | 14 | 8 | 8 | 10 | 9 | 6 | 5 | 4 | 4 | 3 | 2 | 1.5 | 1.2 | 1 |
| Engineers and supply | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 1 | 2 | 4 | 8 | 14 | 28 | 36 | 42 |
| Tanks | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0.5 | 6 | 8 | 7 |
| Aircraft | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 1 | 4 | 5 | 6 |

The horse row is for a realm with typical horse land and scales with the realm's own: a realm on open steppe can reach 90%, and one without horses fields none. Anchors: cavalry was about 21% of the Roman imperial army, a quarter to a third of Byzantine armies, a third of western European field armies in 1660 and a quarter by 1760. The French army was about 40% artillery in 1918. Tanks and aircraft grow with size, wealth, oil and a one-party state or junta, and shrink in small or poor realms. Combat troops were 53% of a United States army in 1918, 39% in 1945 and 36% in 2021 (McGrath; Congressional Budget Office).

## Units

Each unit has a window of tech levels in which it appears, is in full use, fades and is gone, a base weight, and causes. Some also need something they cannot do without: riders need horses, camel riders need desert herds, marines need a coast and a fleet. A unit with no base weight exists only where a cause calls for it.

An army shows the heaviest unit of every arm first, and the two heaviest kinds of artillery, then others by weight, with units counted twice when one cause makes up at least a fifth of their weight. The number of kinds grows with the regulars, `2 × log10(soldiers) − 1` between 2 and 12. Levies show up to three kinds, mercenaries two and tribesmen four. Units under 1% of their group or 10 soldiers are dropped, and the soldiers of dropped units go to the ones shown in the same arm.

| Kind | Units | What calls for them |
| --- | --- | --- |
| Foot before guns | Spearmen, axemen, archers, slingers, javelin throwers, swordsmen, armored infantry, shield infantry, close-order spearmen, crossbowmen, longbowmen, pikemen, halberdiers, greatswordsmen | Woods for axes and bows, hills and herding for slings, iron and smiths for swords and armor, towns and republics for crossbows and close order, archery and hunting customs for longbows, mountains and republics for pikes |
| Foot with guns | Fire lancers, hand gunners, arquebusiers, musketeers, line infantry, grenadiers, light infantry, rifle infantry, machine gunners, motorized and mechanized infantry, paratroopers, special forces | Mostly the era; towns for early guns, wealth and open land for armored vehicles, small and poor realms for trucks and light infantry |
| Horse | Chariots, light cavalry, horse archers, armored lancers, knights, order knights, mounted crossbowmen, camel riders, camel gunners, pistol cavalry, cuirassiers, dragoons, mounted rifles | Herding and grassland for horse archers, feudal or elective crowns and a knightly code for knights, a ruling religious order for order knights, large realms and iron for armored lancers |
| From land or custom | Hill, jungle and marsh fighters, forest skirmishers, poison archers, desert scouts, ski troops, mountain troops, sea raiders, marines, champions, temple warriors, warrior monks, veterans, border guards and border troops, fortress garrisons, internal security troops | The land they are named for, or a tradition, tenet or government |
| Guards | Chief's companions; royal, civic, state, party, temple, governor's, foreign and mounted guards; locally raised regiments | Government; mixed peoples and foreign customs for a foreign guard |
| Modern support | Engineers, supply troops, medical corps, signals troops, tank crews, airplane, helicopter and drone crews | The era; charity, healing and pacifist faiths for a medical corps; learning and wealth for signals; open land, size, wealth and oil for tanks; small realms and war for drones |
| Levies from the land | Spearmen, archers, slingers, javelin throwers, axemen, horsemen, camel riders, hill clansmen, jungle hunters, marsh fighters, boat crews, billmen | Woods for bows and axes, hills for slings and javelins, horses and grassland for horsemen, and the land each is named for |
| Levies from towns, kin and faith | Town militia, crossbowmen, kin bands, holy volunteers, armed pilgrims | Towns; honored ancestors and strong kinship; zeal; a pilgrimage tenet |
| Levies with guns | Militia pikemen and musketeers, mounted militia, conscripts, reservists, home guard, party militia | The era; horses for mounted militia; small or isolationist realms for a home guard; a one-party state for a party militia |
| Mercenaries | Spearmen, archers, crossbowmen, pikemen, arquebusiers, cavalry, horse archers and hill fighters, foreign regiments, foreign volunteers, security contractors | Horses, herders and mountain people beyond the border |
| Tribesmen | Spearmen, archers, horsemen, horse archers, camel riders, gunmen, hunter scouts, hill clansmen, forest and jungle warriors | The land and how its people live |

### Artillery

Artillery goes by its weapon.

| Weapon | TL in use | What calls for it |
| --- | --- | --- |
| Battering rams | 1.4–3.3 | Every siege |
| Siege towers | 1.7–3.8 | Large realms, woodland |
| Bolt throwers | 2.2–3.7 | Bureaucratic and drilled armies, fortress builders |
| Catapults | 2.2–3.3 | Towns, artisans |
| Rope-pulled trebuchets | 2.65–3.6 | Many hands |
| Counterweight trebuchets | 3.3–4.05 | Towns, castle keepers |
| Bombards | 3.65–4.35 | Iron, a full treasury |
| Organ guns | 3.7–4.6 | Metalworkers, towns, republics |
| Rocket carts | 3.6–4.7 | Archery and scholarly customs |
| Culverins | 3.95–4.75 | Open land, iron |
| Falconets | 4–4.85 | Mountains, hills, marsh, small realms |
| Siege cannons | 4.05–5.4 | Large realms, fortress builders |
| Siege mortars | 4.1–5.8 | Towns, castles and strongholds |
| Field cannons | 4.5–5.7 | The era |
| Field howitzers | 4.6–5.8 | Hills, woodland |
| Galloper guns | 4.6–5.95 | Horses and open land |
| Mountain guns | 5.1–6.9 | Mountains |
| Rifled field guns | 5.35–6.2 | The era, iron |
| Heavy howitzers | 5.75–6.9 | Iron, large realms |
| Quick-firing field guns | 5.85–6.75 | The era |
| Railway guns | 5.95–6.7 | Large realms, iron |
| Trench mortars | 6–6.8 | Jungle, marsh, small realms, war |
| Anti-aircraft guns | 6.15–7.1 | Towns |
| Anti-tank guns | 6.25–7 | Open land |
| Towed howitzers | 6.3 on | Mountains, jungle, small and poor realms |
| Rocket launchers | 6.35 on | One-party states, war, large realms |
| Self-propelled howitzers | 6.45 on | Open land, wealth, oil |
| Anti-aircraft missiles | 6.7 on | Towns, wealth, small realms |
| Ballistic missiles | 6.7 on | Large realms, one-party states, juntas |

Rams and towers date from the ninth century BC, catapults from 399 BC, rope-pulled stone throwers from the fourth century BC in China and the early Middle Ages farther west, counterweight trebuchets from the twelfth century. True heavy bombards appear in 1362, multi-barrel guns in 1339, mortars in the late fourteenth century, culverins by 1450 and rocket carts in 1409. Horse-drawn light guns became regular units in the late eighteenth century, rifled guns came into service in the 1850s, quick-firing guns in 1897, and anti-aircraft missiles in the 1950s.

## Names

No unit is named after a people or place on Earth. `army-makeup.smoke.test.ts` checks the list against the best-known such names. Words that name a weapon or a way of fighting are kept even where they were borrowed from one language, such as culverin, howitzer and cuirassier.

## Limits

- Slave soldiers are left out, as slaves are left out of [trade goods](../trade-goods.md).
- Order knights and party guards depend on governments that few worlds have.
- The gains are design values, set so that the shares match the anchors above and so that special troops stay special.

## How common each kind is

Measured on 10,461 realms at two dates 50 years apart in 20 worlds (four seeds, starting tech levels from 1.47 to 7.8), as the mean share of the army in percent.

Settled realms:

| TL | Realms | Regulars | Levies | Mercenaries | Tribesmen |
| --- | --: | --: | --: | --: | --: |
| 0–1.7 | 1,198 | 8 | 62 | 2 | 27 |
| 1.7–2.7 | 1,881 | 20 | 57 | 8 | 15 |
| 2.7–3.5 | 607 | 22 | 49 | 12 | 16 |
| 3.5–4.3 | 353 | 26 | 38 | 21 | 15 |
| 4.3–5.2 | 371 | 43 | 20 | 15 | 22 |
| 5.2–6.3 | 493 | 47 | 40 | 2 | 11 |
| 6.3–7.3 | 780 | 59 | 41 | 0 | 0 |
| 7.3 up | 306 | 75 | 22 | 3 | 0 |

Tribal realms:

| TL | Realms | Regulars | Mercenaries | Tribesmen |
| --- | --: | --: | --: | --: |
| 0–1.7 | 3,196 | 5 | 0 | 94 |
| 1.7–2.7 | 856 | 11 | 1 | 87 |
| 2.7–3.5 | 281 | 12 | 1 | 86 |
| 3.5–4.3 | 113 | 12 | 2 | 86 |
| 4.3–5.2 | 26 | 19 | 2 | 78 |

Cavalry of every group together, as a percent of the army, in the middle realm of each kind (6,172 realms at one date), by the realm's own tech level:

| TL | Settled realms | Realms where at least half the people herd |
| --- | --: | --: |
| 1.7–2.2 | 2 | 53 |
| 2.2–2.7 | 20 | 75 |
| 2.7–3.5 | 21 | 76 |
| 3.5–4.3 | 25 | 75 |
| 4.3–4.7 | 33 | 71 |
| 4.7–5.2 | 13 | 55 |
| 5.2–6.3 | 6 | 29 |
| 6.3 up | 0 | 0 |

Most realms lag behind the leading one, so a world looks less mounted than its date. The middle settled realm has 1% cavalry in worlds at TL 3.15, 9% at 3.5 to 4.1, 17% at 4.4 to 4.7, 24% at 5 to 5.4, 11% at 6.1 to 6.6 and none from 7.2.

Percent of all realms with a unit among their regulars:

| Unit | 1.7–2.7 | 2.7–3.5 | 3.5–4.3 | 4.3–5.2 |
| --- | --: | --: | --: | --: |
| Horse archers | 25 | 44 | 40 | 4 |
| Knights | 0 | 24 | 41 | 2 |
| War elephants | 8 | 12 | 17 | 0.3 |
| Longbowmen | 0 | 3 | 11 | 0.8 |
| Camel riders | 0.9 | 0.8 | 1.3 | 1.8 |
| Temple warriors | 3 | 3 | 4 | 0.5 |
| Warrior monks | 0 | 0.9 | 1.3 | 1.3 |

Among 6,172 realms at one date there were about 4,100 different lists of units. Working out one realm takes about 1.3 milliseconds on average.

## How alike armies are

Two armies overlap by the sum, over every kind of troops, of the smaller of their two shares: 100% is the same army and 0% has nothing in common. Measured between settled realms of the same world on the same date, in the middle pair:

| World | Two random realms | Two neighbors |
| --- | --: | --: |
| TL 2.26–2.5 | 49 | 62 |
| TL 3.15 | 40 | 53 |
| TL 3.5–4.1 | 30 | 45 |
| TL 4.4–4.7 | 24 | 42 |
| TL 5–5.4 | 15 | 31 |
| TL 6.1–6.6 | 22 | 40 |
| TL 7.8 | 54 | 61 |

Neighbors share land, culture and faith, so they should be closer. Modern armies stay the closest, because nearly all of them need supply troops, tanks and reservists. The 30 largest nations of a world at TL 7.8 are closer still: 70% for two of them at random and 76% for neighbors.

How much of a settled army changes, on average and in percent, when one kind of cause is taken away:

| TL | Land and way of life | Culture | Religion | Government | Size, wealth, war |
| --- | --: | --: | --: | --: | --: |
| 0–1.7 | 52 | 10 | 6 | 2 | 5 |
| 1.7–2.7 | 49 | 17 | 6 | 2 | 6 |
| 2.7–3.5 | 50 | 19 | 5 | 5 | 6 |
| 3.5–4.3 | 43 | 20 | 6 | 5 | 7 |
| 4.3–5.2 | 43 | 12 | 3 | 7 | 14 |
| 5.2–6.3 | 27 | 10 | 4 | 15 | 16 |
| 6.3–7.3 | 12 | 9 | 5 | 15 | 32 |
| 7.3 up | 11 | 8 | 6 | 12 | 31 |

## Sources

Listed with the other references in the [README](../../../README.md#references).
