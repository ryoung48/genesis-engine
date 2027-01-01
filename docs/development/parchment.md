# Parchment look

The "Parchment" switch (Settings > Layers, any Terrain view) draws the globe and
the flat map as ink on old paper. It stays on in every map mode and in PNG
exports. The code is `src/ui/genesis/renderer/paper`, and the colours are
`uiParchment` in `src/ui/components/tokens.ts`.

- **Elevation:** the terrain colours are replaced. Land is parchment that browns
  with height, and sea is grey-green that darkens with depth.
- **Every other map mode:** the mode's colours are slightly faded and multiplied
  over the paper, so the map stays readable but no longer matches its legend
  exactly.
- **Coastlines and rivers**, when shown, are drawn in ink colours. "Rivers by
  regime" keeps its own colours because they carry meaning.
- **Roads and routes:** major roads are dark red ink, minor roads brown, and sea
  routes dashed slate. Migration arrows run from dark to light brown. Trade
  flows keep each good's colour, faded toward ink.
- **Heraldry:** shields are painted as usual, then aged (`HERALDRY_AGING` in
  `heraldry-overlay/aging`): muted, tinted by the paper, worn in specks, black
  softened to brown ink, and hatched on the right.
- **Settlements:** the dots become towns drawn in ink (`SETTLEMENT_ICONS`): a
  tower and house for a town, a cluster of spires for a city, and a flag and inked
  centre for a capital, each standing over a small circle that marks the spot.
  Each is drawn again for every size in `sizesPx`, so its lines stay crisp, and
  below `towersFromPx` only the circle is left.
- **Architecture** (`SETTLEMENT_STYLES`): towns are built in one of 20 styles,
  chosen by the heritage of the province's culture. Earth's heritages are listed
  by style. On generated worlds, neighbouring heritages share a style
  (`building-regions`), unless the climate rules it out. Andean building
  is likelier the more of a homeland is mountain or plateau
  (`STYLE_AFFINITY.footing`). Snow houses stand only in polar country, where only
  styles at home on the ice are used. A style has its own
  houses, shrine, temple, palace, tower, wall towers and gates
  (`settlement-sprawl/glyphs`) and its own mark when zoomed out
  (`settlement-icons/architecture`). Five styles wall their towns with logs.
  Four styles (pueblo, desert tower house, Andean and arctic) keep all
  their town drawings together in `glyphs/harsh-lands`.
  Drawings are added to the shared picture when a town first needs them.
- **Eras** (`glyphs/eras`): the world's tech level picks what towns build: stone
  (below 1), ancient (1 to 3), the culture's own drawings (3 to 5.4), industrial
  (5.4 to 6.5) and modern (from 6.5). An era replaces only the kinds it draws, so
  old churches and castles stand on in later cities. Ancient towns have houses in
  place of windmills. Seen from far away,
  ancient towns are temples, and industrial and modern ones keep their style's
  mark with chimneys or tower blocks behind it (`settlement-icons/eras`). The sea
  routes carry galleys, steamers or container ships in those eras
  (`merchant-ships/glyphs/eras`); river barges are the same in every era.
  Between the towns, industry renews only homes and boats.
- **Downtown** (`SPRAWL_DOWNTOWN`): in the modern era the houses nearest the
  middle of a city give way to skyscrapers, more for a larger city, up to 40.
- **Walls** (`uiParchment.walls`): towns of 12,000 people and capitals of 5,000
  have them, until the world's leaders reach tech level 5.4. The mark gains a
  low wall, and the houses a ring of wall with towers and gates. A ring that
  would cross a larger town's is left out.
- **Town plans** (`SPRAWL_LAYOUT`): each town's edge is an uneven shape of its
  own, drawn out toward the roads that reach it (`layout/circuit`). Gates stand
  where roads come in, streets run from them to a market, and close rows of
  houses fill the ground between (`layout/blocks`). Cities of 70,000 people
  keep the wall of an older, smaller town inside the new one. Plans are laid in
  the view's own frame, so towns are not pulled wide near the poles of the flat
  map.
- **Town shapes** (`layout/form`): the land is asked first, and then the style
  of the town. Each town keeps its shape while its site and size allow it.
  - *River loop:* water closes in at least 62% of the ground around the town,
    so only the neck is walled.
  - *Twin:* a river narrow enough to bridge has room on its far bank. Each bank
    has its own outline (`Plan.quarters`), walls, market and roads, and one
    bridge joins them. Six in ten such towns are twins.
  - *Canal:* low-lying towns on the water may dig canals, most often in the
    stilted, pagoda and japanese styles (`layout/canals`). They ring the market
    from one end of the waterfront to the other, with footbridges for the
    streets.
  - *Mountainside:* where the ground rises steadily toward the top of the view,
    the town climbs it in terraces joined by stairs, up to a citadel under a
    rock face (`layout/mountain`). The rock guards the back, so the wall stops
    at it. Roads that would come in through the rock rule this shape out.
    Andean, tibetan and pueblo towns climb gentler slopes than the others.
  - Some of Earth's cities are known for their canals or their steep streets,
    and have that shape wherever it fits (`settlement-sprawl/famous`).
  - *Hilltop:* on rough ground, a citadel with the castle or temple stands on a
    height shaded with pen strokes, on a lower step in large towns
    (`layout/hill`). Streets go round it to a market at its foot.
  - All others grow round, as do the towns whose special shape finds no room.
