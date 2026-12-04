# Local weather decision tree

The sole generator is `src/model/climate/weather/local/decision`. It ports the decision tree and cloud table from the sibling `world-generator/src/models/cells/weather/index.ts`, replacing its dice with correlated draws and applying the numeric constraints agreed for this project. It does not infer atmospheric profiles, CAPE, cloud heights or particle transport. Tropical cyclones come from the generated cyclone-risk field and are applied in `region` (see Tropical cyclones).

## Vocabulary

42 primary phenomena:

- Sky and surface: clear skies, cloudy, dew, frost, black ice.
- Obscuration: mist, fog, freezing fog, ice fog, ice crystals.
- Rain: drizzle, freezing drizzle, light rain, moderate rain, heavy rain, torrential rain, light showers, rain showers, freezing rain, rain and snow.
- Convective: thunderstorm, hail, tornado, waterspout, thundersnow.
- Snow: light snow, moderate snow, heavy snow, snow showers, heavy snow showers, drifting snow, blizzard.
- Wind-raised particles: blowing sand, blowing dust, sand storm, dust storm, dust devil.
- Wind: katabatic gale.
- Tropical cyclones: tropical storm, hurricane, hypercane.

Rain and snow labels are bands of the rate that actually falls (see Precipitation phase and rate bands). "Rain and snow" is the British "sleet": a rain–snow mix, partitioned half liquid and half snow. Ice pellets are not a separate outcome.

Cloud/sky descriptions: clear skies, cirrus clouds, altostratus clouds, stratus clouds, altocumulus clouds, stratocumulus clouds, cumulus clouds and nimbus clouds.

## Original probabilities and cloud table

Monthly rainfall, rescaled to an Earth-length month (`mm × Earth year / world year`), interpolates the original probability scale: 0/10/25/50/100/150/200/250 mm maps to 0.06/0.18/0.30/0.42/0.54/0.68/0.80/0.92. Above 250 mm the last segment continues, capped at probability one. Negative rainfall is clamped to zero. These values come from the sibling model's `weather/rain/index.ts`.

Five regimes lie on one storminess axis, ordered stormy → rainy → overcast → cloudy → clear, and a single correlated branch draw (600 km/48 h) selects the regime by cumulative share. Neighbouring states therefore follow each other: clearing passes through cloudy and overcast instead of jumping between unrelated slices.

The wet share is p, as in the original. Its stormy fraction is `clamp(0.25 + 0.015 × T, 0.25, 0.6)` for monthly mean temperature T °C: about 0.4 at 10°C, matching the original 0.35/0.90, and 0.6 at ≥23°C, near the ~60% convective share of tropical rain (TRMM). The 0.25 floor keeps cold-season synoptic storms (blizzard, thundersnow) that the stormy regime also represents.

The dry share 1−p splits into overcast, cloudy and clear so the expected cloud cover equals the monthly cloud fraction (see the cloud coverage constraint). Without cloud data the dry split is the original 0.64/0.12/0.12 renormalized without windy: 0.727/0.136/0.136.

Windy and fog are overlays that never move regime boundaries. A dry regime whose condensation ladder (below) yields fog, freezing fog or ice fog becomes the fog regime. Otherwise a dry regime with wind ≥8 m/s becomes windy. A rainy or stormy hour that ends without precipitation at ≥8 m/s is also reported as windy (a windy lull in a wet system). Every overlay keeps its regime's cloud category. Each sample also reports its base regime before the windy relabel, so wind can be compared by regime.

Let p be the rainfall probability. Arid means p<0.15, semi-arid 0.15≤p<0.25, moderate 0.25≤p<0.40 and wet p≥0.40. Those names are the original cloud-table bins, not a new biome classification.

| Regime | Arid | Semi-arid | Moderate | Wet |
| --- | --- | --- | --- | --- |
| Clear | clear skies | clear skies | clear skies | clear skies |
| Overcast | cirrus | cirrus | altostratus | stratus |
| Rainy | altostratus | stratus | stratus | cumulus (≥15°C or <0°C) / stratus |
| Stormy | cumulus | nimbus | nimbus | nimbus |
| Cloudy | altocumulus | cumulus | cumulus | stratocumulus |

