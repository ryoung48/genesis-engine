# Marine conditions

Ocean-facing provinces carry a tide and a wave reading in the province weather card's **Sea** block. Conditions are evaluated at one shore cell and one sea cell per province. They are display-only; the only world-generation effect is the tidal range described below.

## Wave height map

The **Weather → Waves** map colors ocean-facing land cells by the same province marine significant wave height used by the weather card, at the selected map-clock instant. Lake-only shores and cells without valid readings remain uncolored. A province shares its representative marine reading along its ocean-facing coast. The color scale is a single-hue blue ramp, deep blue for calm to near white for very high. Each Douglas band (the `MARINE_WAVES.seaStateBoundsM` edges 0, 0.1, 0.5, 1.25, 2.5, 4, 6, 9 and 14 m) gets an equal share and is interpolated linearly inside, so the common 0.1–2.5 m seas span three bands instead of the bottom sixth of a linear scale. Heights from 14 m upward share the top color. The nine stops are evenly spaced in OKLCH lightness (0.455–0.975, hue 255) and are decoded to linear RGB, because the globe treats region colors as linear and encodes them to sRGB. Land and ocean are dark and recessive so the coast stands out. The hover info box shows the actual height and its sea state through the same `WEATHER_DISPLAY.waveReading` formatter as the weather card, honoring metric/imperial units. Ice-covered seas read as 0 m, calm, because the map field stores heights only. Selecting an instantaneous weather map switches an annual manual clock to monthly.

## Tidal range

`post-elevation` builds `tidalSchedule` with `TIDAL_SCHEDULE.computeTidalSchedule({ moons: params.moons, params })` and turns it into the per-cell spring range `tidalRange` with `TIDAL_MAP.computeSpringTideMap`. `GenesisParams.moons` is required:

- The UI passes the main world's moons as shown in the solar-system panel (`displayMoons`), alongside the other system-derived overrides (`albedo`, `greenhouseFactor`, `seismologyTotalHeatingK`). Editing the moons afterwards takes effect on the next generation.
- Headless runs (history bench, tests) use `DEFAULT_WORLD_PARAMS.moons`, Earth's Moon (`SOL_SYSTEM.solLunaDefault`).
- A world with no moons gets a star-only range.

Moons are validated once by `TIDAL_CONTRIBUTORS.prepare` (`src/model/climate/ocean/tides/tidal-schedule/contributors`): periods are clamped between 1.5× the Roche limit and half the Hill sphere, eccentricity is capped below the Roche periapsis, and moons with no stable orbit are dropped. Preparation is idempotent. The stellar mass comes from `TIDAL_CONTRIBUTORS.starMassKg`, which falls back to the default spectral class for non-main-sequence stars.

### Strait damping

Nearly enclosed seas such as the Mediterranean, the Sea of Japan and the Gulf of Mexico have small tides because a narrow strait chokes the ocean tide. `TIDAL_STRAITS.damping` (`tidal-map/straits`) scales coastal ranges after the tier assignment, before the ranges spread offshore:

1. **Width:** each open-water cell's distance to the nearest land or lake cell, in km.
2. **Bottleneck:** a widest-path search from the widest cell of each ocean landmark. A cell's bottleneck is the largest narrowest-width over all water routes from there.
3. **Basin:** each water cell climbs the width field to its local maximum, the basin's interior.
4. **Factor:** `min(1, (ratio / 0.5)²)` with `ratio = bottleneck / interior width` at that maximum, floored at 0.1. A basin whose bottleneck half-width is at least 450 km is open (factor 1). A coastal cell takes the largest factor among its open-water neighbours.

Isolated sea landmarks have no ocean connection and take the floor. Damping is skipped when the world has no landmarks.

The constants:
- **450 km half-width:** the deep-ocean semidiurnal wavelength is about √(g × 4000 m) × 12.42 h ≈ 8,900 km, and openings wider than about a tenth of that do not choke the tide.
- **0.1 floor:** typical Mediterranean spring ranges (≈ 0.3 m) against Atlantic European coasts (≈ 3 m).
- **Squared ratio:** calibrated on the Earth heightmap import at 204,000 points. Median coastal factors there are Mediterranean 0.10, Red Sea 0.14, Gulf of Mexico 0.21, Sea of Japan 0.29, and 1 on Atlantic Europe, Pacific Japan and the Bay of Fundy.

Resonance is not modelled, so resonant basins behind narrow mouths, like Hudson Bay or the Persian Gulf, come out too small.