- **Landmarks** (`layout/landmarks`): a capital has a keep and the largest
  cities a cathedral. Market halls, belfries and parish churches differ from
  town to town. Each keeps its own grounds, with a court in front and no houses
  half hidden behind it. A keep or cathedral in a walled town has a street to
  its door. Large buildings use a finer pen, so their lines match the houses.
  Cities of about 70,000 people usually have one great temple in place of the
  cathedral (`glyphs/great-temples`): a gothic cathedral, imperial mosque, twin
  pyramid and so on.
  Some larger towns have an arena, drawn as an amphitheatre, ball court, jousting
  lists or ring by style.
- **Markets** (`layout/markets`): the main square has a hall or sheds of the
  town's own style (`glyphs/markets`), which grow with the town, or is an open
  market of stalls and heaped goods in rows around a well (`glyphs/stalls`).
  Mesoamerican, African, steppe and similar towns mostly trade in the open, and
  so do all hilltop towns. Cities from about 20,000 people may have another open
  market, and larger ones a second hall, in other quarters.
- **Public buildings** (`layout/civic`, `glyphs/civic`): cities may have a
  theatre, bathhouse, university and garden, from about 20,000 people and more of
  them for a larger city. Each style has its own, such as a half-round
  amphitheatre, a hammam or a madrasa, and builds only the kinds it has a drawing
  for. Styles known for one have it more often. Some ports have a shipyard on the
  quay with a slip into the water, which takes the place of any jetty too close
  to it. Ancient towns have columned theatres, baths and schools in every style,
  and industry and the modern age renew only the shipyards.
- **Wonders** (`settlement-sprawl/wonders`): there are 22 kinds that Earth has
  too, from a great pyramid to a stave church, and 20 that only generated
  worlds have, such as a world tree, giant bones and a sea serpent. A generated
  world has at most eight, one of each, in turn from the two sets. The world's
  seed sets which kinds come first; each goes by lot to a town of 12,000 or
  more with a fitting style, with better odds for larger ones, and no two stand
  close together or beside a larger town that would hide them. Pyramids, the
  sphinx, the stone circle, the giant heads and what grew or sank in the ground
  stand outside their town (`layout/monuments`), the colossus, great light, sea
  gate and sea serpent in the water beside it, and the others inside with open
  ground before them. One that finds no room inside goes outside, and the farms
  of neighbouring towns make way for it. Earth's stand in the towns nearest
  their real places; no town there is near the giant heads.
- **Country** (`layout/country`): farms with patches of ploughed strips, stubble
  and orchard lie around each town, with windmills, and water mills on the
  river bank. A smaller town leaves out whatever would
  stand on a larger neighbour.
- **Waymarks** (`waymarks`): between the towns stand castles, monasteries,
  mines, quarries, watchtowers, inns, burial mounds, standing stones,
  nameless villages and, rarely, ruined cities and abandoned villages, a few to each stretch of country and only within reach of
  a town. `waymarks/prospects` says
  what land suits each:
  - mines on rich ore. Earth has no deposits, so it uses a list of well-known
    old mining districts, placed from memory (`known-mines`);
  - quarries on high ground or good stone, near towns of 12,000 people;
  - castles on hills beside roads, on other hills, and where a road passes from
    the land of one town to that of the next;
  - watchtowers on the coast, and on hills beside roads;
  - monasteries away from towns, most often in hills and forest;
  - mounds in open country, and stones mostly on hills and shores;
  - fishing villages on coasts and lake shores, each with the nearest water that
    holds a jetty and boats, or left out if there is none;
  - logging camps in forest country;
  - villages on livable land well off the roads, where nothing else stands;
  - ruined cities on any land but ice, marsh and mountain, and abandoned
    villages on livable land off the roads. Both are rare, far from towns and
    choose their places before the rest;
  - inns along the open road between towns, which choose after the mines.

  `waymarks/scenes` holds several layouts of drawings for each kind, and a
  waymark's seed picks one and may mirror it. Castles, villages, camps, monasteries,
  watchtowers and inns are built in the style of the nearest town. Castles reuse
  the keeps, towers, gates and walls of the towns, and each style has two kinds
  of watchtower. Some styles have walled caravanserais for inns, and runestones,
  statues, stelae, deer stones or chortens for standing stones. Each
  looks for room when its tile is drawn, clear of water, roads and all that the
  towns have built, and is left out if there is none.