This table is used for the five base regimes; windy keeps the category of the regime it overlays. Three deliberate changes from the original table:

- Wet-climate rainy hours are cumulus (showers) when the monthly mean is ≥15°C or below 0°C, and stratus in between. At 15°C the stormy-share formula's convective fraction is about one half, so cool maritime rain is mostly layered. A wet month below 0°C means a snowbelt climate, where cold air crossing open water or lakes produces convective snow showers.
- Wet-climate cloudy hours are stratocumulus, the commonest low cloud of moist climates, instead of altostratus.
- Non-precipitating cumulus at night is reported as stratocumulus, since fair-weather cumulus spreads out or dies after sunset.

Overcast and cloudy hours, and rainy hours in which no rain falls (using the overcast shares), do not use their table entry for the reported cloud. Each hour reports one predominant type, chosen as low, middle or high cloud by a correlated cloud-layer draw (600 km/48 h, so a region keeps its cloud deck for a day or two). The table entry still drives that hour's weather outcomes. The low/middle shares by climate band (arid, semi-arid, moderate, wet) are:

| Type | Arid | Semi-arid | Moderate | Wet |
| --- | --- | --- | --- | --- |
| Overcast | 0.15/0.45 | 0.30/0.45 | 0.45/0.40 | 0.60/0.30 |
| Cloudy | 0.30/0.45 | 0.45/0.35 | 0.55/0.30 | 0.65/0.25 |

The remainder of each row is high cloud.
- Low cloud: stratus (wet) or stratocumulus for overcast; stratocumulus (wet) or cumulus for cloudy.
- Middle cloud: altostratus for overcast, altocumulus for cloudy.
- High cloud: cirrus.

Surface cloud atlases over land (Warren and Hahn) report middle clouds in roughly a third of observations and stratus in about a tenth, counted per layer. One-type-per-hour shares should sit below that, so the middle shares are 0.25–0.45. Drier climates lean to middle and high cloud because moist low cloud needs boundary-layer humidity. These shares are design choices checked against the bench, not calibrated values.

Ahead of a front, falling pressure moves `0.5 × low × clamp(−tendency/2 hPa, 0, 1)` of the low share to altostratus in overcast hours and to cirrus in cloudy hours. That follows the warm-front sequence of cirrus, then cirrostratus, then altostratus, then nimbostratus as a system approaches.

Fog from overcast or cloudy hours with cloud cover (advective fog) is reported as stratus, cloud at ground level. Radiative fog keeps the clear regime's category. Light rain has altostratus, stratus and nimbus associations; precipitation never globally forces nimbus.

## Original phenomenon branches

Temperature boundaries below are the original Fahrenheit boundaries where given in °F, applied to the actual generated temperature. The generator otherwise stores Celsius.