`tidalRange` feeds the coast cause of [wetlands](../terrestrial/groundwater/wetlands.md) and the tidal-flat and estuary rules of the [shoreline](../terrestrial/shoreline.md), so moons change the history start state. `pnpm report:history` records `diagnostics.terrain.marshShare` (marsh share of land regions) and `diagnostics.terrain.tidalMaxForce`.

**Limitation:** in gas-giant-moon mode the parent giant is not a tide contributor; only the sibling moons are.

## Ocean-facing provinces

A cell is open water when it is not land and not a lake landmark (`LANDMARKS.openWaterMask`, built on `LANDMARKS.isLake`). Seas count. `provinces.waterAccess` is not reused because sea-only coasts are demoted to its lake tier.

`PROVINCE_LOCATIONS.build` sets `ProvinceLocation.marine`:

- **Shore cell:** the province land cell with the most open-water neighbours; ties go to the larger `tidalRange`, then the lower index.
- **Sea cell:** the shore's open-water neighbour with the most open-water neighbours, ties to the lower index.
- `null` when no land cell touches open water, the world has no landmarks, or the province was placed by the approximate nearest-land fallback.

## Waves

Fetch, height and sea ice live in `OCEAN_WAVES` (`src/model/climate/ocean/waves`), shared with the [shoreline](../terrestrial/shoreline.md) exposure; `MARINE_WAVES` keeps the province-level sampling and sea state. The weather worker builds one extra `WEATHER_BASELINE` per ocean-facing province for its sea cell and samples it with `WEATHER_REGION.sample`. That sample never enters `WEATHER_AGGREGATION`, so province weather values are unchanged. Hourly and monthly outlooks use the value-only `LOCAL_WEATHER.sampleProvinceValues` and skip marine work.

