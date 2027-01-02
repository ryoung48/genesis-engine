# Ethos and traditions

Scope: `:history`. Every procedural culture with people gets one ethos and up to five traditions at world generation (`CULTURE_TRADITIONS.assign` in `src/model/history/sim/culture/traditions`, stage `traditions`, right after `tenets`). They are descriptive: nothing in the simulation reads them. The nation page reads them for its [army](../politics/army-makeup.md) and [fleet makeup](../politics/fleet-makeup.md). Earth imports have none. The catalog is `TRADITION_CATALOG` in `traditions/catalog`.

## Sources

All counts come from the CK3 1.19 culture definitions (`common/culture/cultures`, `common/culture/traditions`, `common/culture/pillars/00_ethos.txt`). They are restricted to the 206 cultures that hold at least one county at the 867 start in `history/provinces`, the same set behind the culture size in [cultures and languages](../population/cultures-and-languages.md#layers).

## Ethos

| Ethos | CK3 cultures | Share | Description |
|---|--:|--:|---|
| Communal | 55 | 0.267 | The people put the community and its shared life before personal ambition. |
| Stoic | 42 | 0.204 | Hardship is borne without complaint, and self-control is prized. |
| Spiritual | 35 | 0.170 | Faith and the unseen world shape every part of life. |
| Bellicose | 30 | 0.146 | War is the path to glory, and warriors stand highest. |
| Egalitarian | 21 | 0.102 | Rank counts for little, and worth is shown by deeds. |
| Courtly | 16 | 0.078 | Refinement, etiquette and the life of the court set the tone. |
| Bureaucratic | 7 | 0.034 | Order rests on officials, records and careful administration. |

Each culture draws its ethos with weights proportional to these counts, independently of its heritage. CK3 cultures of one heritage share an ethos in 0.216 of pairs, against 0.181 expected by chance and 0.175 across heritages, too small a gap to model.

## Traditions

**Count.** A culture draws how many traditions it holds from CK3's on-map distribution, without its zero bucket: 1, 2, 3, 4 and 5 traditions for 8, 50, 86, 49 and 10 of the 203 CK3 cultures with any (mean 3.01). CK3 leaves 3 of 206 cultures with none; here every culture with people gets at least one, so its wiki page always has a Traditions row.

**Weights.** Picks use the culture's ethos column, smoothed with `WEIGHTED_SAMPLING.weights` (`(ethos count + row total / 623) / (ethos total + 1)`, the smoothing doctrines and tenets use). The columns differ by ethos: Warrior Culture is 8 of 80 Bellicose uses and 2 of 503 others, and Bellicose cultures hold 23 combat traditions in 80 uses against 2 in 37 for Courtly.

**Draw.** Each culture uses `seed + 4113 + culture × 8191` and always draws exactly 7 values: ethos, count, then 5 pick rolls (rolls past the count are drawn and ignored). Each pick is weighted over the traditions that pass the gates below, given the culture's ethos and the traditions it already holds.

**Qualifying scale.** CK3's counts only include cultures that qualified for a gated tradition, so gating them again would lower their share. Each tradition's weight is multiplied by (cultures with people) / (cultures that pass its gates), computed once per world by `CULTURE_TRADITIONS.scale`; ungated traditions keep a scale of 1 and traditions no culture qualifies for get 0.

**Earth-neutral catalog.** CK3's on-map cultures hold 612 tradition uses across 130 traditions. The catalog keeps 583 of those uses across 105 entries, and adds 40 generic CK3 traditions that no on-map culture holds at one use each (623 uses across 145 entries).
- **Renamed:** polders (Land Reclaimers), chivalry (Knightly Code), himalayan_settlers (Highland Settlers), things and the_witenagemot (Folk Assemblies), longbow_competitions and land_of_the_bow (Archery Contests), female_only_inheritance (Matrilineal Inheritance).
- **Merged:** amharic_highlanders into Hill Dwellers, nubian_warrior_queens into Matrilineal Inheritance, hird into Warrior Culture, horn_mountain_skirmishing and caucasian_wolves into Mountaineers, hussar into Horse Breeders, upland_skirmishing into Highland Warriors, mubarizuns and desert_ribat into Warriors of the Dry, forest_wardens into Forest Fighters, saharan_nomads into Desert Nomads.
- **Dropped (29 uses):** african_tolerance, futuwaa, chanson_de_geste, visigothic_codes, lords_of_the_elephant, druzhina, khadga_puja, merciful_blindings, garuda_warriors, burman_royal_army, sacred_hunts (the Sacred Hunt tenet covers it) and nudists.
- CK3 heritage gates on regional traditions are removed; their terrain gates stay.

## Gates

A culture's provinces are its inhabited ones. Terrain is read at each province's seed cell. Livelihood and tech shares are weighted by population.

| Term | Holds when | Basis |
|---|---|---|
| hills, mountains, plateau, wetland | any province has topography `hill`, `mountains`, `plateau` or `marsh` | CK3 any-county terrain gates; plateau stands in for the Himalaya region |
| forest, jungle, forest or jungle | any province has that vegetation | CK3 forest / taiga / jungle, any county |
| dryland, desert | any province has vegetation `desert` or `sparse` (dryland) or `desert` | CK3 drylands / desert, camel region |
| farmland | any province has farm share ≥ 0.5 | CK3 farmlands / floodplains |
| cold | any province's seed-cell Köppen class starts with D or E | CK3 winter region |
| coast, coast majority | any province / at least half of provinces have ocean access | CK3 `has_coastal_province`; seafaring's `percent >= 0.5` |
| pastoral | herd share ≥ 0.4 | CK3 pastoralists' `percent >= 0.4` plains or steppe |
| settled | forage + herd share < 0.5 | CK3 not nomadic; foragers are not settled either |
| food producing | forage share < 0.5 | Traditions that need a state, a court, a market or a surplus (castles, cities, hierarchy, written law, scholars, smiths, horse breeding) are kept from forager cultures; CK3 has no foragers, so its counts carry no such case |
| tribal | tech level < 1.33 (`GOVERNMENT.tribalFloor`) | CK3 tribal government |
| mixed faith | the second-largest religion holds ≥ 0.2 of the culture's people | CK3 religion_blending; 0.2 is CK3's smallest culture-wide share gate |
| vows | the culture's largest religion has monasticism Encouraged or Accepted (`RELIGION_DOCTRINE.takesVows`) | CK3 monastic communities need `take_vows_active`, which only those two doctrines set |

Philosopher Culture and Pacifism need an ethos other than Bellicose, and Only the Strong one other than Egalitarian. A culture holds at most one of each exclusive set: Monogamous, Polygamous and Concubines; Hunters and Vegetarianism; Philosopher Culture and Warrior Culture; Pacifism and each martial tradition (Hunters, Martial Admiration, Quarrelsome, Warrior Culture, Mountaineers, Highland Warriors, Jungle Warriors, Warriors of the Dry, Forest Fighters, Winter Warriors, Bush Hunting, and the 12 added traditions marked martial).

## Catalog

The columns give each entry's count among on-map CK3 cultures of each ethos: Communal, Stoic, Spiritual, Bellicose, Egalitarian, Courtly, Bureaucratic (totals 161, 130, 111, 88, 58, 45, 30, of which 156, 124, 108, 80, 55, 37, 23 are CK3 uses).

**Realm.**

| Key | Label | Gate | Com | Sto | Spi | Bel | Ega | Cou | Bur | CK3 source | Description |
|---|---|---|--:|--:|--:|--:|--:|--:|--:|---|---|
| `isolationist` | Isolationist | — | 7 | 7 | 2 | 1 | 1 | 0 | 0 | isolationist | Outsiders and their ways are kept at arm's length. |
| `ruling_caste` | Ruling Caste | food producing | 2 | 2 | 2 | 5 | 0 | 1 | 1 | ruling_caste | Birth fixes rank, and a hereditary caste holds power. |
| `agrarian` | Agrarian | farmland | 2 | 2 | 6 | 1 | 1 | 0 | 0 | agrarian | Life is ordered around the fields and the harvest. |
| `pastoralists` | Pastoralists | pastoral | 3 | 3 | 0 | 4 | 0 | 1 | 0 | pastoralists | Herds are wealth, and the people move with their animals. |
| `maritime_mercantilism` | Maritime Mercantilism | coast, food producing | 2 | 1 | 2 | 0 | 2 | 3 | 1 | maritime_mercantilism | Trade by sea is the road to wealth and standing. |
| `parochialism` | Parochialism | settled | 2 | 1 | 0 | 1 | 5 | 0 | 1 | parochialism | Loyalty belongs to the home district before any wider realm. |
| `hill_dwellers` | Hill Dwellers | hills | 4 | 5 | 1 | 2 | 0 | 1 | 0 | hill_dwellers, amharic_highlanders | The people make their homes among hills and know them well. |
| `dryland_dwellers` | Dryland Dwellers | dryland | 5 | 4 | 2 | 2 | 0 | 1 | 0 | dryland_dwellers | Life is adapted to scarce water and harsh, dry land. |
| `mountain_homes` | Mountain Homes | mountains | 6 | 1 | 0 | 1 | 0 | 0 | 0 | mountain_homes | The people live high in the mountains and are hardened by them. |
| `city_keepers` | City Keepers | settled | 0 | 2 | 3 | 0 | 0 | 1 | 2 | city_keepers | Cities are prized and their walls and streets carefully kept. |
| `fervent_temple_builders` | Fervent Temple Builders | settled | 0 | 3 | 2 | 1 | 0 | 1 | 0 | fervent_temple_builders | Raising temples is the highest act of devotion and pride. |
| `equal_inheritance` | Equal Inheritance | — | 2 | 1 | 1 | 0 | 3 | 0 | 0 | equal_inheritance | Daughters and sons inherit alike. |
| `forest_folk` | Forest Folk | forest | 2 | 3 | 0 | 1 | 1 | 0 | 0 | forest_folk | The people live within the forest and draw their living from it. |
| `hereditary_hierarchy` | Hereditary Hierarchy | food producing | 1 | 2 | 1 | 1 | 0 | 2 | 0 | hereditary_hierarchy | Titles and offices pass down family lines by settled custom. |
| `astute_diplomats` | Astute Diplomats | food producing | 3 | 0 | 2 | 0 | 0 | 2 | 0 | astute_diplomats | Negotiation is a prized art, and envoys are trained with care. |
| `metal_craftsmanship` | Metal Craftsmanship | food producing | 1 | 1 | 1 | 1 | 0 | 0 | 1 | metal_craftsmanship | Smiths are honoured, and fine metalwork is a mark of the people. |
| `culture_blending` | Culture Blending | — | 3 | 0 | 1 | 0 | 0 | 1 | 0 | culture_blending | Newcomers' customs are readily absorbed into the people's own. |
| `wedding_ceremonies` | Wedding Ceremonies | — | 3 | 0 | 0 | 0 | 1 | 0 | 0 | wedding_ceremonies | Marriages are sealed with long and lavish ceremonies. |
| `wetlanders` | Wetlanders | wetland, settled | 1 | 0 | 2 | 0 | 1 | 0 | 0 | wetlanders | The people live among marshes and know their hidden ways. |
| `castle_keepers` | Castle Keepers | settled | 0 | 1 | 0 | 0 | 0 | 2 | 1 | castle_keepers | Strongholds are the heart of power and are built with care. |
| `court_eunuchs` | Court Eunuchs | settled | 0 | 0 | 1 | 1 | 0 | 0 | 1 | court_eunuchs | Eunuchs serve as trusted officials who can found no rival line. |
| `jungle_dwellers` | Jungle Dwellers | jungle | 1 | 0 | 1 | 0 | 1 | 0 | 0 | jungle_dwellers | The people thrive in dense jungle that defeats outsiders. |
| `esteemed_hospitality` | Esteemed Hospitality | — | 2 | 1 | 0 | 0 | 0 | 0 | 0 | esteemed_hospitality | Guests are honoured, and turning one away is shameful. |
| `monastic_communities` | Monastic Communities | settled, vows | 1 | 0 | 1 | 0 | 0 | 1 | 0 | monastic_communities | Communities withdraw from the world to pray and study. |
| `ancient_miners` | Ancient Miners | mountains | 3 | 0 | 0 | 0 | 0 | 0 | 0 | ancient_miners | Mining is an old craft, and the deep places are known well. |
| `hidden_cities` | Hidden Cities | jungle, settled | 1 | 0 | 1 | 0 | 1 | 0 | 0 | hidden_cities | Settlements are tucked away where enemies cannot easily find them. |
| `tribe_unity` | Tribal Unity | tribal | 0 | 1 | 0 | 1 | 0 | 0 | 0 | tribe_unity | Kin groups stand together against any outside threat. |
| `family_entrepreneurship` | Family Enterprise | food producing | 0 | 0 | 1 | 0 | 1 | 0 | 0 | family_entrepreneurship | Households run trades and businesses passed down the generations. |
| `female_only_inheritance` | Matrilineal Inheritance | — | 0 | 1 | 1 | 0 | 1 | 0 | 0 | female_only_inheritance, nubian_warrior_queens | Property and rank pass through the female line. |
| `collective_lands` | Collective Lands | settled | 1 | 0 | 0 | 0 | 0 | 0 | 0 | collective_lands | Land belongs to the community and is worked in common. |
| `legalistic` | Legalistic | food producing | 0 | 0 | 1 | 0 | 0 | 0 | 0 | legalistic | Written law binds rulers and subjects alike. |
| `gardening` | Gardening | settled | 0 | 0 | 0 | 0 | 0 | 1 | 0 | gardening | Gardens are an art form and a mark of refinement. |
| `land_reclaimers` | Land Reclaimers | coast, settled | 0 | 0 | 0 | 0 | 0 | 0 | 1 | polders | Dykes and drains win new land from water. |

**Societal.**

| Key | Label | Gate | Com | Sto | Spi | Bel | Ega | Cou | Bur | CK3 source | Description |
|---|---|---|--:|--:|--:|--:|--:|--:|--:|---|---|
| `zealous_people` | Zealous People | — | 5 | 1 | 4 | 3 | 0 | 1 | 0 | zealous_people | Faith burns hot, and religious duty comes before all else. |
| `hunters` | Hunters | martial | 1 | 5 | 1 | 3 | 2 | 0 | 0 | hunters | Hunting is a central skill and a source of pride. |
| `fishermen` | Fishermen | coast | 3 | 3 | 3 | 1 | 1 | 1 | 0 | fishermen | Fishing feeds the people and shapes their daily life. |
| `storytellers` | Storytellers | — | 7 | 3 | 0 | 0 | 1 | 0 | 0 | storytellers | Tales of the past are told and retold by honoured tellers. |
| `xenophilic` | Xenophilic | — | 2 | 1 | 4 | 0 | 1 | 3 | 0 | xenophilic | Foreigners and their ideas are welcomed with curiosity. |
| `poetry` | Poetry | — | 1 | 3 | 3 | 1 | 0 | 2 | 0 | poetry | Verse is the highest art, and poets win fame and favour. |
| `warrior_culture` | Warrior Culture | tribal, martial, not with Philosopher Culture | 0 | 1 | 0 | 8 | 0 | 0 | 1 | warrior_culture, hird | Every free adult is expected to bear arms. |
| `philosopher_culture` | Philosopher Culture | food producing, not Bellicose, not with Warrior Culture | 2 | 0 | 5 | 1 | 1 | 0 | 0 | philosopher_culture | Thinkers are honoured, and debate is a public pastime. |
| `welcoming` | Welcoming | — | 2 | 2 | 0 | 1 | 0 | 0 | 1 | welcoming | Strangers are received openly and quickly made kin. |
| `music_theory` | Music Theory | food producing | 1 | 3 | 0 | 2 | 0 | 0 | 0 | music_theory | Music is studied as a learned discipline. |
| `martial_admiration` | Martial Admiration | martial | 2 | 1 | 0 | 1 | 1 | 0 | 0 | martial_admiration | Great warriors are celebrated in song and story. |
| `seafaring` | Seafaring | coast majority | 1 | 0 | 4 | 0 | 0 | 0 | 0 | seafaring | The sea is home, and sailors are the backbone of the people. |
| `eye_for_an_eye` | Eye for an Eye | — | 2 | 0 | 0 | 2 | 0 | 0 | 0 | eye_for_an_eye | Wrongs are answered in kind, and feuds pass down the generations. |
| `mendicant_mystics` | Mendicant Mystics | food producing | 3 | 0 | 1 | 0 | 0 | 0 | 0 | mendicant_mystics | Wandering holy people live on alms and are revered. |
| `hard_working` | Hard Working | settled | 1 | 1 | 0 | 0 | 0 | 0 | 1 | hard_working | Toil is a virtue, and idleness is a disgrace. |
| `artisans` | Artisans | — | 0 | 0 | 2 | 1 | 0 | 0 | 0 | artisans | Crafts are prized, and skilled makers hold high status. |
| `loyal_soldiers` | Loyal Soldiers | food producing | 1 | 1 | 1 | 0 | 0 | 0 | 0 | loyal_soldiers | Soldiers are bound to their lord by deep personal loyalty. |
| `charitable` | Charitable | food producing | 0 | 0 | 2 | 0 | 1 | 0 | 0 | charitable | Giving to the poor is expected of anyone with means. |
| `knightly_code` | Knightly Code | food producing | 0 | 0 | 0 | 0 | 1 | 1 | 0 | chivalry | Mounted warriors live by a code of honour and service. |
| `practiced_pirates` | Practiced Pirates | coast majority, settled | 0 | 1 | 0 | 1 | 0 | 0 | 0 | practiced_pirates | Raiding by sea is an old and respected trade. |
| `equitable` | Equitable | — | 0 | 0 | 0 | 0 | 1 | 0 | 1 | equitable | Wealth and honour are shared out fairly among the people. |
| `pacifism` | Pacifism | not Bellicose, no martial tradition | 1 | 0 | 1 | 0 | 0 | 0 | 0 | pacifism | Violence is shunned, and war is a last and shameful resort. |
| `avid_falconers` | Avid Falconers | food producing | 0 | 1 | 0 | 0 | 0 | 0 | 0 | ep2_avid_falconers | Hunting with trained birds is a beloved pastime. |
| `life_is_just_a_joke` | Life Is Just a Joke | — | 0 | 0 | 0 | 0 | 0 | 0 | 1 | life_is_just_a_joke | Humour is prized, and nothing is so grave that it cannot be mocked. |
| `diasporic` | Diasporic | — | 0 | 0 | 0 | 0 | 1 | 0 | 0 | diasporic | The people are scattered among others yet keep their identity. |
| `vegetarianism` | Vegetarianism | not with Hunters | 0 | 0 | 1 | 0 | 0 | 0 | 0 | vegetarianism | Eating meat is avoided, and living things are spared. |
| `modest` | Modest | — | 0 | 1 | 0 | 0 | 0 | 0 | 0 | modest | Restraint in dress, speech and display is expected. |
| `forbearing` | Forbearing | — | 0 | 0 | 0 | 1 | 0 | 0 | 0 | forbearing | Patience and endurance in hardship are prized above anger. |

**Ritual.**

| Key | Label | Gate | Com | Sto | Spi | Bel | Ega | Cou | Bur | CK3 source | Description |
|---|---|---|--:|--:|--:|--:|--:|--:|--:|---|---|
| `mystical_ancestors` | Mystical Ancestors | — | 3 | 4 | 2 | 2 | 2 | 3 | 0 | mystical_ancestors | The people's forebears are believed to have had mystic powers. |
| `religion_blending` | Religion Blending | mixed faith | 4 | 3 | 2 | 0 | 1 | 1 | 1 | religion_blending | Faiths live side by side, and their practices mingle. |
| `religious_patronage` | Religious Patronage | food producing | 2 | 1 | 7 | 0 | 0 | 0 | 1 | religious_patronage | The powerful are expected to endow shrines and clergy. |
| `medicinal_plants` | Medicinal Plants | — | 4 | 0 | 2 | 0 | 1 | 0 | 0 | medicinal_plants | Knowledge of healing herbs is widespread and valued. |
| `festivities` | Festivities | — | 1 | 4 | 0 | 0 | 0 | 1 | 0 | festivities | Feasts and festivals mark the year and bind the community. |
| `sacred_groves` | Sacred Groves | forest or jungle | 3 | 1 | 0 | 1 | 0 | 0 | 1 | sacred_groves | Certain groves are holy, and their trees may not be cut. |
| `ritual_washing` | Ritual Washing | — | 0 | 0 | 4 | 0 | 0 | 1 | 0 | ce1_ritual_washing | Washing before rites and meals is an essential custom. |
| `concubines` | Concubines | marriage set | 0 | 2 | 0 | 2 | 1 | 0 | 0 | concubines | Rulers keep concubines whose children have a recognised place. |
| `sacred_mountains` | Sacred Mountains | mountains | 2 | 0 | 2 | 0 | 0 | 1 | 0 | sacred_mountains | Mountain peaks are holy places, approached with reverence. |
| `culinary_art` | Culinary Art | farmland | 1 | 0 | 1 | 0 | 0 | 0 | 0 | culinary_art | Cooking is an art, and great meals are a mark of status. |
| `faith_bound` | Faith Bound | — | 0 | 0 | 2 | 0 | 0 | 0 | 0 | faith_bound | Religious law governs everyday life. |
| `monogamous` | Monogamous | marriage set | 0 | 0 | 0 | 1 | 0 | 0 | 0 | monogamous | A person may have only one spouse. |
| `polygamous` | Polygamous | marriage set | 0 | 0 | 0 | 0 | 0 | 1 | 0 | polygamous | Rulers may take several spouses at once. |
| `sorcerous_metallurgy` | Sorcerous Metallurgy | food producing | 0 | 0 | 0 | 0 | 0 | 1 | 0 | sorcerous_metallurgy | Smithing is thought to involve magic, and smiths are feared. |
| `language_scholars` | Language Scholars | food producing | 0 | 0 | 0 | 0 | 1 | 0 | 0 | language_scholars | The study of languages is a respected scholarly pursuit. |

**Combat.**

| Key | Label | Gate | Com | Sto | Spi | Bel | Ega | Cou | Bur | CK3 source | Description |
|---|---|---|--:|--:|--:|--:|--:|--:|--:|---|---|
| `stalwart_defenders` | Stalwart Defenders | — | 2 | 9 | 0 | 1 | 3 | 0 | 0 | stalwart_defenders | The people fight hardest when defending their own land. |
| `swords_for_hire` | Swords for Hire | food producing | 3 | 2 | 0 | 4 | 0 | 0 | 0 | swords_for_hire | Fighting for pay abroad is an honourable career. |
| `mountaineers` | Mountaineers | mountains, martial | 6 | 2 | 0 | 2 | 2 | 0 | 0 | mountaineers, horn_mountain_skirmishing, caucasian_wolves | Warriors move through mountains with ease. |
| `horse_breeder` | Horse Breeders | food producing | 6 | 2 | 1 | 2 | 0 | 1 | 1 | horse_breeder, hussar | Fine horses are bred with great care and pride. |
| `hit_and_run` | Hit and Run | — | 1 | 1 | 0 | 3 | 1 | 0 | 0 | hit_and_run | Warriors strike quickly and withdraw before the enemy can respond. |
| `quarrelsome` | Quarrelsome | martial | 1 | 1 | 0 | 3 | 1 | 0 | 0 | quarrelsome | Disputes are settled by fighting, and violence is ever close. |
| `highland_warriors` | Highland Warriors | hills, martial | 2 | 4 | 1 | 2 | 2 | 0 | 0 | highland_warriors, upland_skirmishing | Warriors fight best on rough, broken ground. |
| `stand_and_fight` | Stand and Fight | — | 0 | 2 | 1 | 0 | 1 | 0 | 1 | stand_and_fight | Holding the line is honour, and fleeing is the worst disgrace. |
| `jungle_warriors` | Jungle Warriors | jungle, martial | 3 | 0 | 1 | 0 | 0 | 0 | 0 | jungle_warriors | Warriors use the jungle as cover and weapon. |
| `talent_acquisition` | Talent Acquisition | food producing | 0 | 0 | 1 | 2 | 0 | 0 | 0 | talent_acquisition | Skilled fighters are recruited regardless of origin. |
| `adaptive_skirmishing` | Adaptive Skirmishing | — | 1 | 1 | 0 | 1 | 0 | 0 | 0 | adaptive_skirmishing | Light troops adjust their tactics to any ground. |
| `warriors_of_the_dry` | Warriors of the Dry | dryland, martial | 2 | 2 | 3 | 0 | 1 | 0 | 0 | warriors_of_the_dry, mubarizuns, desert_ribat | Warriors endure heat and thirst that break outsiders. |
| `forest_fighters` | Forest Fighters | forest, martial | 2 | 5 | 1 | 1 | 1 | 0 | 1 | forest_fighters, forest_wardens | Warriors ambush their foes beneath the trees. |
| `warriors_by_merit` | Warriors by Merit | — | 0 | 0 | 0 | 1 | 0 | 1 | 0 | warriors_by_merit | Rank in war is earned by deeds, not birth. |
| `only_the_strong` | Only the Strong | not Egalitarian | 0 | 0 | 0 | 1 | 1 | 0 | 0 | only_the_strong | Only the strongest are fit to lead in war. |
| `winter_warriors` | Winter Warriors | cold, martial | 1 | 1 | 0 | 0 | 0 | 0 | 0 | winter_warriors | Warriors fight through snow and cold that halt others. |
| `formation_fighting` | Formation Fighting | food producing | 0 | 0 | 1 | 0 | 0 | 0 | 0 | formation_fighting | Soldiers fight in disciplined, drilled formations. |
| `frugal_armorsmiths` | Frugal Armorsmiths | food producing | 1 | 0 | 0 | 0 | 0 | 0 | 0 | frugal_armorsmiths | Armour is made cheaply but well, so many can be equipped. |
| `archery_contests` | Archery Contests | — | 0 | 1 | 1 | 0 | 0 | 0 | 0 | longbow_competitions, land_of_the_bow | Archery is practised from youth and tested in contests. |

**Regional, made generic.**

| Key | Label | Gate | Com | Sto | Spi | Bel | Ega | Cou | Bur | CK3 source | Description |
|---|---|---|--:|--:|--:|--:|--:|--:|--:|---|---|
| `highland_settlers` | Highland Settlers | plateau | 4 | 0 | 4 | 0 | 1 | 0 | 0 | himalayan_settlers | The people have adapted to life on high, thin-aired plateaus. |
| `bush_hunting` | Bush Hunting | forest or jungle, martial | 2 | 1 | 2 | 0 | 2 | 0 | 0 | bush_hunting | Hunters stalk game through thick bush and turn those skills to war. |
| `desert_nomads` | Desert Nomads | desert, pastoral | 2 | 3 | 0 | 0 | 1 | 0 | 0 | desert_nomads, saharan_nomads | Herders cross the desert from well to well. |
| `mountaineer_ruralism` | Mountain Ruralism | mountains, settled | 1 | 0 | 0 | 0 | 1 | 0 | 1 | mountaineer_ruralism | Villages in mountain valleys keep their own customs. |
| `caravaneers` | Caravaneers | dryland | 1 | 1 | 0 | 0 | 0 | 0 | 1 | caravaneers | Long caravans carry goods across empty country. |
| `republican_legacy` | Republican Legacy | settled | 1 | 1 | 1 | 0 | 0 | 0 | 0 | republican_legacy | Memories of self-rule shape the people's politics. |
| `mountain_herding` | Mountain Herding | mountains, pastoral | 1 | 0 | 1 | 0 | 0 | 0 | 0 | mountain_herding | Herds are driven between high and low pastures with the seasons. |
| `mobile_guards` | Mobile Guards | food producing | 0 | 0 | 0 | 0 | 1 | 0 | 0 | mobile_guards | Swift mounted guards protect the ruler. |
| `folk_assemblies` | Folk Assemblies | — | 0 | 0 | 0 | 1 | 0 | 0 | 1 | things, the_witenagemot | Free people gather in assemblies to settle law and disputes. |
| `strong_kinship` | Strong Kinship | — | 0 | 0 | 0 | 1 | 0 | 0 | 0 | strong_kinship | Extended kin groups support and avenge one another. |

**Added at the smallest weight.** No on-map CK3 culture holds these at game start, so they have no CK3 counts. Each gets one use, the smallest count any catalog entry has, in the ethos whose description fits it best. Rice Cultivators is renamed Paddy Farmers and Spartan is renamed Austere. Traditions tied to real places, states or peoples (Roman, Byzantine, Azatani, Nubian, Jirga, Sinophilic, Yashima, the Japanese houses, Barangay, the Saharan, Silk Road and Monsoon traders) and the event-only and debug ones are left out.

| Key | Label | Gate | Com | Sto | Spi | Bel | Ega | Cou | Bur | CK3 source | Description |
|---|---|---|--:|--:|--:|--:|--:|--:|--:|---|---|
| `brewing_culture` | Brewing Culture | settled | 1 | 0 | 0 | 0 | 0 | 0 | 0 | brewery | Brewing is a prized craft, and no feast goes without its drink. |
| `irrigation_experts` | Irrigation Experts | dryland, settled | 0 | 0 | 0 | 0 | 0 | 0 | 1 | fp3_irrigation_experts | Canals and channels carry water to fields that would otherwise lie dry. |
| `intensive_farming` | Intensive Farming | farmland | 1 | 0 | 0 | 0 | 0 | 0 | 0 | intensive_farming | Every field is worked hard, and no patch of good soil lies idle. |
| `paddy_farmers` | Paddy Farmers | farmland | 1 | 0 | 0 | 0 | 0 | 0 | 0 | tgp_rice_cultivators | Flooded fields are tended with care and feed many mouths. |
| `hydraulic_builders` | Hydraulic Builders | settled | 0 | 0 | 0 | 0 | 0 | 0 | 1 | tgp_hydraulic_builders | Dams, wells and waterworks are the pride of the realm. |
| `fortified_strongholds` | Fortified Strongholds | settled | 0 | 0 | 0 | 1 | 0 | 0 | 0 | tgp_fortified_strongholds | Every seat of power is walled, and walls are kept in good repair. |
| `fortress_mastery` | Fortress Mastery | settled | 0 | 1 | 0 | 0 | 0 | 0 | 0 | fortress_mastery | The arts of building and holding forts are studied closely. |
| `warrior_priests` | Warrior Priests | martial | 0 | 0 | 1 | 0 | 0 | 0 | 0 | warrior_monks | Priests take up arms, and holy war is a sacred calling. |
| `warrior_monks` | Warrior Monks | settled, vows, martial | 0 | 0 | 1 | 0 | 0 | 0 | 0 | tgp_warrior_monks | Monks train their bodies for battle as well as their minds for prayer. |
| `battlefield_looters` | Battlefield Looters | martial | 0 | 0 | 0 | 1 | 0 | 0 | 0 | battlefield_looters | The spoils of battle belong to those who fought for them. |
| `strength_in_numbers` | Strength in Numbers | martial | 1 | 0 | 0 | 0 | 0 | 0 | 0 | strength_in_numbers | Every able hand is called to war, and the host is vast. |
| `reverence_for_veterans` | Reverence for Veterans | martial | 0 | 1 | 0 | 0 | 0 | 0 | 0 | reverence_for_veterans | Old soldiers are honoured, and their counsel is sought. |
| `by_the_sword` | By the Sword | martial | 0 | 0 | 0 | 1 | 0 | 0 | 0 | by_the_sword | What is taken by force is held by right. |
| `trials_by_combat` | Trials by Combat | martial | 0 | 0 | 0 | 1 | 0 | 0 | 0 | fp1_trials_by_combat | Disputes and accusations are settled by single combat. |
| `coastal_warriors` | Coastal Warriors | coast, martial | 0 | 0 | 0 | 1 | 0 | 0 | 0 | fp1_coastal_warriors | Warriors strike from the sea and fight best near the shore. |
| `frontier_warriors` | Frontier Warriors | martial | 0 | 1 | 0 | 0 | 0 | 0 | 0 | fp3_frontier_warriors | Life on a contested border has made every settler a fighter. |
| `maritime_way_of_life` | Maritime Way of Life | coast majority | 1 | 0 | 0 | 0 | 0 | 0 | 0 | maritime_way_of_life | The sea provides food, work and a road to everywhere. |
| `binding_oaths` | Binding Oaths | — | 0 | 0 | 0 | 0 | 0 | 1 | 0 | binding_oaths | A sworn word cannot be broken without lasting disgrace. |
| `contract_warfare` | Contract Warfare | food producing, martial | 0 | 0 | 0 | 0 | 0 | 0 | 1 | contract_warfare | War is waged under written terms, for pay and for profit. |
| `staunch_traditionalists` | Staunch Traditionalists | — | 0 | 1 | 0 | 0 | 0 | 0 | 0 | staunch_traditionalists | The old ways are kept, and change is met with suspicion. |
| `noble_adoption` | Noble Adoption | food producing | 0 | 0 | 0 | 0 | 0 | 1 | 0 | noble_adoption | Great houses adopt talented outsiders as their own heirs. |
| `austere` | Austere | — | 0 | 1 | 0 | 0 | 0 | 0 | 0 | spartan | Comfort is scorned, and children are raised hard. |
| `performative_honour` | Performative Honour | — | 0 | 0 | 0 | 1 | 0 | 0 | 0 | fp1_performative_honour | Honour must be shown in public deeds and boasts. |
| `right_to_prove` | The Right to Prove | — | 0 | 0 | 0 | 0 | 1 | 0 | 0 | fp1_the_right_to_prove | Anyone may prove their worth, whatever their birth. |
| `ritualised_friendship` | Ritualised Friendship | — | 0 | 0 | 0 | 0 | 0 | 1 | 0 | fp2_ritualised_friendship | Friendships are sealed by rite and bind as strongly as kinship. |
| `fierce_independence` | Fierce Independence | — | 0 | 0 | 0 | 0 | 1 | 0 | 0 | fp3_fierce_independence | No overlord is accepted without a fight. |
| `pragmatic_creed` | Pragmatic Creed | — | 0 | 0 | 0 | 0 | 0 | 0 | 1 | fp3_pragmatic_creed | Faith bends to need, and outsiders' gods are tolerated. |
| `stratified_society` | Stratified Society | food producing | 0 | 0 | 0 | 0 | 0 | 0 | 1 | tgp_stratified_society | Each class knows its place, its duties and its rights. |
| `inward_perfection` | Inward Perfection | — | 0 | 0 | 1 | 0 | 0 | 0 | 0 | tgp_inward_perfection | Self-cultivation and inner calm are the highest aims. |
| `ephemeral_grace` | Ephemeral Grace | — | 0 | 0 | 0 | 0 | 0 | 1 | 0 | tgp_ephemeral_grace | Beauty is found in fleeting things, and art honours them. |
| `beacon_of_learning` | Beacon of Learning | settled | 0 | 0 | 0 | 0 | 0 | 0 | 1 | fp3_beacon_of_learning | Schools and libraries draw scholars from far away. |
| `enlightened_magnates` | Enlightened Magnates | food producing | 0 | 0 | 0 | 0 | 0 | 1 | 0 | fp3_enlightened_magnates | The wealthy are expected to sponsor learning and the arts. |
| `scholar_officials` | Scholar Officials | settled | 0 | 0 | 0 | 0 | 0 | 0 | 1 | scholar_officials | Officials are chosen by learning and tested by examination. |
| `court_machinations` | Court Machinations | food producing | 0 | 0 | 0 | 0 | 0 | 1 | 0 | tgp_court_machinations | Intrigue at court is an art, and schemers are admired. |
| `palace_politics` | Palace Politics | settled | 0 | 0 | 0 | 0 | 0 | 1 | 0 | ep3_palace_politics | Power is won and lost within the palace walls. |
| `audacious_cadets` | Audacious Cadets | food producing | 0 | 0 | 0 | 1 | 0 | 0 | 0 | ep3_audacious_cadets | Younger children seek their fortune by bold deeds. |
| `cultivated_sophistication` | Cultivated Sophistication | settled | 0 | 0 | 0 | 0 | 0 | 1 | 0 | ep3_cultivated_sophistication | Manners, learning and taste mark the well-born. |
| `horse_lords` | Horse Lords | pastoral, martial | 0 | 0 | 0 | 1 | 0 | 0 | 0 | horse_lords | Mounted herders rule from the saddle, and riders are the army. |
| `steppe_tolerance` | Steppe Tolerance | pastoral | 0 | 0 | 0 | 0 | 1 | 0 | 0 | steppe_tolerance | Herding peoples welcome other faiths and customs into their camps. |
| `devoted_horsemanship` | Devoted Horsemanship | food producing, martial | 0 | 1 | 0 | 0 | 0 | 0 | 0 | devoted_horsemanship | Riding is learned before walking, and horses are family. |

## Culture wiki

Clicking a province in Demographics → Culture opens the culture's wiki page. It shows the heritage under the name, a Language row (see [cultures and languages](../population/cultures-and-languages.md#culture-wiki)), an Ethos row and a Traditions row, and the other cultures of the heritage under Related cultures. Each ethos and tradition has its own swatch colour (`CATALOG_SWATCH.color`: golden-angle hues from a per-catalog start, cycling three lightness levels), and its name carries a dotted underline that shows the description on hover in a `FloatingTooltip`, which stays inside the window at the panel's edge. Religion tenets use the same row and their own colours.

## Measurements

`src/test/history-run/culture-traditions.smoke.test.ts` checks the catalog counts and wording, ethos and count shares over 100,000 draws (TV < 0.02), first-pick shares per ethos (TV < 0.05), exclusive sets, ethos limits, gates, term reading on a fixture world and determinism. It writes `stats/placement/traditions-<seed>-3.15.json` for seeds 1 and 51225652 on the 204k planet.

| Seed | Cultures | Mean traditions | Gated share | Shared per same-heritage pair | Shared per cross-heritage pair | Stage ms |
|---|--:|--:|--:|--:|--:|--:|
| 1 | 682 | 3.02 | 0.50 | 0.18 | 0.14 | 52 |
| 51225652 | 598 | 3.02 | 0.51 | 0.18 | 0.14 | 43 |

Ethos shares land within 0.01 of CK3's. Gated traditions take 0.50–0.51 of uses, and the 40 added traditions 0.06 (35–37 of them appear on each world). This is not a like-for-like match with CK3's 0.51: the share now includes the food-producing gate, which CK3 has no equivalent for (it has no foragers). Gate terms are common (65 % of cultures on seed 1 have a hill province, 55 % a forest one), so neighbours share only slightly more traditions than strangers, unlike CK3 (0.376 against 0.092). Monastic Communities, gated on settled land and a faith that takes vows, takes 0.2–0.6 % of uses.