- Stormy/nimbus: a precipitation candidate occurs with probability min(1,2p). With dew point at or above the [planet's](local-weather.md#planet-constants) thunderstorm floor (55°F, 12.8°C, at 1 bar) it is a thunderstorm, or hail or tornado for the shares given under Severe-weather modulation. 55°F is the common forecasting floor for boundary-layer moisture that supports deep convection. It replaces the old 69°F air-temperature floor, which excluded most cool-season and evening mid-latitude storms. Below that dew point the candidate takes the precipitation phase below: heavy rain, rain and snow, freezing rain, or the snow share. 2% of the snow share is thundersnow; the rest is blizzard. Otherwise it is quiet cloudy weather.
- Stormy/cumulus: the same candidate probability gives convective light rain or light snow through the precipitation phase, labelled as showers. Otherwise it is cloudy.
- Rainy/altostratus: probability p gives light rain or light snow through the precipitation phase; otherwise cloudy.
- Rainy/stratus: the candidate is light rain/light snow, changing with probability p to heavy rain/moderate snow.
- Rainy/cumulus: the candidate is convective drizzle-weight rain/light snow, changing with probability p to moderate rain/moderate snow, all labelled as showers.
- Windy: in a snow-season month (monthly mean <0°C) and below −0.5°C, lying snow is assumed. Sustained wind ≥13 m/s (times the [planet's](local-weather.md#planet-constants) lifting factor) gives a ground blizzard: 13 m/s is where blowing snow typically cuts visibility below 400 m for loose snow. 8–13 m/s (both scaled by the lifting factor) gives drifting snow below eye level: dry-snow transport thresholds are roughly 4–11 m/s, averaging about 7.7 m/s (Li & Pomeroy 1997, J. Appl. Meteor. 36:205). Neither has falling snow. Monthly temperature stands in for lying snow, which the model does not store. Windy wet-regime lulls use the same rule.
- Windy (dry regime): bare desert/sparse ground with aridity <0.3 gives blowing sand/dust at gusts ≥10 m/s and sand/dust storm at gusts ≥15 m/s, both times the lifting factor. Otherwise it is quiet weather with the selected cloud category.
- Condensation ladder for dry regimes, replacing the original p/2p/3p fog draw:
  - Clear skies (radiative) use clear-sky surface cooling and only form fog, mist and deposits at night. Ice crystals also forms by day.
  - Overcast and cloudy (advective) first test cloud immersion (see Orographic fog), then use their cloud-reduced surface temperature at any hour, so advection and sea fog are not excluded in the afternoon.
  - Depression ≤0.5°C with wind ≤2.5 m/s (radiative) or ≤10 m/s (advective) gives fog. From −10°C to 32°F it is freezing fog: below about −10°C supercooled droplets glaciate quickly, so droplet fog is mostly a 0 to −10°C phenomenon (Gultepe et al. 2007, Pure Appl. Geophys. 164:1121). From −10°C to −30°F saturated air gives no fog. Below −30°F it is ice fog only with wind ≤2.5 m/s; natural ice fog is a calm-air phenomenon.
  - Ice crystals needs the clear regime, air ≤−25°C, wind ≤5 m/s, and vapour at or above ice saturation (Magnus water and ice formulas). Polar observations report it mainly in clear, calm air colder than about −25°C.
  - Mist (depression ≤2°C) needs ≥32°F and wind ≤8 m/s.
  - Deposition uses the surface margin, surface minus dew point: dew above 0°C at margin ≤0; frost at margin ≤1°C below 0°C.
  - Advective regimes test mist before deposition. Clear nights test deposition first, because dew forms on radiating surfaces before the air itself saturates.
- Clear by day, cloudy and overcast otherwise have quiet weather: clear skies when their category is clear skies, otherwise cloudy.

## Explicit numeric constraints

These are the deliberate changes to the old rules; there is no second classifier.

- Wind uses the existing climate vectors and correlated numeric anomalies, not wind dice. Dry-branch windiness starts at 8 m/s sustained. Blowing sand/dust and sand/dust storms require the existing bare-ground source (desert code 1 / sparse code 2, land excluding ice) and aridity <0.3. The storm threshold of gusts ≥15 m/s (about 10 m/s sustained) lies within the 7–13 m/s 10 m thresholds at which desert sand and dust lift. Blowing particles cap visibility at 5 km, storms at 300 m.
- Thunderstorm, hail and tornado require temperature/dew-point depression <10°C on top of the dew-point floor; otherwise the candidate becomes heavy rain. No instability or upper-air score remains.
- Blizzard requires gusts ≥15.6 m/s, following the US definition of sustained wind or frequent gusts of 35 mph; otherwise its candidate becomes moderate snow. Falling- and blowing-snow visibility uses `max(50,10000/(1+24×extinction))` metres, with extinction equal to snow water rate/2.5 plus (gust/15.6)^2 when snow is falling or blowing and gusts reach that threshold. A blizzard must have visibility <400 m and remain eligible at the current time and 1/2/3 hours earlier; otherwise its displayed outcome is snowfall. The 8, 13, 15.6 m/s and 400 m limits are shared through `WEATHER_DECISION.limits()`.
- Zero mean rainfall forbids a falling-precipitation result. Surface/deposition phenomena, ice crystals, drifting snow and blowing particles are dry outcomes. Wet outcomes receive liquid water, snow, a 50/50 liquid/snow partition for rain and snow, or all ice for hail.

## Severe-weather modulation

The stormy share is `clamp(base × (1 + b), 0, 0.9)`, where `base` is the temperature-driven share above and `b` the diurnal convective bias.

- Diurnal bias: `b = A × cos(2π(solarPhase − 0.625))`, peaking at 15:00 local solar time, with A = +0.4 over land and −0.15 over ocean (so oceans peak near 03:00). Dai (2001, J. Climate 14:1092) finds late-afternoon land maxima of tens of percent of the daily mean and weaker early-morning ocean maxima. The bias averages to zero over a day. Because the wet-hour rate and acceptance are normalised against the monthly mean, this moves rain between hours without changing monthly totals.
- Tide-locked bias: `b = 0.8 × sin(solar elevation)`, fixed in time. The substellar point is a permanent afternoon: its rain is the convergence zone's deep convection, rising where the surface winds meet (Merlis & Schneider 2010). An amplitude of 0.8 takes the stormy share to the 0.9 cap from 17°C at the substellar point, as Earth's tropical land afternoon (+0.4) does from 27°C. On the night side, b reaches −0.8 under the permanent inversion, suppressing storms, hail and dust devils. On a 60k-point locked world (480 h orbit), thunderstorm hours within 10° of the substellar point rose from 7% to 16% (120 h orbit: 5% to 10%). Monthly totals are unchanged.
- Hail: of thunderstorm candidates, `0.1 × land × (1 + b) × organisation × survival` become hail (relative intensity 4, partitioned entirely as ice).
  - `organisation = min(1, 0.25 + 0.75 × max(s, tornadoRisk))`, with `s` the [storm-track weight](local-weather.md#climate-inputs-and-time) from the storm table. The storm-track term stands in for the vertical shear that organises long-lived hail-producing updrafts. The generated tornado-risk field marks severe-convection environments (moist, flat, mid-latitude interiors). The 0.25 floor keeps tropical highland hail possible.
  - `survival = clamp((4.5 − H)/1, 0, 1)`, where `H = max(0, monthly T)/Γ` km is the freezing-level height above ground for the planet's lapse rate Γ (6.5 K/km on Earth). The 3.5–4.5 km melting depths stay Earth values: fall time through the warm layer also changes with gravity and air density, which this does not model. Hail rarely reaches the surface when the melting level is above about 4–4.5 km (cf. Prein & Holland 2018, Weather Clim. Extremes 22:10); survival fades from 3.5 to 4.5 km. This stops lowland tropical hail without a fixed surface-temperature cut-off.
  - The 0.1 ceiling is an uncalibrated bound, checked against the bench. Ocean hail is excluded as rare. Hail follows the thunderstorm humidity gate and uses the cumulonimbus category.
- Tornado: of thunderstorm candidates, `0.015 × land × tornadoRisk × (1 + b)` become tornado (relative intensity 5, liquid, cumulonimbus). This uses the generated tornado-risk field (0–1; moist, flat, mid-latitude interiors score highest). At risk 1 it gives about 1.5% of thunderstorm hours. Oklahoma averages about 60 tornadoes a year over 181,000 km² (NOAA Storm Prediction Center climatology), roughly one tornado-hour a year per 2,000 km² province against 50–100 thunderstorm hours. The diurnal bias b gives the late-afternoon peak. A tornado sets the gust to at least `29 + 20u` m/s: 29 m/s is the bottom of the EF0 3-second gust range, and the span covers EF0–EF1, the ratings of most tornadoes. It is the province-scale "tornado in the area" condition, not a point strike. Tornadoes are otherwise outside the province weather; hail organisation and outflow gusts also read the tornado-risk field.
- Convective outflow gusts: thunderstorm, hail, tornado and thundersnow raise the gust to at least `10 + 10u + 10 × max(0, b) + 5 × hail + 5 × tornadoRisk` m/s, where u is the gust draw. Ordinary outflow therefore gusts 10–20 m/s, typical of thunderstorm peak gusts. Afternoon, hail and severe environments push the tail past 25.7 m/s (58 mph), the US severe-thunderstorm wind criterion.
- Squall is not modelled separately: outflow gusts carry the visible effect, and a gust-front label would need convective downdraft information the tree lacks.

## Precipitation phase and rate bands

Phase follows the wet-bulb temperature, approximated as `Tw = T − (T − Td)/3` with the depression capped at 15°C (no dew point: `Tw = T`). The snow fraction is logistic, `s = 1/(1 + exp(Tw − 1°C))`, centred on the ~1°C near-surface temperature at which rain and snow are equally likely (Jennings et al. 2018, Nat. Commun. 9:1148). A wet candidate splits into snow `s²`, rain and snow `2s(1−s)` and liquid `(1−s)²`, so the phases overlap in a transition band instead of switching at one temperature. Liquid becomes freezing rain when the air temperature is below 0°C. Split outcomes under 0.1% of the candidate weight are dropped.

Freezing rain also needs a warm layer aloft, which the column-free model cannot see. Between −5°C and 0°C a warm-nose share `n = 0.4 × clamp((T + 5)/4, 0, 1) × clamp(0.5 + (T − monthly T)/8, 0, 1)` of the snow and rain-and-snow weight in layered-cloud branches becomes freezing rain. Shower branches (cumulus) get no warm-nose share, because the warm layer comes with frontal layered cloud. It is full from −1°C to 0°C and zero at −5°C, following the surface range of most freezing-rain reports (Cortinas et al. 2004, Wea. Forecasting 19:377). The second factor favours hours warmer than the monthly mean, standing in for warm advection on the warm side of a system. The 0.4 ceiling is an uncalibrated bound, checked against the bench.

After the rate is drawn, labels are re-banded by it:

- Rain uses the AMS intensity classes: light rain <2.5, moderate rain <7.6 and heavy rain ≥7.6 mm/h. Torrential rain is ≥50 mm/h, the WMO "violent" rain class (WMO-No. 8, *Guide to Instruments and Methods of Observation*). Drizzle (<0.5 mm/h) and freezing drizzle need a stratus cloud category; drizzle is small drops from stratus, not just a low rate. Light rain from other clouds stays light rain.
- Convective rain from cumulus branches is light showers <2.5, rain showers <7.6, heavy rain ≥7.6 and torrential rain ≥50 mm/h.
- Snow uses water-equivalent rates where the snowfall visibility formula (below) gives the NWS light/moderate/heavy limits of about 1 km and 0.5 km: light snow <1, moderate snow <2 and heavy snow ≥2 mm/h. Convective snow is snow showers <2 and heavy snow showers ≥2 mm/h.
- Thunderstorm, hail, tornado, thundersnow, rain and snow, freezing rain, blizzard and tropical cyclones keep their labels.

The relative intensities below only set the rate split between candidates; the label shown comes from the rate.

Rain lowers visibility through `0.025 × (liquid rate)^0.6` added to the snow extinction, about 3 km at 10 mm/h and 1.4 km at 50 mm/h.

## Rainfall occurrence and intensity

The old tree has no precipitation amounts. Its wet candidates carry relative intensities:

| Candidate | Relative intensity |
| --- | ---: |
| Drizzle / freezing drizzle | 0.2 |
| Light rain / light showers / freezing rain / rain and snow | 1 |
| Moderate rain / rain showers / waterspout | 3 |
| Hail | 4 |
| Thunderstorm / tornado | 5 |
| Heavy rain / torrential rain / tropical storm / hurricane / hypercane | 10 |
| Light snow | 0.2 |
| Moderate snow / snow showers | 1 |
| Heavy snow | 2 |
| Blizzard / thundersnow | 2.5 |

Showers take the intensity of the candidate they relabel.

Occurrence and intensity are set separately. Let r be the monthly-curve mean rate and T the monthly mean temperature. The climatological wet-hour intensity is `I = max(0.3, 0.6 × 1.065^T)` mm/h: 6.5%/K is Clausius–Clapeyron scaling, 0.6 mm/h at 0°C gives about 1.2 mm/h at 11°C as in mid-latitude maritime hourly records, and the floor keeps snow water equivalent finite. There is no upper bound: hotter months concentrate the same total into fewer, heavier hours (7.4 mm/h at 40°C, 14 mm/h at 50°C), so greenhouse worlds reach torrential rain. Earth months below 31°C are unchanged from the former 4 mm/h cap. The target wet-hour fraction is `f = min(0.3, r/I)`; 0.3 is about the wettest station hourly occurrence.

Let W be the tree's probability of a wet candidate and E its expected relative intensity. A wet candidate is accepted when the correlated precipitation draw u < a = min(1, f/W), with rate `(relative × W/E) × r/(aW) × −ln(u/a)`. On acceptance u/a is uniform, so the exponential factor has mean one, the expected rate is exactly r and precipitation-field cores are heaviest. Rejection yields quiet weather with the same cloud category. Occurrence no longer depends on the candidates' relative intensities, so snow and rain climates with equal totals precipitate comparably often.

## Orographic fog

Cloud forests and foggy summits sit inside cloud: air pushed up a windward slope cools to its dew point below the site. Each weather baseline stores `upwindRiseM`, the site's height above the lowest surface (sea level for water) along a 100 km upwind great-circle walk, for 16 wind bearings.
- The walk reuses `OCEAN_WAVES.trace` on an all-passable mesh field.
- 100 km covers the windward flank of a mountain range and is two to three cells at 204k points.
- At sample time the rise is interpolated to the current wind direction. Downslope (negative) rises count as zero, and so does wind below 2 m/s (light breeze), which forces no ascent.
- Immersion needs a rise of at least 300 m. On the 204k reference world (seed 14963991), the 90th-percentile upwind rise of lowland (<0.5 km) sites is 240–320 m. Below that, nearly saturated air in windy or rainless wet hours was being reported as hill fog, and tropical lowland fog rose from 2.8% to 8.1% of hours. Lower rises are left to the ordinary condensation ladder.

The site's air is taken back down the rise to the foot. With environmental cooling of 6.5°C/km and a dew point falling 1.8°C/km in rising unsaturated air (both times the planet's gravity scale, as is the 125 m/°C below), the foot's dew-point spread is `spread + 4.7 × rise km`. The lifted cloud base is 125 m per °C of that spread, the lifting condensation level (Lawrence 2005, BAMS 86:225). The site is in cloud when its rise is at least that high, which works out to a rise of about 0.3 km per °C of local spread. The result is:
- fog at ≥0°C;
- freezing fog from −10°C to 0°C;
- nothing below −10°C, where cloud glaciates (see the condensation ladder).

There is no wind gate, because hill fog is wind-driven. Immersion applies to overcast and cloudy hours (reported as stratus at ground level, like advective fog) and to wet-regime hours in which no precipitation falls. Precipitating hours keep their precipitation. The clear regime never immerses, so expected cover still equals the monthly cloud fraction.

Limits: the site's dew point comes from the climate humidity estimate, which has no elevation term. Cell-mean elevations at coarse resolution flatten slopes, so narrow ridges immerse less often than they should. Cloud forests as a vegetation class are not generated.

## Dust devils, waterspouts and black ice

These three are "in the area" conditions, like the tornado: a province-scale report, not a point strike.

- **Dust devil** (dry, land only): the clear regime by day over the bare-ground source used for blowing sand/dust (desert or sparse ground, aridity <0.3). Its share of clear hours is `0.25 × sun × calm × max(0, 1 + b)`.
  - `sun = clamp((elevation − 30°)/20°, 0, 1)`. Dust devils need strong heating of dry ground (Balme & Greeley 2006, Rev. Geophys. 44:RG3003), so they fade out below a 30° sun and reach full strength from 50°.
  - `calm = clamp((8 − wind)/4, 0, 1)`. They form in light-to-moderate ambient wind and are sheared apart in stronger flow. Full strength is at ≤4 m/s, falling to zero at the 8 m/s windy threshold, where the clear regime becomes windy anyway.
  - The diurnal bias b gives the early-afternoon peak.
  - The 0.25 ceiling is an uncalibrated bound, checked against the bench. Dust devils change no wind, gust or visibility value.
- **Waterspout** (wet, sea only): it takes a share of the convective candidates over open water. In the stormy nimbus branch it shares the thunderstorm candidate, as tornado and hail do over land, behind the same dew-point gate. In the stormy cumulus and rainy cumulus shower branches it scales the shower outcomes down.
  - The share is `0.1 × clamp((monthly T − 18°C)/8, 0, 1) × clamp((10 − wind)/5, 0, 1)`. Fair-weather waterspouts form under cumulus lines over warm seas in light winds (Golden 1974, J. Appl. Meteor. 13:676). The share is full over seas whose monthly mean air temperature is ≥26°C (the usual deep-convection sea-surface threshold) and zero below 18°C. It is full in wind ≤5 m/s and zero from 10 m/s (about 20 kt).
  - The 0.1 ceiling matches the hail bound and is uncalibrated.
  - Cold-air waterspouts, such as those over the Great Lakes in autumn, need an air–water temperature contrast the model cannot see, so they are excluded.
  - A waterspout has relative intensity 3, liquid water and the cumulonimbus category. Only the marine sea sample can produce one; see [marine conditions](marine-conditions.md#conditions-at-sea).
- **Black ice** (dry, land only): a dry, non-precipitating hour below 0°C whose outcome is clear skies, cloudy or frost becomes black ice when the location had liquid precipitation 2, 4 or 6 hours earlier. That includes rain, drizzle, freezing rain, freezing drizzle and the liquid half of rain and snow.
  - The window is one 6-hour precipitation-lattice step. 2-hour steps resolve that lattice and cost at most three extra samples.
  - Refreezing of standing water after a cold front, and lingering freezing-rain glaze, both fall inside it. Fog, drifting snow and the other dry outcomes keep their label.
  - The model stores no surface water, melt or road treatment, so ice older than 6 hours is not reported.

## Tropical cyclones

The generated `cycloneRisk` field (0–1, normalised to its 99th percentile) drives tropical storms and hurricanes. In a month, a sample's cyclone share is `0.01 × risk × clamp(1 − (warmest monthly T − monthly T)/3, 0, 1)`. Storms are confined to the warm season within 3°C of the warmest month. The share is 1% of peak-season hours at the highest-risk coasts, about 30 hours a year over a four-month season: one to three tropical-storm passages of 12–24 hours, typical of the most exposed Gulf and western-Pacific coasts.

A dedicated correlated draw (600 km/48 h) marks the share's upper tail. Its depth x ∈ (0, 1] within that tail sets sustained wind `17.5 + (V − 17.5)x²` m/s, overriding lower winds. Tropical storm starts at 17.5 m/s (34 kt). Hurricane is ≥32.9 m/s (64 kt, Saffir–Simpson category 1), rising to the ceiling V at the core.

V follows Emanuel's potential intensity, `V² ∝ (T_s − T_o)/T_o × (k*_s − k)` (Emanuel 1986; Bister & Emanuel 1998). With a fixed outflow temperature `T_o` = 200 K and the enthalpy gap proportional to the saturation mixing ratio `0.622 e_s(T_s)/p`, it is `V = 47.5 × √[(T_s − 200 K) e_s(T_s) / (pressureScale × (301 K − 200 K) e_s(28°C))]` m/s, using the month's mean temperature for `T_s`. That keeps the previous 47.5 m/s at 28°C and 1 bar, gives about 51 m/s at 30°C and 44 m/s at 26°C, and rises steeply on hot or thin-atmosphere worlds. Where V is below 17.5 m/s no cyclone forms. Hurricane hours (≥32.9 m/s) are therefore no longer a fixed share. The outflow temperature is an Earth tropopause value; hot worlds with a warmer upper atmosphere would come out weaker.

A cyclone hour forces the stormy regime and an accepted precipitation draw, then relabels the outcome tropical storm, hurricane or hypercane with the cumulonimbus category.

A hypercane is a cyclone hour whose sustained wind reaches the potential intensity of a 40°C sea at 1 bar (70.2 m/s). Above sea temperatures of about 40°C Emanuel's steady potential-intensity solution breaks down into runaway intensification (Emanuel et al. 1995, J. Geophys. Res. 100:13755), so these winds only occur over very hot seas, or over cooler seas under a thin atmosphere, where the same ceiling is reached sooner. The ceiling formula keeps growing with sea temperature rather than modelling the runaway itself. This adds rain above the monthly mean during those hours, an intentional excess bounded by the 1% share.

## Katabatic gales

Cold air pooled on an ice sheet drains downhill at night. `WEATHER_BASELINE` records, for each month and each of the 16 bearings it already traces for orographic fog, the slope from the site up to the highest cell within 100 km, times the share of that 100 km path that is iced land (perennial ice, or seasonal ice in a month at or below 0°C). The largest of these, the katabatic drive `d`, and its bearing are kept per month.

At night the katabatic wind is `U_k = 90 × √(gravityScale × d)` m/s, blowing downslope. Ball (1956, Aust. J. Phys. 9:373) gives the frictional balance `U² ∝ g (Δθ/θ) h sin α`; the coefficient 90 m/s folds in the inversion strength and layer depth and is fitted so a fully iced 1.5% slope gives 11 m/s and a 5% coastal escarpment 20 m/s, the range of Antarctic coastal katabatics (Parish & Bromwich 1987, Nature 328:51). Weighting by the iced share keeps steep but small mountain glaciers below gale force (a 20% slope with 10% ice gives 13 m/s). When `U_k` exceeds the synoptic wind it sets the speed and direction, and gusts follow it.

A night hour whose katabatic wind is at least 17.2 m/s (Beaufort gale) and sets the wind is labelled katabatic gale when its outcome would otherwise be clear skies, cloudy, frost or drifting snow. A ground blizzard keeps its label, since blowing snow is the reported hazard there. Daytime solar heating is assumed to stop the drainage; cloud cover, which weakens it, is not modelled.

## Cloud coverage constraint

The cloud table chooses the category; the regime shares set coverage. Nominal mean covers are stormy 0.95, rainy 0.9, overcast 0.9, cloudy 0.5 and clear 0.1, following the okta conventions for overcast (≥7/8), partly cloudy (3–5/8) and few clouds (1–2/8). Let C be the interpolated monthly cloud fraction and m = (C − wet cover)/(1−p) the mean cover the dry hours must supply.

- m ≤ 0.1: all dry hours are clear, with clear cover scaled to m; if m < 0, wet covers also scale down to C.
- 0.1 < m ≤ the overcast/cloudy average: clear takes `1 − (m − 0.1)/(average − 0.1)`, and overcast and cloudy split the rest equally.
- Larger m: no clear hours; the overcast share rises toward one and covers scale up (capped at 1) as needed.

The clear share therefore falls in cloudy climates and rises in clear ones, and expected cover equals C. Each sample's cover is its regime mean spread uniformly by the precipitation draw's thickness `1−u`: `2m(1−u)` for m<0.5, otherwise `1−2(1−m)u`, so precipitating samples lean toward thick cover and partly cloudy skies occur. Clear-regime cover below 1/16 (half an okta) rounds to exactly clear. Above it, the category is cumulus by day and cirrus by night, so a "mostly clear" sky names its few clouds. When C=0 and r=0 the wet share is zero. A cloud-bearing regime whose mean cover is zero reports cloud coverage/type as unavailable instead of inventing positive coverage. Missing cloud input stays unavailable.

## Presentation vocabulary

The generated primary phenomenon and cloud category go directly to the wiki and bench. There is no later rain/snow/intensity-to-label mapping. Province aggregation keeps its representative regime, phenomenon and cloud description together. See [local weather](local-weather.md) for time, correlation, aggregation and diagnostics.