- **Fetch:** a walk from the sea cell along the upwind great circle. Each step takes the neighbour best aligned with the circle's forward tangent and stops before land or a lake, on a non-positive alignment or on a revisited cell. It never reroutes around an obstruction. Distance is capped at 2000 km. The wind sea uses `OCEAN_WAVES.effectiveFetch`, the Saville weighted mean `ΣF cos²α / Σcos α` of five walks at −45°, −22.5°, 0°, +22.5° and +45° around the wind (the same average as the [shoreline](../terrestrial/shoreline.md#exposure) exposure). A single upwind ray gave zero fetch for every offshore wind, so 80% of the 35% calm readings on the 204k reference world came from offshore winds with a median 5 m/s.
- **Growth:** USACE *Coastal Engineering Manual* (2002) fetch-limited growth with `C_D = 0.001 (1.1 + 0.035 U)` and `u*² = C_D U²`: `Hs = 4.13e-2 u* √(F/g)`, capped by the fully developed Pierson–Moskowitz sea `0.21 (1.06 U)² / g`. The 1.06 factor converts the 10 m wind to 19.5 m. Gravity comes from the planet radius with Earth's mean density.
- **Sea ice:** frozen when the sea cell has perennial ice, or seasonal ice with a seasonal normal temperature at or below −1.8 °C. Frozen seas report `iceCovered` and no height.
- **Sea state:** Douglas scale (WMO code 3700): calm < 0.1 m, smooth < 0.5, slight < 1.25, moderate < 2.5, rough < 4, very rough < 6, high < 9, very high < 14, phenomenal beyond.
- **Swell:** `MARINE_SWELL` (`marine/swell`) follows the weather that made it. When the context is built, `MARINE_SWELL.sources` walks sixteen bearings up to 8000 km with `OCEAN_WAVES.trace` and keeps a source every half system beyond one system, where one system is the weather draws' correlation scale, 600 km on Earth times the [system scale](local-weather.md#planet-constants). A source stores its region, bearing, distance, the open water still behind it (its fetch) and the unit vector toward the coast. `MARINE_SWELL.climate` keeps references to the world's monthly wind, temperature and sea-ice arrays, with no copies. At each reading every source is sampled at its departure time, the current time minus `distance / c_g`, where the deep-water group speed is `c_g = gT/4π`. `T` is the source's period for the monthly mean speed widened by the calm-branch spread, `√(|mean|² + 2σ²)`. The source wind is the seasonally interpolated monthly vector plus the local weather anomaly: the same `weather-branch`, `wind-east` and `wind-north` draws as hourly weather, with the sea spread `WEATHER_INPUTS.windSpread` and the [storm table](local-weather.md#storm-table) eddy wind at the source cell, blended between the bracketing months. Sea ice at the source blocks it. Its height comes from `OCEAN_WAVES.height` for that wind and fetch, times `√(L/(L+x))` for spreading from a storm of the system size L and `exp(−x / 6600 km)` for dissipation, half the steepest swell energy e-folding scale of 3300 km measured by Ardhuin et al. (2009). Energy reaching the coast is `H² · (2/π) cos²α · (2π/16)`, a cos² directional spread of the source wind around the coastward direction (`α`) over one 22.5° sector; a uniform sea of height H therefore delivers H. Each bearing keeps its strongest source, and bearings add in energy: `swell = √Σ E_b`. The dominant bearing gives the swell direction (`swellFromDeg`, compass "from") and its period (`swellPeriodS`), from `OCEAN_WAVES.period`, the USACE fetch-limited period `g T_p/u* = 0.651 (gF/u*²)^⅓` capped at the fully developed 239.8. Deep-water swell keeps that period on the way. The reported height is `√(wind sea² + swell²)`. The weather card shows the swell as height, direction and period.
- **Calibration:** on the 204k reference world (seed 14963991, 400 coastal provinces × 120 instants), calm fell from 35.1% with wind sea only to 5.0% with swell, and to 3.7% once sea winds followed the [storm table](local-weather.md#storm-table) (`stats/weather/waves-storms-2026-12-04.json`). The median height is now 1.21 m (90th percentile 3.48 m), against 0.31 m at first and 0.85 m before the storm table. Swell has a median of 0.65 m (90th percentile 2.02 m) and a median period of 11.8 s (10th–90th percentile 6.4–20.0 s). Rough or higher seas are 17.8% of readings. Swell changes storm to storm: before the storm table the median coefficient of variation of a province's swell over the year was 0.68. Building the context takes about 2.5 s at 204k points. A full Waves map takes about 0.79 s.
- **Excluded:** cyclone winds, the soft wind cap, daily wind modulation and front veer at swell sources, duration-limited growth, shoaling, refraction and breaking.

## Conditions at sea

`MarineSnapshot.phenomenon` is the sea sample's primary phenomenon. The Waves row shows it as **Conditions at sea** only when it is a waterspout, the one phenomenon that only the sea sample produces (see [condition rules](local-weather-conditions.md#dust-devils-waterspouts-and-black-ice)). Other sea-sample phenomena stay hidden so the card does not show two competing weather readings for one province.

## Tides

`WEATHER_MARINE.tide` runs in the display layer, next to `WEATHER_SKY.moons`. Both use the generated world's captured `params` and prepared `params.moons`, not the live editor.

- **Equilibrium tide:** `ζ = Σ C_k P2(cos ψ_k)` over the star and each moon, minus its rotational mean `Σ C_k [1.5 (sin φ sin δ)² + 0.75 (cos φ cos δ)² − 0.5]`. `C_k` is `TIDAL_FORCE.tideContribution` at `cos ψ = 1`, moons at their semi-major axis. A moon the world is tidally locked to is omitted. Declinations and hour angles come from `WEATHER_SKY.positions`, using inclined, eccentric Kepler positions in the [shared eclipse frame](../celestial/eclipses.md#frame).
- **Scaling:** `level = springRangeM (ζ − ζ̄) / (1.5 cos² φ_eff Σ C)` with `φ_eff = min(|φ|, 60°)`. Aligned bodies at a low-latitude shore give a daily range equal to the shore's `tidalRange`. Beyond 60° the range tapers with cos² φ.
- **Lag:** a per-shore uniform draw in `[0, 1)` times half the dominant contributor's transit period, so neighbouring coasts have high water at different times.
- **Sampling:** a horizon of `min(1.25 T_dom, 7 days)` with step `min(T_min / 144, horizon / 180)`, at most 4096 steps. Every sample resolves the clock afresh with `WEATHER_CLOCK.resolve`. The card shows the current level and direction, the first strict high and low after now (or "Not found within forecast"), and a spring/neap label from the first full dominant transit: spring at ≥ 80 % of the spring range, neap at ≤ 50 %.
- **No tidal cycle:** locked worlds, a zero spring range, or no tide-raising bodies.

## Limitations

Tides ignore basin resonance (strait damping only reduces ranges) and amphidromic geometry. Display positions include moon eccentricity and inclination, but amplitude uses mean distance and transit periods remain mean-rate approximations. Correcting argument of periapsis to longitude of perihelion minus ascending node intentionally changes generated forces for nonzero-node moons; default/history Luna remains identical. Display tides change with the corrected sky positions. Spring/neap thresholds are Earth-like heuristics. Swell keeps one source per bearing, uses one travel time per source (from the monthly period, not the departing storm's), and reports only the dominant train's direction and period.
