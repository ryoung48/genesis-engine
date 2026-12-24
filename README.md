# React + TypeScript + Vite

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Babel](https://babeljs.io/) (or [oxc](https://oxc.rs) when used in [rolldown-vite](https://vite.dev/guide/rolldown)) for Fast Refresh
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/) for Fast Refresh

## React Compiler

The React Compiler is enabled on this template. See [this documentation](https://react.dev/learn/react-compiler) for more information.

Note: This will impact Vite dev & build performances.

## Expanding the ESLint configuration

If you are developing a production application, we recommend updating the configuration to enable type-aware lint rules:

```js
export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      // Other configs...

      // Remove tseslint.configs.recommended and replace with this
      tseslint.configs.recommendedTypeChecked,
      // Alternatively, use this for stricter rules
      tseslint.configs.strictTypeChecked,
      // Optionally, add this for stylistic rules
      tseslint.configs.stylisticTypeChecked,

      // Other configs...
    ],
    languageOptions: {
      parserOptions: {
        project: ['./tsconfig.node.json', './tsconfig.app.json'],
        tsconfigRootDir: import.meta.dirname,
      },
      // other options...
    },
  },
])
```

You can also install [eslint-plugin-react-x](https://github.com/Rel1cx/eslint-react/tree/main/packages/plugins/eslint-plugin-react-x) and [eslint-plugin-react-dom](https://github.com/Rel1cx/eslint-react/tree/main/packages/plugins/eslint-plugin-react-dom) for React-specific lint rules:

```js
// eslint.config.js
import reactX from 'eslint-plugin-react-x'
import reactDom from 'eslint-plugin-react-dom'

export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      // Other configs...
      // Enable lint rules for React
      reactX.configs['recommended-typescript'],
      // Enable lint rules for React DOM
      reactDom.configs.recommended,
    ],
    languageOptions: {
      parserOptions: {
        project: ['./tsconfig.node.json', './tsconfig.app.json'],
        tsconfigRootDir: import.meta.dirname,
      },
      // other options...
    },
  },
])
```

TODO:
* adding + removing moons
* test randomly generated systems
* multi star
* jovian moon main worlds


8wqaf
b29k1h - variation  1
b5ushj
x996lu - melter
tx8izx
tvizni
h8jpmj
kxbh64
iidgeg
cqobr8
odlezp
eli4k3
jdknt1
0uhxys

codex resume <session-id>





## Exploring a world in Terran

In the Genesis map controls, open **Export**, select **Terran**, and choose **Export Terran world**. In Terran, choose **Import Chaos Machine world**, open the `.terran` file, and pick a location to explore. The file carries elevation, Köppen classes, monthly temperature and rainfall, lakes, river paths with discharge, and marsh coverage.

## Native type checking

Run `pnpm typecheck` to check the application and Vite-config projects with the pinned native TypeScript compiler (`tsgo -b`). `pnpm build` runs the same check before building with Vite. The `typescript` package remains installed for scripts that use its JavaScript API.

## References

- **Screaming Brain Studios, [Planet Texture Pack](https://screamingbrainstudios.com/dl-planet-texture-pack-1/)** ([CC0](https://creativecommons.org/publicdomain/zero/1.0/)). The generated planet and moon maps adapt the 1024×512 textures with new palettes, storms, craters and ice fractures.

- **Cloudflare Workers Static Assets and CLI** ([static response headers](https://developers.cloudflare.com/workers/static-assets/headers/), [CLI deployment](https://developers.cloudflare.com/cf/projects/)). The prepared hosting configuration and manual deployment workflow use these interfaces to serve the Vite build with cross-origin isolation for browser worker shared memory; see [Cloudflare hosting](docs/development/cloudflare-hosting.md).

- **Lionel Casson, [Speed under Sail of Ancient Ships](https://penelope.uchicago.edu/Thayer/E/Journals/TAPA/82/Speed_under_Sail_of_Ancient_Ships*.html)** (TAPA 82, 1951). Sets the sailing speed of a fleet carrying troops. Wikipedia's [Spanish Armada](https://en.wikipedia.org/wiki/Spanish_Armada) and [French invasion of Egypt and Syria](https://en.wikipedia.org/wiki/French_invasion_of_Egypt_and_Syria) give soldiers against sailors for its lift, the [Crécy campaign](https://en.wikipedia.org/wiki/Cr%C3%A9cy_campaign) the time a landing takes, and the [SC convoys](https://en.wikipedia.org/wiki/SC_convoys) the speed under steam.

- **John H. Pryor and Elizabeth M. Jeffreys, *The Age of the Dromon: The Byzantine Navy ca 500–1204*** (Brill, 2006), read through its reviews, including [The Medieval Review](https://scholarworks.iu.edu/journals/index.php/tmr/article/view/16327). The 120–160 crew of the standard dromon checks the fitted navy crew value at tech level 3.15.

- **Ian Knight, *Zulu Rising: The Epic Story of iSandlwana and Rorke's Drift*** (Macmillan, 2010). Force sizes at Isandlwana and Rorke's Drift bracket the battle quality base (strength doubles per tech level) in the history simulation.

- **Steven Runciman, *The Fall of Constantinople 1453*** (Cambridge University Press, 1965), for Sphrantzes' count of the city's defenders ([summary](https://en.wikipedia.org/wiki/Fall_of_Constantinople)), and **Giovanni Villani, *Nuova Cronica*** XII.94, for Florence's 1338 count of men fit to bear arms ([summary](https://en.wikipedia.org/wiki/Giovanni_Villani)). They set the 10% town militia of a besieged garrison; see [armies and wars](docs/terrestrial/politics/armies-and-wars.md#garrison-and-field-forces).
- **US Army Heritage and Education Center, [Marching Rates](https://www.armyheritage.org/wp-content/uploads/ref-bibs/subjects/Marching/Marching%20Rates.pdf)** (reference bibliography). Its foot and armored division march rates anchor the history simulation's mobility curve.

- **Microsoft, [TypeScript native compiler](https://github.com/microsoft/typescript-go)**. The compiler provided by `@typescript/native-preview`, used by `pnpm typecheck` and `pnpm build`.

- **Watabou, [Sigil Generator](https://watabou.itch.io/sigil-generator)**. The original motif inventory, normalized shape geometry, root/extension weights, per-shape assembly and symmetry rules, and seeded random sequence inspected in the shipped [Celestial.js](https://html-classic.itch.zone/html/4401192/bin/Celestial.js); used by the sigil experiment and its source-derived regression fixtures at `/experiments/sigils`. The expanded catalog adds 10 original motifs using the same attachment system. See [sigil generator](docs/development/sigil-generator.md).

Work this project draws on directly. Add an entry here whenever a committed change is built on a clear outside source.

- **babylettuce22, [ck3procedural](https://github.com/babylettuce22/ck3procedural)**. The region-growth, culture, faith and peoples generation in `RegionGrowth.cs`, `Cultures.cs`, `Faiths.cs` and `HistoryPeoples.cs`, which informs procedural religion and peoples placement, and the holy-site, head-seat and theocracy placement in `Faiths.cs`, `HeadSeats.cs` and `PrinceBishops.cs`; see [religions](docs/terrestrial/population/religions.md#holy-sites) and [cultures and languages](docs/terrestrial/population/cultures-and-languages.md).

- **Crusader Kings III game files** (Paradox Interactive). Faith, culture and heritage counts used as placement statistics, the holy-site counts, shared cores and religious-head titles read from `common/religion/faith_types`, `common/religion/holy_site_types`, `common/religion/rite_types`, `common/religion/tenet_types`, `common/culture/cultures`, `common/culture/traditions`, `common/culture/pillars/00_ethos.txt` and `history/provinces`, the ethos and tradition counts and gates, and the independence of the language and heritage culture pillars behind procedural language shift; see [religions](docs/terrestrial/population/religions.md) and [cultures and languages](docs/terrestrial/population/cultures-and-languages.md).

- **Fishman 1991, *Reversing Language Shift*** (Multilingual Matters, ISBN 1-85359-122-X). Basis for language shift toward the more widely spoken neighbouring language; see [cultures and languages](docs/terrestrial/population/cultures-and-languages.md).

- **Peoples, Duda & Marlowe 2016, "[Hunter-Gatherers and the Origins of Religion](https://doi.org/10.1007/s12110-016-9260-0)"**, *Human Nature* 27:261-282. Basis for forager protection: forager-majority provinces stay Animistic; see [religions](docs/terrestrial/population/religions.md).

- **Nikolai Hersfeldt, [Koppenpasta](https://github.com/hersfeldtn/koppenpasta)**. The PASTA land and ocean true-color tables in [koppenpasta.py](https://github.com/hersfeldtn/koppenpasta/blob/main/koppenpasta.py), used by the Satellite vegetation view.

- **[IANA time zone database](https://www.iana.org/time-zones)** and **[Natural Earth](https://www.naturalearthdata.com/)**. Real standard offsets and country centroid longitudes behind the timezone map's eastward bias calibration table; see [timezones](docs/terrestrial/politics/timezones.md).

- **Papale, "Global time-size distribution of volcanic eruptions on Earth"** ([Scientific Reports, 2018](https://www.nature.com/articles/s41598-018-25286-y)), **Rougier et al., "The global magnitude-frequency relationship for large explosive volcanic eruptions"** ([EPSL, 2018](https://ui.adsabs.harvard.edu/abs/2018E&PSL.482..621R/abstract)), and the **[Volcanic explosivity index](https://en.wikipedia.org/wiki/Volcanic_explosivity_index)**. The global annual rates of VEI 4 to 8 eruptions, their exponential return times and the VEI labels behind the eruption history; see [eruptions](docs/terrestrial/eruptions.md).

- **USGS, [Earthquake Facts and Statistics](https://webarchive.library.unt.edu/web/20130221090001/http://earthquake.usgs.gov/eqcenter/eqarchives/year/eqstats.php)** and **[20 largest earthquakes in the world](https://www.usgs.gov/programs/earthquake-hazards/science/20-largest-earthquakes-world-1900)**, **Bird and Kagan, "Plate-Tectonic Analysis of Shallow Seismicity"** ([BSSA, 2004; SCEC](https://central.scec.org/node/3563)), **Wells and Coppersmith, "New Empirical Relationships Among Magnitude, Rupture Length, Rupture Width, Rupture Area, and Surface Displacement"** ([BSSA, 1994; SCEC](https://central.scec.org/node/3035)) and **Gutenberg and Richter (1944)**. Yearly M7 to M9 rates, per-setting maximum magnitudes, fault-segment length and the magnitude distribution behind the quake history; see [earthquakes](docs/terrestrial/earthquakes.md).
- **Kaneda and Haub, "How Many People Have Ever Lived on Earth?"** ([PRB, 2022](https://www.prb.org/articles/how-many-people-have-ever-lived-on-earth/)), **Maher, Richter and Stock (2012), "The Pre-Natufian Epipaleolithic"** ([Evolutionary Anthropology](https://doi.org/10.1002/evan.21307)) and **Mellars (2006), "Why did modern human populations disperse from Africa ca. 60,000 years ago?"** ([PNAS](https://doi.org/10.1073/pnas.0510792103)). Population and dates for worlds before farming; see [tech levels](docs/terrestrial/population/tech-levels.md#the-planets-own-start-year).
- **Maddison Project / Maddison (2007)** ([world GDP per capita](https://en.wikipedia.org/wiki/List_of_regions_by_past_GDP_(PPP)_per_capita)), **HYDE 3.1** ([world population estimates](https://en.wikipedia.org/wiki/World_population_estimates), [OWID](https://ourworldindata.org/population-growth-over-time)), **Karaman and Pamuk (2013)** ([Different Paths to the Modern State in Europe](https://www.lse.ac.uk/european-institute/Assets/Documents/LEQS-Discussion-Papers/LEQSPaper37.pdf)), **Scheidel and Friesen (2009)**, **Tanzi and Schuknecht** ([Econlib, Government Growth](https://www.econlib.org/library/Enc/GovernmentGrowth.html)), **[OECD Revenue Statistics 2024](https://www.oecd.org/en/publications/2024/11/revenue-statistics-2024_6e88b46e.html)** and **[SIPRI military expenditure](https://www.sipri.org/publications/2025/sipri-fact-sheets/trends-world-military-expenditure-2024)**. Leader-keyed growth, productivity, extraction and funding tables, plus the army-knee and navy-crew anchors from the cited battles and ships; see [growth, cities and tech level](docs/terrestrial/population/growth-cities-and-tech.md#table-sources-and-checks).
- **Tóth, "[A theoretical analysis of groundwater flow in small drainage basins](https://doi.org/10.1029/JZ068i016p04795)"** (Journal of Geophysical Research, 1963) and **Freeze and Cherry, *Groundwater*** (Prentice-Hall, 1979). The regional flow-system reach and the silty-sand conductivity behind terminal lake seepage; see [rivers and lakes](docs/terrestrial/rivers-and-lakes.md#seepage).
- **Wikipedia, One-party state** ([definition](https://en.wikipedia.org/wiki/One-party_state)). Basis for the one-party republic type that replaces the socialist and fascist types.
- **Wikipedia, List of countries by system of government** ([country list](https://en.wikipedia.org/wiki/List_of_countries_by_system_of_government)). Basis for the government mix at leading TL 7.8.
- **Supan and Hübner, colonial area estimates**, as tabulated in [Lenin, Imperialism, chapter 6](https://www.marxists.org/archive/lenin/works/1916/imp-hsc/ch06.htm). Basis for the 1876 and 1914 colonial land shares.
- **Kendall-Taylor and co-authors, personalist regimes** ([CNAS](https://cnas.org/publications/commentary/how-personalist-politics-is-changing-democracies)) and **V-Dem Democracy Report 2025** ([report](https://www.v-dem.net/documents/60/V-dem-dr__2025_lowres.pdf)). Basis for estimating the share of personalist regimes in the modern republic mix.

- **Bennett et al. (2025), Cliopatria**, [global historical polity boundaries](https://github.com/Seshat-Global-History-Databank/cliopatria), [Scientific Data paper](https://doi.org/10.1038/s41597-025-04516-9), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). A Bronze Age attribute extract excludes geometry; see the source and metadata in `stats/`.

- **Spencer (2010), "Territorial expansion and primary state formation"** ([PNAS](https://pmc.ncbi.nlm.nih.gov/articles/PMC2867764/)) and **Heldring (2025, revised 2026), "Historical Government: Origins, Evolution and Varieties"** ([NBER working paper](https://www.nber.org/system/files/working_papers/w34370/w34370.pdf)). Evidence on early state formation and territorial scale informs the pre-Bronze state-held and size assumptions; see [tech levels](docs/terrestrial/population/tech-levels.md#state-held-land-and-realm-sizes).
- **Seshat: Global History Databank**, [polity territory estimates](https://www.seshat-db.com/sc/polity_territorys_all/?orderby=year_from&polity_id_x=32). Bronze Age Mesopotamian and Egyptian territorial estimates inform the early-state size profile; see [nation size calibration](docs/terrestrial/politics/distribution-history.md#measured-targets).

- **NSIDC Sea Ice Index**. The observed 1981–2010 monthly sea-ice extent climatology for Climate v2's Earth comparison. [Tables 5 and 11](https://nsidc.org/sites/default/files/nsidc-special-report-19.pdf).
- **Europa Universalis IV Wiki, [Trade goods](https://eu4.paradoxwikis.com/Trade_goods) and [Price Change events](https://eu4.paradoxwikis.com/Price_Change_events)**, and **Victoria 3 Wiki, [Goods](https://vic3.paradoxwikis.com/Goods)**. One good per province, and the base prices and dated price changes of the [trade goods](docs/terrestrial/economy/goods.md#the-list); goods EU4 lacks take their Victoria 3 price × 0.075.
- **FAO, FAOSTAT, [Crops and livestock products](https://www.fao.org/faostat/en/#data/QCL)**, read through [The Science Agriculture's 2023 table](https://www.scienceagri.com/2023/08/20-world-most-harvested-crops.html). The 2023 harvested areas of coffee, cocoa and natural rubber set the weights of [plantation crops](docs/terrestrial/trade-goods.md#plantation-crops).
- **Zarrillo et al. (2018), "The use and domestication of *Theobroma cacao* during the mid-Holocene in the upper Amazon"**, *Nature Ecology & Evolution* 2 ([paper](https://doi.org/10.1038/s41559-018-0697-x)), and **Hattox (1985), *Coffee and Coffeehouses***, University of Washington Press. The first tech levels of cocoa and coffee in [trade goods](docs/terrestrial/economy/goods.md#raw).
- **O'Brien (2015), *Prehistoric Copper Mining in Europe: 5500–500 BC***, Oxford University Press ([review](https://cambridge.org/core/journals/antiquity/article/abs/william-obrien-prehistoric-copper-mining-in-europe-5500500-bc-2015-xix345-pages-130-bw-illustrations-3-tables-oxford-oxford-university-press-9780199605651-hardback-85/781AE192F4872EAA79E6FC957D89886B)). Farmers mine ores without a state in [trade goods](docs/terrestrial/economy/goods.md#how-a-province-gets-its-good).
- **DavidRMilos, EU5 Georeferenced Map Dataset (EU5toGIS)**, built from *Europa Universalis V* map data. Location climate, vegetation, topography and raw material (`locations.gpkg`) and ports (`ports.gpkg`) give the trade goods table and its farmland shares; see [trade goods](docs/terrestrial/trade-goods.md).
- **Lujala, Rød & Thieme (2007), "Fighting over Oil: Introducing a New Dataset"**, *Conflict Management and Peace Science* 24(3); [PRIO PETRODATA v1.2](https://www.prio.org/data/11). Onshore oil and gas field polygons give the oil and gas weights of the trade goods table; see [trade goods](docs/terrestrial/trade-goods.md).
- **Íñigo Quílez, ["Value Noise Derivatives"](https://iquilezles.org/articles/morenoise/)**. Gradient noise with analytic derivatives and the derivative-damped fbm that carves eroded ridges and valleys in the tectonic planet shader at `/experiments/planet-renderer`.
- **Pierrehumbert (2011), ["A Palette of Climates for Gliese 581g"](https://doi.org/10.1088/2041-8205/726/1/L8)**, *ApJL* 726, L8; and **Yang, Cowan & Abbot (2013), ["Stabilizing Cloud Feedback Dramatically Expands the Habitable Zone of Tidally Locked Planets"](https://doi.org/10.1088/2041-8205/771/2/L45)**, *ApJL* 771, L45. The "eyeball" climate (open water around the substellar point, ice elsewhere) and the substellar convective cloud cap of the tide-locked mode in the tectonic planet shader at `/experiments/planet-renderer`.
- **Pike (1977), "Size-dependence in the shape of fresh impact craters on the Moon"**, in *Impact and Explosion Cratering* (Pergamon), 489–509; and **McGetchin, Settle & Head (1973), ["Radial thickness variation in impact crater ejecta"](https://doi.org/10.1016/0012-821X(73)90118-0)**, *EPSL* 20, 226–236. Crater depth, rim height, simple-to-complex transition and ejecta falloff in the baked cratered-moon and martian surfaces at `/experiments/planet-renderer`.
- **Pictogrammers, Material Design Icons** ([ruler](https://pictogrammers.com/library/mdi/icon/ruler/), [map-marker-path](https://pictogrammers.com/library/mdi/icon/map-marker-path/)). Icons for the measurement controls, and the [church](https://pictogrammers.com/library/mdi/icon/church/), [crown](https://pictogrammers.com/library/mdi/icon/crown/) and [star-four-points](https://pictogrammers.com/library/mdi/icon/star-four-points/) icons of the holy-site badges. The fleet badges use [sail-boat](https://pictogrammers.com/library/mdi/icon/sail-boat/) and [lock](https://pictogrammers.com/library/mdi/icon/lock/), and the raid badges [torch](https://pictogrammers.com/library/mdi/icon/torch/) and [fire](https://pictogrammers.com/library/mdi/icon/fire/). The religion wiki uses [handcuffs](https://pictogrammers.com/library/mdi/icon/handcuffs/) for Crime.
- **[Game-icons.net](https://game-icons.net/)** by [the Game Icons contributors](https://game-icons.net/about.html#authors), [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/), via [React Icons](https://react-icons.github.io/react-icons/icons/gi/). Culture and religion wiki symbols are resized and tinted.
- **[Google Material Icons](https://github.com/google/material-design-icons)** via React Icons. The religion wiki uses the checked box for Accepted and the crossed-out eye for Shunned.

- **World Orogen** ([planet generator](https://orogen.studio/generate), [source](https://github.com/raguilar011095/planet_heightmap_generation)). Visual reference for map-edge coordinate labels, and (`v2/js/present/belts.js`, `v2/js/terrain/records.js`, commit `ed466f9db71292e912d8d0160e689a67a994f2d9`) the island-arc, split-arc back-arc sea, Sunda-block and arc-height rules the arc crust stage ports; see [island arcs](docs/terrestrial/island-arcs.md). Also the present-day records stages (`v2/js/present/*.js`: crust raster, belts, past replay, geologic record, bent pieces, range shapes) and `v2/js/terrain/volcanoes.js` (volcano edifices) that the tectonics records and volcano stamps port; see [tectonics records](docs/terrestrial/tectonics.md) and [volcanoes](docs/terrestrial/volcanism.md). Also the rock and soil rules (`v2/js/geology/rocks.js`, `geology-config.js`, `v2/js/finish/finish-sediment.js`, `finish-wind.js`, `finish-ice.js`, `finish-config.js`, `v2/js/farming/farming.js`, `farming-config.js`, same commit) that the surface rock kinds, young sediment and soil fertility port; see [rocks and soil](docs/terrestrial/rocks-and-soil.md). Also the mineral deposit systems (`v2/js/geology/deposits.js`, `geology-config.js`, `district-shapes.js`, `district-thresholds.js`, same commit) that the deposit stage ports; see [mineral deposits](docs/terrestrial/deposits/overview.md). The bauxite test follows Price et al. (1997), the evaporite, peat and coal rules follow Bao et al. (2023), and district spacing follows Carlson (1991). Licensed GPL-3.0, as is this project.
- **Hartmann and Moosdorf (2012), GLiM, the Global Lithological Map** ([PANGAEA](https://doi.pangaea.de/10.1594/PANGAEA.788537)). Earth's share of sediments, metamorphics, plutonics and volcanics, read against our rock family shares in [rocks and soil](docs/terrestrial/rocks-and-soil.md); never used in the model.
- **USGS, loess as a Quaternary paleoenvironmental indicator** ([page](https://www.usgs.gov/publications/loess-a-quaternary-paleoenvironmental-indicator)) and the **Global Unconsolidated Sediments Map** ([GUM](https://www.geo.uni-hamburg.de/en/geologie/forschung/aquatische-geochemie/gum.html)). Earth's loess, glacial and alluvial shares of land, read against our young-sediment shares; never used in the model.
- **World Orogen, groundwater and terminal-lake pull request** ([pull request 152](https://github.com/raguilar011095/planet_heightmap_generation/pull/152), commit `66c3948fd31221cb254877c9b4ce925f4cdb92b7`: `finish-hydro.js`, `finish-config.js`, `finish-groundwater.js`). The terminal-lake balance, the rock permeability and soil texture tables, the wetland thresholds, and the spring and oasis classes that the groundwater stage ports; see [rivers and lakes](docs/terrestrial/rivers-and-lakes.md) and the [groundwater overview](docs/terrestrial/groundwater/overview.md). Licensed GPL-3.0, as is this project.
- **World Orogen, river regimes** ([source](https://github.com/raguilar011095/planet_heightmap_generation), commit `ed466f9db71292e912d8d0160e689a67a994f2d9`: `v2/js/finish/finish.js` `runoffMonths`, `v2/js/finish/finish-hydro.js` `riverYears`, `v2/js/finish/finish-config.js`, `v2/js/evolution/finish-view.js`). The snowmelt timing, lake regulation, dry-month thresholds, regime classes, flood-season months, fed-from-far-upstream rule and regime map styles that the river regimes port; see [rivers and lakes](docs/terrestrial/rivers-and-lakes.md#river-regimes). The degree-month melt sits inside the snow degree-day factors of Hock, R. (2003), [Temperature index melt modelling in mountain areas](https://doi.org/10.1016/S0022-1694(03)00257-9), Journal of Hydrology 282. Licensed GPL-3.0, as is this project.
- **Lake seasons.** Pekel et al. (2016), the JRC Global Surface Water dataset ([Data Users Guide](https://storage.googleapis.com/global-surface-water/downloads_ancillary/DataUsersGuidev2.pdf)), for permanent water against water present only some months; Cooley et al. (2021), [Human alteration of global surface water storage variability](https://www.nature.com/articles/s41586-021-03262-3), Nature 591, for natural lakes' 0.22 m and reservoirs' 0.86 m seasonal swing; Cael, Heathcote and Seekell (2017), [The volume and mean depth of Earth's lakes](https://nora.nerc.ac.uk/id/eprint/527318/1/2016GL071378.pdf), Geophysical Research Letters 44, for mean depth growing with area to the power 0.2; and the Mississippi basin channel width regression of [HESS 18, 4883 (2014)](https://hess.copernicus.org/articles/18/4883/2014/hess-18-4883-2014.pdf) for lake outlets. They set the permanent, seasonal and drying lake labels; see [rivers and lakes](docs/terrestrial/rivers-and-lakes.md#lake-seasons).
- **Songs of the Eons** ([SongsOfFOSS, MIT](https://github.com/SongsOfFOSS), `libsote/rock-qualities.lua`). Soil texture by rock type for hydraulic soil, mapped to our rock kinds as the pull request maps it; see [hydraulic soil](docs/terrestrial/groundwater/hydraulic-soil.md).
- **NPS, caves and karst** ([Cave and karst](https://www.nps.gov/subjects/caves/index.htm), [Types of caves](https://www.nps.gov/subjects/caves/types-of-caves.htm)) and **Goldscheider et al. (2020), "Global distribution of carbonate rocks and karst water resources"**, Hydrogeology Journal 28: 1661-1677, doi:10.1007/s10040-020-02139-5. The cave types (solution, sinkhole, grotto, lava tube, sea, talus, glacier) and the carbonate and evaporite karst kinds; see [karst and caves](docs/terrestrial/karst-and-caves.md).
- **Data Bayou, "Map of Caves in the USA"**. The reference for the karst classes (short, long, pseudo, absent, no karst) and for the density of notable cave dots; never used in the model.
- **Hayes (1979), "Barrier island morphology as a function of tidal and wave regime"**, in Leatherman (ed.), *Barrier Islands*, Academic Press, pp. 1-27 ([reference entry](https://rd.springer.com/referenceworkentry/10.1007/1-4020-3880-1_25)). The wave-energy classes (medium energy 0.6 to 1.5 m) behind the shore exposure classes; see [shoreline](docs/terrestrial/shoreline.md).
- **USACE, *Coastal Engineering Manual* (2002), EM 1110-2-1100, Part II Chapter 2** ([page](https://coastalengineeringmanual.tpub.com/Part-II-Chap2/index.htm)). Fetch-limited wave growth and the effective-fetch average over radials, in the ocean waves and shore exposure; see [marine conditions](docs/climate/marine-conditions.md) and [shoreline](docs/terrestrial/shoreline.md).
- **Ardhuin, Chapron & Collard (2009), "Observation of swell dissipation across oceans", *Geophys. Res. Lett.* 36, L06607** ([doi](https://doi.org/10.1029/2008GL037030)). The 3,300 km swell energy e-folding scale in the local weather swell term; see [marine conditions](docs/climate/marine-conditions.md#waves).
- **Vallis (2017), *Atmospheric and Oceanic Fluid Dynamics*, 2nd ed., Cambridge University Press** ([doi](https://doi.org/10.1017/9781107588417)). Thermal wind, deformation radius, stratification and the baroclinic-instability criterion behind the local weather storm table; see [local weather](docs/climate/local-weather.md#storm-table).
- **Held & Larichev (1996), "A scaling theory for horizontally homogeneous, baroclinically unstable flow on a beta plane", *J. Atmos. Sci.* 53, 946–952** ([doi](https://doi.org/10.1175/1520-0469(1996)053<0946:ASTFHH>2.0.CO;2)). Eddy velocities scaling with the thermal-wind shear in the storm table; see [local weather](docs/climate/local-weather.md#storm-table).
- **Phillips (1954), "Energy transformations and meridional circulations associated with simple baroclinic waves in a two-level, quasi-geostrophic model", *Tellus* 6, 273–286** ([doi](https://doi.org/10.3402/tellusa.v6i3.8734)). The shear-versus-β criticality that suppresses eddy wind in the subtropics; see [local weather](docs/climate/local-weather.md#storm-table).
- **Matsuno (1966), "Quasi-geostrophic motions in the equatorial area", *J. Meteor. Soc. Japan* 44, 25–43** ([doi](https://doi.org/10.2151/jmsj1965.44.1_25)). The equatorial deformation radius used as the storm table's tropical Coriolis floor; see [local weather](docs/climate/local-weather.md#storm-table).
- **Merlis & Schneider (2010), "Atmospheric dynamics of Earth-like tidally locked aquaplanets", *J. Adv. Model. Earth Syst.* 2, 13** ([doi](https://doi.org/10.3894/JAMES.2010.2.13)). Substellar-angle coordinates for the storm table and the substellar convective bias on locked worlds; see [local weather](docs/climate/local-weather.md#storm-table).
- **Menou (2013), "Water-trapped worlds", *Astrophys. J.* 774, 51** ([doi](https://doi.org/10.1088/0004-637X/774/1/51)). Night-side snowfall rate by rotation period on locked worlds; see [pressure](docs/climate/pressure.md) and [local weather](docs/climate/local-weather.md).
- **Eady (1949), "Long waves and cyclone waves", *Tellus* 1(3), 33–52** ([doi](https://doi.org/10.3402/tellusa.v1i3.8507)). Baroclinic growth rate proportional to f, so storm lifetime scales with the deformation radius in the local weather system scale; see [planet constants](docs/climate/local-weather.md#planet-constants).
- **Bagnold (1941), *The Physics of Blown Sand and Desert Dunes***, Methuen, London. Threshold friction velocity `∝ √(ρ_p g D / ρ_a)`, the gravity and air-density scaling of the local weather sand, dust and snow lifting thresholds; see [planet constants](docs/climate/local-weather.md#planet-constants).
- **Emanuel (1986), "An air–sea interaction theory for tropical cyclones. Part I: Steady-state maintenance", *J. Atmos. Sci.* 43, 585–605** ([doi](https://doi.org/10.1175/1520-0469(1986)043%3C0585:AASITF%3E2.0.CO;2)) and **Bister & Emanuel (1998), "Dissipative heating and hurricane intensity", *Meteorol. Atmos. Phys.* 65, 233–240** ([doi](https://doi.org/10.1007/BF01030791)). Potential intensity, the sea-temperature and pressure scaling of the local weather tropical-cyclone wind ceiling; see [condition rules](docs/climate/local-weather-conditions.md#tropical-cyclones).
- **Emanuel, Speer, Rotunno, Srivastava & Molina (1995), "Hypercanes: A possible link in global extinction scenarios", *J. Geophys. Res.* 100(D7), 13755–13765** ([doi](https://doi.org/10.1029/95JD01368)). Runaway cyclone intensity above about 40°C sea temperature, the local weather hypercane threshold; see [condition rules](docs/climate/local-weather-conditions.md#tropical-cyclones).
- **Ball (1956), "The theory of strong katabatic winds", *Aust. J. Phys.* 9, 373–386** ([doi](https://doi.org/10.1071/PH560373)) and **Parish & Bromwich (1987), "The surface windfield over the Antarctic ice sheets", *Nature* 328, 51–54** ([doi](https://doi.org/10.1038/328051a0)). The √(g sin α) katabatic speed scaling and the Antarctic coastal speeds it is fitted to; see [katabatic gales](docs/climate/local-weather-conditions.md#katabatic-gales).
- **WMO (2018), *Guide to Instruments and Methods of Observation*, WMO-No. 8**. Rain intensity classes; the ≥50 mm/h "violent" class is the local weather torrential rain band; see [condition rules](docs/climate/local-weather-conditions.md#precipitation-phase-and-rate-bands).
- **Balme & Greeley (2006), "Dust devils on Earth and Mars", *Rev. Geophys.* 44, RG3003** ([doi](https://doi.org/10.1029/2005RG000188)). Dust devils need strong insolation of bare, dry ground and light ambient wind; the gates of the local weather dust devil; see [condition rules](docs/climate/local-weather-conditions.md#dust-devils-waterspouts-and-black-ice).
- **Lawrence (2005), "The relationship between relative humidity and the dewpoint temperature in moist air", *Bull. Amer. Meteor. Soc.* 86, 225–233** ([doi](https://doi.org/10.1175/BAMS-86-2-225)). The 125 m per °C dew-point-spread estimate of the lifting condensation level used for local weather orographic fog; see [condition rules](docs/climate/local-weather-conditions.md#orographic-fog).
- **Golden (1974), "The life cycle of Florida Keys' waterspouts. I", *J. Appl. Meteor.* 13, 676–692** ([doi](https://doi.org/10.1175/1520-0450(1974)013%3C0676:TLCOFK%3E2.0.CO;2)). Fair-weather waterspouts form under cumulus lines over warm, shallow seas in light winds; the gates of the local weather waterspout; see [condition rules](docs/climate/local-weather-conditions.md#dust-devils-waterspouts-and-black-ice).
- **Fan, Li & Miguez-Macho (2013), "Global patterns of groundwater table depth"**, Science 339(6122): 940-943, doi:10.1126/science.1229881. The transmissivity e-folding depth, frost factor and wetland depth threshold; see [water table](docs/terrestrial/groundwater/water-table.md).
- **Gleeson et al. (2011), "Mapping permeability over the surface of the Earth"**, Geophysical Research Letters 38, L02401, doi:10.1029/2010GL045565. Rock permeability classes.
- **Doll & Fiedler (2008), "Global-scale modeling of groundwater recharge"**, Hydrology and Earth System Sciences 12: 863-885. The factors behind recharge from runoff, and the global recharge total read against ours.
- **Scanlon et al. (2006), "Global synthesis of groundwater recharge in semiarid and arid regions"**, Hydrological Processes 20: 3335-3370. Arid recharge is mostly focused beneath channels; stream-bed loss rate.
- **Wilson & Guan (2004), "Mountain-block hydrology and mountain-front recharge"**, in *Groundwater Recharge in a Desert Environment: The Southwestern United States*, AGU Water Science and Application 9. The range of mountain-block recharge that bounds the regional flux share.
- **Andreadis, Schumann & Pavelsky (2013), "A simple global river bankfull width and depth database"**, Water Resources Research 49: 7164-7168. Channel width from discharge.
- **Cosby et al. (1984), "A statistical exploration of the relationships of soil moisture characteristics to the physical properties of soils"**, Water Resources Research 20(6): 682-690, doi:10.1029/WR020i006p00682. Saturated conductivity from sand and clay.
- **Montgomery & Dietrich (1992), "Channel initiation and the problem of landscape scale"**, Science 255(5046): 826-830, doi:10.1126/science.255.5046.826. Hillslope lengths bounding the stream spacing floor.
- **Osland et al. (2017), mangrove range limits and freeze events**, Global Change Biology. The coldest-month threshold for mangroves.
- **Gallego-Sala & Prentice (2013), "Blanket peat biome endangered by climate change"**, Nature Climate Change 3: 152-155. Climate limits of peat accumulation, as a guide for the peat and meadow thresholds.
- **Nardi et al. (2019), GFPLAIN250m, a global high-resolution dataset of Earth's floodplains**, Scientific Data 6. Floodplain width scale, as a guide.
- **Bredehoeft (1997), "Safe yield and the water budget myth"**, Ground Water 35: 929-931. Why well yield is held under recharge.
- **Kleypas, McManus & Meñez (1999), "Environmental limits to coral reef development: where do we draw the line?"**, American Zoologist 39(1): 146-159. The 18 °C coldest-month limit for reef-building corals; see [seabed habitats](docs/terrestrial/seabed-habitats.md). Read through later papers that cite it, not the original text.
- **Duarte (1991), "Seagrass depth limits"**, Aquatic Botany 40(4): 363-377. The light-limited depth of seagrass meadows, the 30 m shallow-seabed depth in [seabed habitats](docs/terrestrial/seabed-habitats.md). Read through secondary sources, not the paper.
- **Jayathilake & Costello (2020), "A modelled global distribution of the kelp biome"**, Biological Conservation 252: 108815. The kelp biome as a cool-water coastal band, read against our kelp share; see [seabed habitats](docs/terrestrial/seabed-habitats.md). Abstract only; never used in the model.

- **Courtillot, Davaille, Besse & Stock (2003), "Three distinct types of hotspots in the Earth's mantle"**, Earth and Planetary Science Letters 205(3–4): 295–308, doi:10.1016/S0012-821X(02)01048-8. A handful of primary deep-mantle plumes, thousands of km apart; the plume count and spacing; see [volcanoes](docs/terrestrial/volcanism.md).
- **Sharp & Clague (2006), "50-Ma initiation of Hawaiian-Emperor bend records major change in Pacific plate motion"**, Science 313(5791): 1281–1284, doi:10.1126/science.1128489. Age of the Hawaiian-Emperor chain (about 80 Myr to its oldest seamounts) that sets the hotspot track length; see [volcanoes](docs/terrestrial/volcanism.md).
- **Ernst (2014), *Large Igneous Provinces***, Cambridge University Press, ISBN 978-0-521-87178-1. Sizes and ages of flood basalt provinces; see [volcanoes](docs/terrestrial/volcanism.md).

- **Scotese (2021), "An Atlas of Phanerozoic Paleogeographic Maps: The Seas Come In and the Seas Go Out"**, Annual Review of Earth and Planetary Sciences 49 ([record](https://www.researchgate.net/publication/350321168_An_Atlas_of_Phanerozoic_Paleogeographic_Maps_The_Seas_Come_In_and_the_Seas_Go_Out)). Flooded continental area peaked at about a third of the continents; the check on the epeiric share; see [tectonics record](docs/terrestrial/tectonics-record.md).
- **Ronov's estimate of sedimentary cover, via the National Academies** ([chapter](https://www.nap.edu/read/1345/chapter/13)). Sedimentary rocks cover about 80% of the land surface, and Precambrian rocks are at or near the surface in about 10% of the conterminous United States; the check on cover and bare shield shares.
- **Uyeda & Kanamori (1979), "Back-arc opening and the mode of subduction"**, Journal of Geophysical Research 84(B3): 1049–1061, doi:10.1029/JB084iB03p01049. The two end-member subduction styles (squeezed Andean margin versus a split-off arc with a sea behind it) behind the margin split chance; see [island arcs](docs/terrestrial/island-arcs.md).
- **Parsons & Sclater (1977), "An analysis of the variation of ocean floor bathymetry and heat flow with age"**, Journal of Geophysical Research 82(5): 803–827, doi:10.1029/JB082i005p00803. Half-space cooling depth of back-arc sea floor; see [island arcs](docs/terrestrial/island-arcs.md).
- **Piperno, Ranere, Holst, Iriarte & Dickau (2009), "Starch grain and phytolith evidence for early ninth millennium B.P. maize from the Central Balsas River Valley, Mexico"**, PNAS 106(13): 5019–5024, doi:10.1073/pnas.0812525106 ([PMC](https://pmc.ncbi.nlm.nih.gov/articles/PMC2664064)). Maize by 8,700 cal BP; with Kennett et al. 2020 it sets the farming dependence lag; see [farming](docs/terrestrial/population/farming.md).
- **Kennett et al. (2020), "Early isotopic evidence for maize as a staple grain in the Americas"**, Science Advances 6: eaba3245 ([record](https://digitalcommons.usf.edu/kip_articles/5878)). Maize a staple after about 4,000 cal BP; sets the farming dependence lag.
- **Sandom et al. (2014), "Global late Quaternary megafauna extinctions linked to humans, not climate change"**, Proceedings of the Royal Society B 281: 20133254, doi:10.1098/rspb.2013.3254 ([PMC](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC4071532/)). Extinction severity tracks hominin palaeobiogeography and is lowest in sub-Saharan Africa; the basis for herding only with animals from the migration origin's landmass; see [farming](docs/terrestrial/population/farming.md).
- **Vigne et al. (2012), "First wave of cultivators spread to Cyprus at least 10,600 y ago"**, PNAS 109(22): 8445–8449, doi:10.1073/pnas.1201693109, and **Zeder (2008), "Domestication and early agriculture in the Mediterranean Basin"**, PNAS 105(33): 11597–11604. Sheep, goats, cattle and pigs reach Cyprus by about 8500 BCE; the first livestock voyage knot (80 km); see [farming](docs/terrestrial/population/farming.md).
- **Blench (2007), "New palaeozoogeographical evidence for the settlement of Madagascar"**, Azania 42: 69–82, and **Boivin et al. (2013), "East Africa and Madagascar in the Indian Ocean world"**, Journal of World Prehistory 26: 213–281. Zebu cattle cross the Mozambique Channel by about 1000 CE; the second livestock voyage knot (400 km); see [farming](docs/terrestrial/population/farming.md).
- **Crosby (1972), *The Columbian Exchange: Biological and Cultural Consequences of 1492***, Greenwood. Livestock cross the Atlantic from 1493, the open-ocean livestock voyage knot, and crops follow, which ends the farming dependence lag; see [farming](docs/terrestrial/population/farming.md). Also the disease contact behind native collapse in [colonial cultures](docs/terrestrial/population/colonial-cultures.md).
- **Koch, Brierley, Maslin & Lewis (2019), "Earth system impacts of the European arrival and Great Dying in the Americas after 1492"**, *Quaternary Science Reviews* 207: 13–36 ([doi](https://doi.org/10.1016/j.quascirev.2018.12.004)). The 90% native collapse; see [colonial cultures](docs/terrestrial/population/colonial-cultures.md#settler-share).
- **Wilmshurst, Hunt, Lipo & Anderson (2011), "High-precision radiocarbon dating shows recent and rapid initial human colonization of East Polynesia"**, PNAS 108(5): 1815–1820 ([PMC](https://pmc.ncbi.nlm.nih.gov/articles/PMC3033267)), and **Schmitt (1968), *Demographic Statistics of Hawaii: 1778–1965***, University of Hawaii Press ([record](https://scholarspace.manoa.hawaii.edu/handle/10125/30985)). Hawaii's settlement date and its decline after contact, which set 500 years of isolation as enough for a full collapse; see [colonial cultures](docs/terrestrial/population/colonial-cultures.md#settler-share).
- **McNeill (1976), *Plagues and Peoples***, Anchor Press ([overview](https://en.wikipedia.org/wiki/Plagues_and_Peoples)). Connected Afro-Eurasia shared one disease pool, so land never isolated has no collapse; see [colonial cultures](docs/terrestrial/population/colonial-cultures.md#settler-share).
- **Acemoglu, Johnson & Robinson (2001), "The Colonial Origins of Comparative Development: An Empirical Investigation"**, *American Economic Review* 91(5): 1369–1401 ([doi](https://doi.org/10.1257/aer.91.5.1369)). Settler mortality by colony, the basis of the climate fitness of settlers; see [colonial cultures](docs/terrestrial/population/colonial-cultures.md#settler-share).
- **Pew Research Center (2010), "Tolerance and Tension: Islam and Christianity in Sub-Saharan Africa"** ([summary](https://www.pewresearch.org/short-reads/2010/04/28/christianity-and-islam-in-sub-saharan-africa/)). Traditional religions fell from 76% of the population in 1900 to 13% in 2010, the conversion share of forager peoples by tech level; see [religions](docs/terrestrial/population/religions.md#placement-and-types).
- **US Census Bureau, *Historical Statistics of the United States*, Series Z 1–19** ([table](https://census.gov/history/pdf/colonialpops.pdf)). Colonial population by 1750, the age at which a settler colony is mature; see [colonial cultures](docs/terrestrial/population/colonial-cultures.md#settler-share).
- **Nunn and Qian (2010), "The Columbian Exchange: A History and Assessment of Its Effects"**, *Journal of Economic Perspectives* 24(2): 163–188. New World crops became staples in the Old World within a century or two of 1500; the crop exchange cut-off of the farming dependence lag, see [farming](docs/terrestrial/population/farming.md).
- **Haines (1938), "Where did the Plains Indians get their horses?"**, American Anthropologist 40: 112–117, and **Roe (1955), *The Indian and the Horse***, University of Oklahoma Press. The spread of the horse across the Plains at about 30 km/yr; the colonial herd front speed; see [farming](docs/terrestrial/population/farming.md).
- **Umut Comak, Kron’thul** ([font announcement](https://www.reddit.com/r/callofcthulhu/comments/1kucc4m)). Visual reference for the carved procedural script style.
- **NASA JPL, Approximate Positions of the Planets** ([Keplerian elements](https://ssd.jpl.nasa.gov/planets/approx_pos.html)). Source for the eight Solar System planets' approximate J2000 starting phases and orbital orientations.
- **Sangil Lee, solar system simulator** ([sangillee.com](https://sangillee.com), [How to create the solar system](https://sangillee.com/2024-02-16-how-to-create-the-solar-system/)). The inspiration for the solar-system view's fading orbit trails, its readable (symbolic) layout versus a true-scale layout, its moon spacing, and the star's bloom flare.
- **Eggleton (1983), "Approximations to the radii of Roche lobes"**, ApJ 268, 368 ([ADS](https://ui.adsabs.harvard.edu/abs/1983ApJ...268..368E)). The Roche-lobe fraction used for the closest two stars can pass.
- **Holman & Wiegert (1999), "Long-Term Stability of Planets in Binary Systems"**. Empirical circumstellar and circumbinary generation limits. [Paper](https://doi.org/10.1086/300695) · [Multi-star orbit model](docs/celestial/multi-star-orbits.md)
- **Mardling & Aarseth (2001), "Tidal interactions in star cluster simulations"**. The periapsis floor used for hierarchical triple spacing. [Paper](https://doi.org/10.1046/j.1365-8711.2001.03974.x)
- **Mongoose Traveller, World Builder's Handbook**. The star, companion-star and orbit generation tables and rules the celestial model follows.
- **Bröde et al. (2012), “Deriving the operational procedure for the Universal Thermal Climate Index (UTCI)”** ([paper and polynomial coefficients](https://doi.org/10.1007/s00484-011-0454-1)). The shade UTCI used for the Misery Index and feels-like temperature.
- **Vidal et al. (2022), "Age of the oldest known Homo sapiens from eastern Africa"**, Nature 601, 579 ([paper](https://doi.org/10.1038/s41586-021-04275-8)). Places the Omo Kibish origin (about 36°E, 5°N) used as the start of the Earth import's migration search.

- **Cherry (1990), "The first colonization of the Mediterranean islands: a review of recent research"**, Journal of Mediterranean Archaeology 3, 145, and **Cherry & Leppard (2018), "Patterning and its causation in the pre-Neolithic colonization of the Mediterranean islands"**, Journal of Island and Coastal Archaeology 13, 191. Small Mediterranean islands show no secure foraging settlement before the Holocene; the basis for delaying dead-end small islands in the migration arrival field.
- **Walker et al. (2009), "Formal definition and dating of the GSSP (Global Stratotype Section and Point) for the base of the Holocene"**, Journal of Quaternary Science 24, 3 ([paper](https://doi.org/10.1002/jqs.1227)). The 11,700 BCE Holocene start used as the earliest year small islands can be settled.
- **Klein Goldewijk, Beusen, Doelman & Stehfest (2017), "Anthropogenic land use estimates for the Holocene – HYDE 3.2"**, Earth System Science Data 9, 927 ([paper](https://doi.org/10.5194/essd-9-927-2017), [data](https://doi.org/10.17026/dans-25g-gez3)). World population by year, the reference for the farming density calibration.
- **Klein Goldewijk, Beusen & Janssen (2010), "Long-term dynamic modeling of global population and built-up area in a spatially explicit way: HYDE 3.1"**, The Holocene 20(4), 565-573 ([paper](https://doi.org/10.1177/0959683609356587)). The population density bins and legend colors of the Population Density map mode.
- **Upstream PR #88, farming hearths and spread**, `raguilar011095/planet_heightmap_generation` at commit `632f0ec675d1d61b6d131514a923e25b59601840` ([repository](https://github.com/raguilar011095/planet_heightmap_generation)). The documented odds factors, speeds and capacities that the farming field adapts, and (commit `ed466f9db71292e912d8d0160e689a67a994f2d9`) the slope-loss and terrace rules behind the plough and terrace ground factors; see [farming](docs/terrestrial/population/farming.md).
- **Zimmermann, Hilpert & Wendt (2009), "Estimations of population density for selected periods between the Neolithic and AD 1800"**, Human Biology 81(2–3): 357–380, doi:10.3378/027.081.0313 ([paper](https://doi.org/10.3378/027.081.0313)). European prehistoric population densities behind the stateless farmer and herder TL cap anchors; see [tech levels](docs/terrestrial/population/tech-levels.md).
- **Lieth (1975), "Modeling the primary productivity of the world"**, in Primary Productivity of the Biosphere. The Miami model for net primary productivity.
- **Walsh & Lawler (1981), "Rainfall seasonality: description, spatial patterns and change through time"**, Weather 36, 201. The rain seasonality index.
- **Matranga (2024), "The Ecological Origins of Agriculture"**. Temperature seasonality and earlier adoption of agriculture.
- **Larson et al. (2014), "Current perspectives and the future of domestication studies"**, PNAS 111, 6139 ([paper](https://doi.org/10.1073/pnas.1323964111)). The domestication periods that bound the hearth schedule.
- **Ammerman & Cavalli-Sforza (1971), "Measuring the rate of spread of early farming in Europe"**, Man 6, 674. The Neolithic front speed.
- **Pinhasi, Fort & Ammerman (2005), "Tracing the origin and spread of agriculture in Europe"**, PLoS Biology 3, e410 ([paper](https://doi.org/10.1371/journal.pbio.0030410)). The dated early Neolithic sites and front speed used by the Earth diagnostic.
- **Marlowe (2005), "Hunter-gatherers and human evolution"**, Evolutionary Anthropology 14, 54. Forager population densities.
- **Lot (1929), "L'etat des paroisses et des feux de 1328"**, Bibliotheque de l'Ecole des Chartes 90, 51. The hearth survey behind the farming capacity per km2.
- **Middleton & Thomas (1997), World Atlas of Desertification, 2nd ed.**, UNEP. The aridity index classes.
- **Vecellio et al. (2022), "Evaluating the 35°C wet-bulb temperature adaptability threshold for young, healthy subjects (PSU HEAT Project)"**, Journal of Applied Physiology 132 ([paper](https://doi.org/10.1152/japplphysiol.00738.2021)). The 31 °C critical wet bulb behind the heat gate; see [habitability](docs/climate/habitability.md).
- **Sherwood & Huber (2010), "An adaptability limit to climate change due to heat stress"**, PNAS 107, 9552 ([paper](https://doi.org/10.1073/pnas.0913352107)). The 35 °C theoretical wet-bulb ceiling.
- **Allen et al. (1998), FAO Irrigation and Drainage Paper 56, Crop evapotranspiration**, equation 8 ([FAO](https://www.fao.org/4/x0490e/x0490e00.htm)). The psychrometric constant in the wet-bulb solve.
- **Stull (1947), "Vapor pressure of pure substances"**, via the [NIST Chemistry WebBook](https://webbook.nist.gov/cgi/cbook.cgi?ID=C7732185&Mask=4&Type=ANTOINE&Plot=on) Antoine constants for water. The boiling point at the surface pressure.
- **Butzer (1976), Early Hydraulic Civilization in Egypt**. Irrigated population density in the Nile valley.
- **Bocquet-Appel & Naji (2006), "Testing the Hypothesis of a Worldwide Neolithic Demographic Transition: Corroboration from American Cemeteries"**, Current Anthropology 47: 341–365. The share of immature skeletons rises by 20–30% over 500–700 years from the Mesolithic to the Neolithic. Sets `RAMP_YEARS`, behind the farming adoption lag; see [farming](docs/terrestrial/population/farming.md).
- **Southern African foraging-to-herding transition (2014)**, PLoS ONE. The herding spread rate of about 2.4 km per year.
- **Rowley-Conwy, forager-farmer frontier chapter**. The roughly 1,500-year forager-farmer frontier in northern Europe behind the forager hold decay.
- **Okabe & Ito (2008), "Color Universal Design"**. The colour-blind-safe palette of the Way of life map mode.
- **Brewer & Harrower, ColorBrewer 2.0**, Apache License 2.0 ([site](https://colorbrewer2.org)). The 11-class Spectral diverging ramp behind the tech level colour scale, as published in d3-scale-chromatic.
- **ArchaeoGLOBE Project (2019), "Archaeological assessment reveals Earth's early transformation through land use"**, Science 365, 897 ([data](https://doi.org/10.7910/DVN/NJVHQL)). Expert land-use ratings that the Earth diagnostic compares with.
- **Morris (2013), *The Measure of Civilization***, Princeton University Press ([book](https://press.princeton.edu/books/hardcover/9780691155685/the-measure-of-civilization)). Energy capture per person behind the watts-per-person ladder.
- **Kardashev (1964), "Transmission of Information by Extraterrestrial Civilizations"**, Soviet Astronomy 8, 217 ([ADS](https://ui.adsabs.harvard.edu/abs/1964SvA.....8..217K)), and **Sagan (1973), *The Cosmic Connection***, which interpolates it as K = (log10 W − 6) / 10 ([scale](https://en.wikipedia.org/wiki/Kardashev_scale)). The world power index.
- **Kander, Malanima & Warde (2013), *Power to the People: Energy in Europe over the Last Five Centuries***, Princeton University Press ([book](https://press.princeton.edu/books/hardcover/9780691143620/power-to-the-people)). The pre-industrial north–south energy gap is mostly heating fuel, so heating is left out of the tech measure.
- **Ashraf & Galor (2011), "Dynamics and Stagnation in the Malthusian Epoch"**, American Economic Review 101(5), 2003 ([paper](https://doi.org/10.1257/aer.101.5.2003)). Before industry, technology shows up as population density; the basis for skewing province tech level toward dense land.
- **Comin, Easterly & Gong (2010), "Was the Wealth of Nations Determined in 1000 BC?"**, American Economic Journal: Macroeconomics 2(3), 65 ([paper](https://doi.org/10.1257/mac.2.3.65)). Technology gaps persist and are only partly explained by density; keeps the density weight well below 1.
- **Pomeranz (2000), *The Great Divergence***, Princeton University Press ([book](https://press.princeton.edu/books/paperback/9780691090108/the-great-divergence)), and the **Maddison Project Database 2020** ([data](https://www.rug.nl/ggdc/historicaldevelopment/maddison/releases/maddison-project-database-2020)). The widest tech-level spread around 1900.
- **United Nations, World Population Prospects 2024** ([data](https://population.un.org/wpp/)) and **World Urbanization Prospects 2018** ([data](https://population.un.org/wup/)). The world population plateau and modern urban shares and city sizes.
- **Bairoch (1988), *Cities and Economic Development***, University of Chicago Press, and **Chandler (1987), *Four Thousand Years of Urban Growth***, Edwin Mellen Press ([catalogue](https://openlibrary.org/search?q=Four+Thousand+Years+of+Urban+Growth)). Historical urban shares and the largest city at each tech level.
- **Azgaar's Fantasy Map Generator** ([repository](https://github.com/Azgaar/Fantasy-Map-Generator), [goods table](https://github.com/Azgaar/Fantasy-Map-Generator/blob/master/src/data/goods.ts)). The first tech levels of most [trade goods](docs/terrestrial/economy/goods.md#raw).
- **Wikipedia, "Numéraire"** ([article](https://en.wikipedia.org/wiki/Num%C3%A9raire)). The numeraire convention used to anchor the market price level.
- **Wikipedia, "Drake Well"** ([article](https://en.wikipedia.org/wiki/Drake_Well)) and **"History of ferrous metallurgy"** ([article](https://en.wikipedia.org/wiki/History_of_ferrous_metallurgy)). The 1850s start of commercial oil wells (oil gated to tech level 5) and Iron Age carburised steel (steel at tech level 2).
- **de Vries (1984), *European Urbanization 1500–1800***, Harvard University Press, and **Modelski (2003), *World Cities: –3000 to 2000***, FAROS 2000. The 10,000 city threshold and 100,000 metropolis threshold for [settlement tiers](docs/terrestrial/economy/goods.md#map-and-wiki).
- **Wikipedia: [Tin sources and trade in ancient times](https://en.wikipedia.org/wiki/Tin_sources_and_trade_in_ancient_times), [Bronze](https://en.wikipedia.org/wiki/Bronze), [Arsenical bronze](https://en.wikipedia.org/wiki/Arsenical_bronze)**. The tech-level 1 gate for tin, Bronze, Tools and Arms, and the two bronze recipes.
- **Kelly (2013), *The Lifeways of Hunter-Gatherers: The Foraging Spectrum***, Cambridge University Press ([book](https://doi.org/10.1017/CBO9781139176132)). Forager population densities by environment; the anchors for the density-scaled forager tech-level cap; see [tech levels](docs/terrestrial/population/tech-levels.md).
- **Comin & Hobijn (2010), "An Exploration of Technology Diffusion"**, American Economic Review 100(5): 2031–2059, doi:10.1257/aer.100.5.2031 ([paper](https://doi.org/10.1257/aer.100.5.2031)). Average adoption lag of about 45 years across 104 technologies, from over a century to about a decade; calibrated the deferred contact-lag front; see [tech levels](docs/terrestrial/population/tech-levels.md).
- **Scheidel & Meeks, ORBIS: The Stanford Geospatial Network Model of the Roman World** ([orbis.stanford.edu](https://orbis.stanford.edu)). Sailing ships at 60-90 km/day against 20-30 km/day overland; the sea-to-land speed ratio of the deferred contact-lag front; see [tech levels](docs/terrestrial/population/tech-levels.md).
- **Prim (1957), "Shortest connection networks and some generalizations"**, Bell System Technical Journal 36(6). Minor land roads grow as a Prim-style tree from the major cities; see [road network](docs/terrestrial/mechanics/road-network.md).
- **Althöfer, Das, Dobkin, Joseph & Soares (1993), "On sparse spanners of weighted graphs"**, Discrete & Computational Geometry 9: 81–100. Major land roads are the greedy spanner of the Urquhart graph.
- **Barthélemy (2011), "Spatial networks"**, Physics Reports 499: 1–101. Real planar road networks average about 2.5–3 links per node, the density target for major roads.
- **Christaller (1933), *Die zentralen Orte in Süddeutschland* (Central Places in Southern Germany)**. Central place theory: market, traffic and administrative hierarchies space successive settlement tiers by factors of √3, 2 and √7. Road endpoints are thinned to a minimum spacing that grows with tech level, and major endpoints are spaced twice as far apart as minor ones (the traffic principle, K = 4); see [road network](docs/terrestrial/mechanics/road-network.md). Each centre's six same-order neighbours also set which nearby towns avoid making the same good; see [trade goods](docs/terrestrial/economy/goods.md#how-a-province-gets-its-good).
- **Fick and Hijmans, "[WorldClim 2: new 1-km spatial resolution climate surfaces for global land areas](https://doi.org/10.1002/joc.5086)"** (International Journal of Climatology, 2017). Its 10-minute elevation, already in `public/earth-data`, sets the land hypsometry the height curve's straight-line term is matched to; see [height scale](docs/terrestrial/height-scale.md).

- **Landform marker sources.** [Goldscheider et al. 2020](https://link.springer.com/article/10.1007/s10040-020-02139-5) (carbonate rock covers 15.2% of ice-free land, 13.1% of it tropical) for tower karst being rare; [Stutz and Pilkey 2011](https://today.duke.edu/2011/04/barrier) (2,149 barrier islands on about 10% of continental shores, tides up to 7 m) for the barrier-island tide limit; [A Revision and Critique of Atoll Numbers](https://muse.jhu.edu/article/967426) (611 atolls) for atolls; [Waterfalls: forms, distribution, processes and rates of recession](https://pressto.amu.edu.pl/index.php/qg/article/view/27731) for waterfalls avoiding soft rock; the [World Ocean Assessment fjord chapter](https://woa.un.org/third-world-ocean-assessment/changes-second-world-ocean-assessment/habitats/chapter-5-subchapter-5r-fjord-systems) for fjords lying poleward of about 42°; Wikipedia's [Erg](https://en.wikipedia.org/wiki/Erg_(landform)) and [Inselberg](https://en.wikipedia.org/wiki/Inselberg) for sand seas and inselbergs; the [NPS geyser page](https://www.nps.gov/features/yell/ofvec/exhibits/treasures/global/index.htm) for how few geyser fields exist; the [Earth Impact Database](https://en.wikipedia.org/wiki/Earth_Impact_Database) (190 confirmed impact structures) for the number of surviving impact craters. See [landform markers](docs/terrestrial/landforms.md).