- **Tribal camps** (`camps`): stateless land has small camps where it meets the
  land of a state, at least 14 house widths apart and 7 from any waymark. A camp
  has the homes that the province's architecture style puts up away from its
  towns (black tents, felt tents, tipis, turf booths and so on), and the land
  decides what is around them: animals, plants, boats and gear. Only herding
  peoples keep beasts; farmers have a garden plot and foragers drying racks
  instead. Foragers also raise lean-tos, windbreaks or brush huts by the land,
  except where their own home already travels (tipis). On the ice all
  build snow houses, and peoples of the Americas and the Pacific have no old
  world beasts. Camps follow the moment of history on show, and stay on their
  own side of the border.
- **War damage** (`WAR_DAMAGE`, `damage`): places that were lately besieged or
  raided show it, in the province's town and in its villages, fishing hamlets,
  logging camps, inns, monasteries and tribal camps. The harm is light (fields
  and outskirts burnt), heavy (about a third of the town) for a breach or a
  successful raid, and a sack (two thirds) for a town
  taken by storm. A heavy blow or a sack brings down lengths of wall, which
  lie in heaps of stone between ragged ends. Thin smoke rises at first, over the houses and over the town's mark
  when zoomed out. Later the smoke clears and rebuilding restores most of it,
  with a few scaffolds. A stormed town smokes for 2 years and is whole after 8;
  the others mend within 1 to 3. Earth's real towns are never damaged.
- **Roads** (`SPRAWL_ROADS`): generated worlds use their trade network, whose
  drawn land routes give way to these roads once houses show. The Earth map has
  no network, so each town is linked to its neighbours over the easiest ground,
  and links that save little are dropped. Roads run from gate to gate, and those
  that cross water close together share a bridge.
- **Sea routes** (`syncRouteLines`): their dashes halve in length as the view
  comes closer, down to about those of the roads. Once houses show, the lines
  are also as thin as roads.
- **Water** (`layout/site`, `layout/waterfront`): a town keeps to the bank with
  the most room and swells inland to make up its ground. Its wall ends in tall
  towers at the water, and the side between them is a quay. Narrow water gets a
  bridge where a road comes in. Wide water gets jetties and boats, and a
  breakwater with a lighthouse where the harbour is long. The quay follows the
  coloured water as it is drawn (`SPRAWL_GROUND`). On Earth the real coastline
  does not match that colour, so the line passes under the houses.
- **Ships and docks** (`glyphs/harbours`): each style has its own ship out in
  the harbour, small boat at the jetties and harbour light: a longship, junk,
  dhow, reed boat and so on. Jetties are of planks, of stone, or narrow ones on
  posts, and like walls of logs they are a `WayCraft` of the town's style.
- **Merchant ships** (`MERCHANT_SHIPS`): large sailing ships travel the sea
  routes, one drawing for each of the 20 styles (`merchant-ships/glyphs`). A ship
  has the style of a port at either end of a route that passes there. Ships are
  placed on the routes as drawn, and each keeps the distance at which it has
  room, so more appear as the view comes closer. They keep clear of the coast
  and are left out where they would touch a town. The imported Earth has no sea
  routes, so it has no ships. They look the same at every tech level.
- **River barges** (`SPRAWL_BARGES`): each city (`cityFrom`) may have one barge on
  a river just outside it, drawn in the city's own style (`glyphs/barges`). It
  goes where the water holds its whole hull, clear of towns, roads, bridges and
  other barges, and its bow points downstream. A city without such water has
  none. Sizes and distances are in `uiParchment.sprawl.barges`.
- **Drawing** (`SPRAWL_MARKS`): houses, towers, walls, roads and bridges are
  flat pieces in one instanced mesh for each tile of ground, sorted from the top
  of the view down. A near wall shows its outer face, a far one its inner face.
- **Closer in**, each town spreads into separate houses (`SETTLEMENT_SPRAWL`):
  more for more people, with suburbs and farms that appear a little later.
  Houses keep their size on the ground, so they grow with the view, and the
  town's mark fades as they take over (`markFadePx`). Tiles are built a few at a
  time as they come into view.
- **Names** (`SETTLEMENT_LETTERING`): Almendra SC in brown ink with a pale edge.
  A name stands over its town's walls, or under them where a larger town is in
  the way, and stops growing at `labelMaxPx`.

Trees, mountains and other terrain icons that would touch a visible town are
left out whole, and so are those among its houses and farms or at a waymark; coast waves stop
short of it. `TOWN_CLEARINGS` rebuilds a small texture of distances to the nearest town each frame, which the icon and
wave shaders read. Exports choose their towns for the whole map first; their
waves are not cleared, because they are drawn in tiles.

Stains and grain are noise on the unit sphere, so the globe and the flat map
show the same paper with no seam. Grain frequency follows the pixel size, so it
looks equally fine at every zoom.
