import { CLIMATE } from "@/model/climate/classification/climate"
import { HYDROLOGY } from "@/model/climate/classification/hydrology"
import { ICE } from "@/model/climate/classification/ice"
import { KOPPEN } from "@/model/climate/classification/koppen"
import { PASTA } from "@/model/climate/classification/pasta"
import type { PastaDebug } from "@/model/climate/classification/pasta/types"
import { VEGETATION } from "@/model/climate/classification/vegetation"
import { HABITABILITY } from "@/model/climate/habitability"
import { OBSERVED_EARTH } from "@/model/climate/observed-earth"
import { COASTAL_MASK } from "@/model/climate/ocean/tides/coastal-mask"
import { TIDAL_MAP } from "@/model/climate/ocean/tides/tidal-map"
import { TIDAL_SCHEDULE } from "@/model/climate/ocean/tides/tidal-schedule"
import { CALENDAR } from "@/model/climate/shared/calendar"
import type { GenesisRainfall } from "@/model/climate/types"
import { CYCLONES } from "@/model/climate/weather/cyclones"
import { TORNADOES } from "@/model/climate/weather/tornadoes"
import { CLIMATE_V2 } from "@/model/climatev2"
import { CLIMATEV2_ORBIT } from "@/model/climatev2/orbit"
import { CLIMATEV2_TIMING } from "@/model/climatev2/timing"
import type { GenesisCaveSites } from "@/model/geography/terrain/caves/types"
import { CLASSIFICATION } from "@/model/geography/terrain/classification"
import { DEPOSITS } from "@/model/geography/terrain/deposits"
import type { GenesisDeposits } from "@/model/geography/terrain/deposits/types"
import { GROUNDWATER } from "@/model/geography/terrain/groundwater"
import type {
	GroundwaterLayers,
	GroundwaterStats,
} from "@/model/geography/terrain/groundwater/types"
import { HAZARDS } from "@/model/geography/terrain/hazards"
import { KARST_CAVES } from "@/model/geography/terrain/karst-caves"
import type {
	GenesisKarst,
	KarstCavesStats,
} from "@/model/geography/terrain/karst-caves/types"
import { LAKES } from "@/model/geography/terrain/lakes"
import { LANDMARKS } from "@/model/geography/terrain/landmarks"
import type { GenesisLandmarks } from "@/model/geography/terrain/landmarks/types"
import { LOCATIONS } from "@/model/geography/terrain/locations"
import type { GenesisLocations } from "@/model/geography/terrain/locations/types"
import { PROVINCES } from "@/model/geography/terrain/provinces"
import { RIVERS } from "@/model/geography/terrain/rivers"
import type { GenesisRivers } from "@/model/geography/terrain/rivers/types"
import { ROCKS } from "@/model/geography/terrain/rocks"
import type { GenesisSurface } from "@/model/geography/terrain/rocks/types"
import { SEABED } from "@/model/geography/terrain/seabed"
import type {
	SeabedLayers,
	SeabedStats,
} from "@/model/geography/terrain/seabed/types"
import { SHORE } from "@/model/geography/terrain/shore"
import { SHORE_EXPOSURE } from "@/model/geography/terrain/shore/exposure"
import type { ShoreExposure } from "@/model/geography/terrain/shore/exposure/types"
import type {
	ShoreLayers,
	ShoreStats,
} from "@/model/geography/terrain/shore/types"
import { SOILS } from "@/model/geography/terrain/soils"
import { PLACEMENT } from "@/model/history/sim/nations/placement"
import { TARGET_PROFILE } from "@/model/history/sim/targets"
import type {
	PostPipelineInput,
	PostPipelineOutput,
} from "@/model/pipelines/post-elevation/types"
import type { GenesisWorld } from "@/model/pipelines/types"
import { STATS } from "@/model/shared/math/stats"
import { RNG } from "@/model/shared/random/rng"
import { TIMING } from "@/model/shared/timing"
import type { StageTiming } from "@/model/shared/timing/types"
import { UNITS } from "@/model/shared/units"
import { ERAS } from "@/model/society/eras"
import { FARMING } from "@/model/society/farming"
import { FARMING_WAY_OF_LIFE } from "@/model/society/farming/way-of-life"
import { TRADE_GOODS } from "@/model/society/infrastructure/trade/trade-goods"
import { MIGRATION } from "@/model/society/migration"
import { DESOLATE_CROSSINGS } from "@/model/society/migration/desolate-crossings"
import { PLANET_CALENDAR } from "@/model/society/planet-calendar"
import { POPULATION } from "@/model/society/population"
import type { ProvincePopulation } from "@/model/society/population/types"
import { TECH_LEVEL } from "@/model/society/tech-level"
import { TECH_START } from "@/model/society/tech-level/start-year"
import type { GenesisProvinces } from "@/model/society/types"

const LAKE_RETENTION_THRESHOLD = 100

const MIGRATION_HORIZON_YEAR = 10000

const AGRARIAN_PREFERENCE_FLOOR = 0.05

// States prefer farming and herding land but may still take foraging land.
function agrarianPreference(share: number): number {
	return AGRARIAN_PREFERENCE_FLOOR + (1 - AGRARIAN_PREFERENCE_FLOOR) * share
}

function reconcileClosedWaterBodies(params: {
	isLand: Uint8Array
	riverLand: Uint8Array
	landmarks: Pick<GenesisLandmarks, "regionLandmark" | "type" | "count">
	rainfall: Pick<GenesisRainfall, "annual">
	protectedRegions?: Uint8Array
}): void {
	const { isLand, riverLand, landmarks, rainfall, protectedRegions } = params
	const rainfallSum = new Float32Array(landmarks.count)
	const rainfallCount = new Int32Array(landmarks.count)

	for (let r = 0; r < isLand.length; r++) {
		if (isLand[r]) continue
		const landmarkId = landmarks.regionLandmark[r]
		if (
			landmarkId < 0 ||
			landmarks.type[landmarkId] !== LANDMARKS.landmarkTypeLake
		)
			continue
		rainfallSum[landmarkId] += rainfall.annual[r]
		rainfallCount[landmarkId]++
	}

	for (let r = 0; r < isLand.length; r++) {
		if (isLand[r]) continue
		if (protectedRegions?.[r]) continue
		const landmarkId = landmarks.regionLandmark[r]
		if (
			landmarkId < 0 ||
			landmarks.type[landmarkId] !== LANDMARKS.landmarkTypeLake
		)
			continue

		const avgRain =
			rainfallCount[landmarkId] > 0
				? rainfallSum[landmarkId] / rainfallCount[landmarkId]
				: 0
		if (avgRain < LAKE_RETENTION_THRESHOLD) {
			isLand[r] = 1
			riverLand[r] = 1
		}
	}
}

function runPostElevationPipeline(
	input: PostPipelineInput,
): PostPipelineOutput {
	const {
		mesh,
		elevation,
		elevation_km,
		isLand,
		riverLand,
		distCoast,
		oceanDist,
		params,
		emergedLand,
		boundary,
		distFields,
		volcanoActivity,
		surface,
		onProgress,
		realLakeRegions,
		realRivers,
		realProvinceSeeds,
		eu4ProvinceIds,
		eu4ProvinceFallbackSeeds,
		realClimateMonthly,
		realClimateWidth,
		realClimateHeight,
		realClimateMonths,
		realClimateScale,
		realClimateNoData,
		realPrecipMonthly,
		realPrecipWidth,
		realPrecipHeight,
		realPrecipMonths,
		realPrecipScale,
		realPrecipNoData,
		realCloudCoverMonthly,
		realCloudCoverWidth,
		realCloudCoverHeight,
		realCloudCoverMonths,
		realCloudCoverScale,
		realCloudCoverNoData,
		realDtrMonthly,
		realDtrWidth,
		realDtrHeight,
		realDtrMonths,
		realDtrScale,
		realDtrNoData,
		realWindUMonthly,
		realWindVMonthly,
		realWindWidth,
		realWindHeight,
		realWindMonths,
		realWindScale,
		realWindNoData,
		realCurrentUMonthly,
		realCurrentVMonthly,
		realCurrentWidth,
		realCurrentHeight,
		realCurrentMonths,
		realCurrentScale,
		realCurrentNoData,
		realSstAnomalyMonthly,
		realSstAnomalyWidth,
		realSstAnomalyHeight,
		realSstAnomalyMonths,
		realSstAnomalyScale,
		realSstAnomalyNoData,
	} = input
	const timings: StageTiming[] = []
	// ── Climate ────────────────────────────────────────────────────────
	let t0 = performance.now()
	const isLocked = params.tideLock?.type === "solar"
	const climateInput = {
		mesh,
		elevationKm: elevation_km,
		isLand,
		params,
		procedural: Boolean(surface),
	}
	const climateV2 = isLocked
		? CLIMATE_V2.computeLocked(climateInput)
		: CLIMATE_V2.computeForWorld(climateInput)
	const climate = CLIMATE_V2.toClimate({ mesh, params, v2: climateV2 })
	TIMING.record({ stage: "Post: climate", startedAt: t0, timings })
	TIMING.attach({
		stage: "Post: climate",
		timings,
		children: CLIMATEV2_TIMING.toStages(climateV2.timing),
	})
	onProgress?.("Post: climate", 42)

	const wind = climateV2.wind
	onProgress?.("Post: wind", 43)

	t0 = performance.now()
	const currentLandmarks = LANDMARKS.computeLandmarks({ mesh, isLand })
	TIMING.record({ stage: "Post: current landmarks", startedAt: t0, timings })

	const N = mesh.numRegions
	t0 = performance.now()
	const circulation = "circulation" in climateV2 ? climateV2.circulation : null
	onProgress?.("Post: circulation", 44)

	const slopeScore = CLASSIFICATION.computeSlopeScore({
		mesh,
		elevationKm: elevation_km,
		planetRadiusKm: params.planetRadiusKm,
	})

	// ── Ocean SST ────────────────────────────────────────────────────────
	t0 = performance.now()
	let observedWind: GenesisWorld["observedWind"] | undefined
	if (
		realWindUMonthly &&
		realWindVMonthly &&
		realWindWidth &&
		realWindHeight &&
		realWindMonths &&
		realWindScale !== undefined &&
		realWindNoData !== undefined
	) {
		const windHolder: { observedWind?: GenesisWorld["observedWind"] } = {}
		OBSERVED_EARTH.attachObservedEarthWind({
			mesh,
			world: windHolder,
			realWindUMonthly,
			realWindVMonthly,
			realWindWidth,
			realWindHeight,
			realWindMonths,
			realWindScale,
			realWindNoData,
		})
		observedWind = windHolder.observedWind
	}
	const oceanCurrents = climateV2.oceanCurrents
	if ("petMonthly" in climateV2) climate.pet_monthly.set(climateV2.petMonthly)
	else HYDROLOGY.refreshClimatePetMonthly({ climate, params })
	TIMING.record({ stage: "Post: ocean SST", startedAt: t0, timings })

	// ── Rainfall ───────────────────────────────────────────────────────
	t0 = performance.now()
	onProgress?.("Post: rainfall", 54)
	const rainfall: GenesisRainfall = {
		monthly: climateV2.rainfallMonthly,
		annual: climateV2.rainfallAnnual,
	}

	reconcileClosedWaterBodies({
		isLand,
		riverLand,
		landmarks: currentLandmarks,
		rainfall,
		protectedRegions: realLakeRegions,
	})

	// ── Diurnal temperature range + PET ───────────────────────────────
	t0 = performance.now()
	const { monthly: dtr_monthly, annual: dtr_annual } = climateV2.diurnalRange
	if (!isLocked)
		HYDROLOGY.fillPetMonthlyHargreaves({
			temperatureMonthly: climate.temperature_monthly,
			rangeMonthly: dtr_monthly,
			insolationMonthly: climate.insolation_monthly,
			petMonthly: climate.pet_monthly,
			dpm: CALENDAR.earthDaysPerMonth(params),
		})
	CLIMATE.applyDtrToClimateMinMax({ climate, dtr_monthly, N })
	TIMING.record({ stage: "Post: dtr + pet", startedAt: t0, timings })
	onProgress?.("Post: dtr + pet", 56)

	t0 = performance.now()
	let hydrology = HYDROLOGY.computeHydrologyFields({
		climate,
		rainfall,
		isLand: riverLand,
	})
	TIMING.record({ stage: "Post: hydrology", startedAt: t0, timings })
	onProgress?.("Post: hydrology", 57)

	// ── Rivers ─────────────────────────────────────────────────────────
	// Real river/lake data (Earth import) replaces the whole procedural
	// flow-accumulation + lake-flooding simulation: real lake cells are
	// already reflected in `isLand` by import-heightmap.ts, and the
	// `rivers` object is built directly from real polylines rather than
	// simulated. Fields that only make sense for a simulated discharge
	// (flow, flow_monthly, basinId, terminal*) stay zero-filled.
	t0 = performance.now()
	let rivers: GenesisRivers
	if (realRivers) {
		rivers = {
			lines: realRivers.lines,
			maxFlow: realRivers.maxFlow,
			minFlow: realRivers.minFlow,
			flow: new Float32Array(N),
			flow_monthly: new Float32Array(12 * N),
			visible: realRivers.visible,
			riverId: realRivers.riverId,
			riverLengthKm: realRivers.riverLengthKm,
			riverNames: realRivers.riverNames,
			terminal: new Uint8Array(N),
			terminalCoastal: new Uint8Array(N),
			terminalInterior: new Uint8Array(N),
			basinId: new Int32Array(N).fill(-1),
			waterLevel: new Float32Array(N),
			basinTerminal: new Uint8Array(0),
			basinInflow: new Float32Array(0),
			basinEvaporation: new Float32Array(0),
			lakeKind: new Uint8Array(N),
		}
		if (realLakeRegions) {
			for (let r = 0; r < N; r++) {
				if (realLakeRegions[r]) rivers.waterLevel[r] = elevation_km[r]
			}
		}
		TIMING.record({ stage: "Post: rivers (real)", startedAt: t0, timings })
	} else {
		rivers = RIVERS.computeRivers({
			mesh,
			elevation,
			rainfall,
			climate,
			hydrology,
			isLand: riverLand,
			params,
		})
		TIMING.record({ stage: "Post: rivers", startedAt: t0, timings })

		t0 = performance.now()
		LAKES.computeLakes({
			mesh,
			planetRadiusKm: params.planetRadiusKm,
			secondsPerYear: UNITS.secondsPerYear(params),
			elevation,
			rainfall,
			petMonthly: climate.pet_monthly,
			waterLevel: rivers.waterLevel,
			basinId: rivers.basinId,
			basinTerminal: rivers.basinTerminal,
			basinInflow: rivers.basinInflow,
			basinEvaporation: rivers.basinEvaporation,
			lakeKind: rivers.lakeKind,
			isLand,
			emergedLand,
			elevationKm: elevation_km,
		})
		TIMING.record({ stage: "Post: lakes", startedAt: t0, timings })
	}
	onProgress?.("Post: rivers", 62)

	// ── Landmarks + distances + temperature (post-lake) ────────────────
	// Lakes are now final — recompute landmarks so ocean vs lake cells are
	// correctly classified, then update coast/ocean distances.
	// Temperature remains the v2 solution from the original terrain.
	// Ice, pasta climate, and vegetation run below on the corrected climate.
	t0 = performance.now()
	const landmarks = LANDMARKS.computeLandmarks({ mesh, isLand })
	distCoast.set(
		STATS.computeCoastDistances({
			mesh,
			isLand,
			planetRadiusKm: params.planetRadiusKm,
		}).distCoast,
	)
	oceanDist.set(
		STATS.computeOceanDistanceBFS({
			mesh,
			isLand,
			planetRadiusKm: params.planetRadiusKm,
		}),
	)
	if (!isLocked)
		HYDROLOGY.fillPetMonthlyHargreaves({
			temperatureMonthly: climate.temperature_monthly,
			rangeMonthly: dtr_monthly,
			insolationMonthly: climate.insolation_monthly,
			petMonthly: climate.pet_monthly,
			dpm: CALENDAR.earthDaysPerMonth(params),
		})
	CLIMATE.applyDtrToClimateMinMax({ climate, dtr_monthly, N })
	hydrology = HYDROLOGY.computeHydrologyFields({
		climate,
		rainfall,
		isLand: riverLand,
	})
	TIMING.record({
		stage: "Post: landmarks + distances + temperature (post-lake)",
		startedAt: t0,
		timings,
	})
	onProgress?.("Post: landmarks", 62)

	// ── Observed Earth climate (must run before pasta/vegetation so Earth
	// imports classify vegetation from observed rather than procedural
	// climate) ───────────────────────────────────────────────────────────
	t0 = performance.now()
	let observedDtr: GenesisWorld["observedDtr"] | undefined
	if (
		realClimateMonthly &&
		realClimateWidth &&
		realClimateHeight &&
		realClimateMonths &&
		realClimateScale !== undefined &&
		realClimateNoData !== undefined
	) {
		OBSERVED_EARTH.attachObservedEarthClimate({
			mesh,
			climate,
			realClimateMonthly,
			realClimateWidth,
			realClimateHeight,
			realClimateMonths,
			realClimateScale,
			realClimateNoData,
		})
	}
	if (
		realPrecipMonthly &&
		realPrecipWidth &&
		realPrecipHeight &&
		realPrecipMonths &&
		realPrecipScale !== undefined &&
		realPrecipNoData !== undefined
	) {
		OBSERVED_EARTH.attachObservedEarthRainfall({
			mesh,
			rainfall,
			realPrecipMonthly,
			realPrecipWidth,
			realPrecipHeight,
			realPrecipMonths,
			realPrecipScale,
			realPrecipNoData,
		})
	}
	let observedCloudCover: GenesisWorld["observedCloudCover"] | undefined
	if (
		realCloudCoverMonthly &&
		realCloudCoverWidth &&
		realCloudCoverHeight &&
		realCloudCoverMonths &&
		realCloudCoverScale !== undefined &&
		realCloudCoverNoData !== undefined
	) {
		const cloudCoverHolder: {
			observedCloudCover?: GenesisWorld["observedCloudCover"]
		} = {}
		OBSERVED_EARTH.attachObservedEarthCloudCover({
			mesh,
			world: cloudCoverHolder,
			realCloudCoverMonthly,
			realCloudCoverWidth,
			realCloudCoverHeight,
			realCloudCoverMonths,
			realCloudCoverScale,
			realCloudCoverNoData,
		})
		observedCloudCover = cloudCoverHolder.observedCloudCover
	}
	if (
		realDtrMonthly &&
		realDtrWidth &&
		realDtrHeight &&
		realDtrMonths &&
		realDtrScale !== undefined &&
		realDtrNoData !== undefined
	) {
		const dtrHolder = { dtr_monthly, observedDtr }
		OBSERVED_EARTH.attachObservedEarthDtr({
			mesh,
			world: dtrHolder,
			realDtrMonthly,
			realDtrWidth,
			realDtrHeight,
			realDtrMonths,
			realDtrScale,
			realDtrNoData,
		})
		observedDtr = dtrHolder.observedDtr
	}
	let observedCurrent: GenesisWorld["observedCurrent"] | undefined
	if (
		realCurrentUMonthly &&
		realCurrentVMonthly &&
		realCurrentWidth &&
		realCurrentHeight &&
		realCurrentMonths &&
		realCurrentScale !== undefined &&
		realCurrentNoData !== undefined &&
		realSstAnomalyMonthly &&
		realSstAnomalyWidth &&
		realSstAnomalyHeight &&
		realSstAnomalyMonths &&
		realSstAnomalyScale !== undefined &&
		realSstAnomalyNoData !== undefined
	) {
		const currentHolder: { observedCurrent?: GenesisWorld["observedCurrent"] } =
			{}
		OBSERVED_EARTH.attachObservedEarthCurrent({
			mesh,
			world: currentHolder,
			realCurrentUMonthly,
			realCurrentVMonthly,
			realCurrentWidth,
			realCurrentHeight,
			realCurrentMonths,
			realCurrentScale,
			realCurrentNoData,
			realSstAnomalyMonthly,
			realSstAnomalyWidth,
			realSstAnomalyHeight,
			realSstAnomalyMonths,
			realSstAnomalyScale,
			realSstAnomalyNoData,
		})
		observedCurrent = currentHolder.observedCurrent
	}
	TIMING.record({
		stage: "Post: observed Earth climate",
		startedAt: t0,
		timings,
	})
	onProgress?.("Post: observed Earth climate", 57)

	// ── Ice (needed for pasta climate) ─────────────────────────────────
	t0 = performance.now()
	const { iceThickness, iceMinMonthly, iceMaxMonthly } =
		ICE.computeIceAccumulation({
			mesh,
			climate,
			rainfall,
			isLand,
			distCoast,
			cycles: 15,
			planetRadiusKm: params.planetRadiusKm,
		})
	TIMING.record({ stage: "Post: ice", startedAt: t0, timings })
	onProgress?.("Post: ice", 58)

	// ── Pasta climate (needed before vegetation) ───────────────────────
	t0 = performance.now()
	const pastaResult = PASTA.assignPastaClimate({
		mesh,
		isLand,
		climate,
		rainfall,
		hydrology,
		params,
		iceThickness,
	})
	const pastaClimate: Uint8Array = pastaResult.zones
	const pastaDebug: PastaDebug = pastaResult.debug

	// Earth imports classify vegetation from observed climate, not the
	// procedural EBM output, when real temperature/rainfall are attached.
	const earthPastaResult =
		climate.real_temperature_monthly && rainfall.real_monthly
			? PASTA.assignEarthPastaClimate({
					mesh,
					isLand,
					climate,
					rainfall,
					params,
					realDtrMonthly: observedDtr?.real_monthly,
					iceThickness,
				})
			: undefined
	const realPastaClimate: Uint8Array | undefined = earthPastaResult?.zones
	const realPastaDebug: PastaDebug | undefined = earthPastaResult?.debug
	TIMING.record({ stage: "Post: pasta climate", startedAt: t0, timings })
	onProgress?.("Post: pasta climate", 59)

	// ── Vegetation ─────────────────────────────────────────────────────
	t0 = performance.now()
	const vegetation = VEGETATION.assignVegetation({
		mesh,
		isLand,
		climate,
		rainfall,
		rng: RNG.makeRng(params.seed),
		pastaZones: pastaClimate,
		ar: pastaDebug.ar,
		gdd: pastaDebug.gdd,
		gar: pastaDebug.gar,
	})
	const realVegetation = earthPastaResult
		? VEGETATION.assignVegetation({
				mesh,
				isLand,
				climate,
				rainfall,
				rng: RNG.makeRng(params.seed),
				pastaZones: earthPastaResult.zones,
				ar: earthPastaResult.debug.ar,
				gdd: earthPastaResult.debug.gdd,
				gar: earthPastaResult.debug.gar,
			})
		: undefined
	TIMING.record({ stage: "Post: vegetation", startedAt: t0, timings })
	onProgress?.("Post: vegetation", 60)

	// ── Tidal range ────────────────────────────────────────────────────
	// Computed before topography so the tidal bonus can nudge coastal marsh
	// formation in classifyTopography.
	t0 = performance.now()
	const coastalMask = COASTAL_MASK.computeCoastalMask({ mesh, isLand })
	const tidalSchedule = TIDAL_SCHEDULE.computeTidalSchedule({
		moons: params.moons,
		params,
	})
	const tidalRange = TIDAL_MAP.computeSpringTideMap({
		mesh,
		isLand,
		isCoastal: coastalMask,
		schedule: tidalSchedule,
		params,
		landmarks,
	})
	TIMING.record({ stage: "Post: tidal range", startedAt: t0, timings })

	// ── Topography ─────────────────────────────────────────────────────
	t0 = performance.now()
	const { topography, coastal, oceanCoastal, lakeCoastal } =
		CLASSIFICATION.classifyTopography({
			mesh,
			elevationKm: elevation_km,
			isLand,
			landmarks,
			planetRadiusKm: params.planetRadiusKm,
			slopeScore,
		})
	TIMING.record({ stage: "Post: topography", startedAt: t0, timings })
	onProgress?.("Post: topography", 65)

	// Demote sea-adjacent regions from ocean to lake coastal tier.
	// A region only touching seas (not true oceans) gets the lake hab bonus (1.5×)
	// instead of the ocean bonus (2.0×).
	for (let r = 0; r < mesh.numRegions; r++) {
		if (!oceanCoastal[r]) continue
		let touchesOcean = false
		for (let j = mesh.adjOffset[r], end = mesh.adjOffset[r + 1]; j < end; j++) {
			const nb = mesh.adjList[j]
			if (isLand[nb]) continue
			if (
				landmarks.type[landmarks.regionLandmark[nb]] ===
				LANDMARKS.landmarkTypeOcean
			) {
				touchesOcean = true
				break
			}
		}
		if (!touchesOcean) {
			oceanCoastal[r] = 0
			lakeCoastal[r] = 1
		}
	}

	// ── Climate zones ──────────────────────────────────────────────────
	t0 = performance.now()
	const climateZones = VEGETATION.assignClimateZones({
		mesh,
		isLand,
		temperatureAvg: climate.temperature_avg,
		temperatureMin: climate.temperature_min,
		temperatureMax: climate.temperature_max,
	})
	const realClimateZones = VEGETATION.assignEarthClimateZones({
		mesh,
		isLand,
		climate,
	})
	TIMING.record({ stage: "Post: climate zones", startedAt: t0, timings })
	onProgress?.("Post: climate zones", 64)

	// ── Koppen climate ─────────────────────────────────────────────────
	t0 = performance.now()
	const koppenClimate = KOPPEN.assignKoppenClimate({
		mesh,
		isLand,
		temperatureMonthly: climate.temperature_monthly,
		rainfallMonthly: rainfall.monthly,
	})
	TIMING.record({ stage: "Post: koppen climate", startedAt: t0, timings })
	onProgress?.("Post: koppen climate", 69)

	// ── Rock and soil ──────────────────────────────────────────────────
	let surfaceFields: GenesisSurface | undefined
	let groundwaterLayers: GroundwaterLayers | undefined
	let groundwaterStats: GroundwaterStats | undefined
	let shoreExposure: ShoreExposure | undefined
	let shoreLayers: ShoreLayers | undefined
	let shoreStats: ShoreStats | undefined
	let seabedLayers: SeabedLayers | undefined
	let seabedStats: SeabedStats | undefined
	let karstLayers: GenesisKarst | undefined
	let caveSites: GenesisCaveSites | undefined
	let karstStats: KarstCavesStats | undefined
	let deposits: GenesisDeposits | undefined
	const openWater = LANDMARKS.openWaterMask({ isLand, landmarks })
	if (surface) {
		t0 = performance.now()
		const { presentTectonics } = surface
		if (!presentTectonics.record)
			throw new Error("rocks and soil need the geologic record")
		const classification = ROCKS.classify({
			mesh,
			planetRadiusKm: params.planetRadiusKm,
			seed: params.seed,
			crust: presentTectonics.crust,
			oldLip: presentTectonics.record.oldLip,
			simMesh: presentTectonics.simMesh,
			sample: presentTectonics.sample,
			isLand,
			elevation,
			elevationKm: elevation_km,
			maxElevKm: (params.maxElevation ?? 6000) / 1000,
			maxDepthKm: UNITS.getMaxOceanDepthKm(params.planetRadiusKm),
			discharge: rivers.flow,
			erosion: surface.erosion,
			koppen: koppenClimate,
			pasta: pastaClimate,
			windU: wind.windU,
			windV: wind.windV,
			temperatureAvg: climate.temperature_avg,
		})
		const soil = SOILS.fertility({
			rock: classification.rock,
			youngKind: classification.youngKind,
			rising: classification.rising,
			vegetation,
			isLand,
			lakeKind: rivers.lakeKind,
			temperatureMonthly: climate.temperature_monthly,
			temperatureAvg: climate.temperature_avg,
			rainfallAnnual: rainfall.annual,
			petMonthly: climate.pet_monthly,
		})
		surfaceFields = {
			rock: classification.rock,
			youngKind: classification.youngKind,
			bedrock: classification.bedrock,
			glaciated: classification.glaciated,
			soilFertility: soil.fertility,
			soilModifier: soil.modifier,
		}
		TIMING.record({ stage: "Post: rocks and soil", startedAt: t0, timings })
		onProgress?.("Post: rocks and soil", 69)

		t0 = performance.now()
		shoreExposure = SHORE_EXPOSURE.compute({
			mesh,
			isLand,
			openWater,
			windMonthly: {
				u: climateV2.windUMonthly,
				v: climateV2.windVMonthly,
			},
			temperatureMonthly: climate.temperature_monthly,
			iceMinMonthly,
			iceMaxMonthly,
			planetRadiusKm: params.planetRadiusKm,
		})
		TIMING.record({ stage: "Post: shore exposure", startedAt: t0, timings })
		onProgress?.("Post: shore exposure", 69)

		t0 = performance.now()
		const groundwater = GROUNDWATER.compute({
			mesh,
			elevationKm: elevation_km,
			isLand,
			lakeKind: rivers.lakeKind,
			openWater,
			pastaClimate,
			climate,
			rainfall,
			hydrology,
			rivers,
			tidalRange,
			shelter: SHORE_EXPOSURE.shelter({
				exposureLeeM: shoreExposure.exposureLeeM,
			}),
			vegetation,
			surface: surfaceFields,
			planetRadiusKm: params.planetRadiusKm,
			secondsPerYear: UNITS.secondsPerYear(params),
			maxElevKm: (params.maxElevation ?? 6000) / 1000,
			maxDepthKm: UNITS.getMaxOceanDepthKm(params.planetRadiusKm),
		})
		groundwaterLayers = groundwater.layers
		groundwaterStats = groundwater.stats
		CLASSIFICATION.applyMarsh({
			topography,
			wetlandShare: groundwater.layers.wetlandShare,
		})
		TIMING.record({ stage: "Post: groundwater", startedAt: t0, timings })
		onProgress?.("Post: groundwater", 69)

		t0 = performance.now()
		deposits = DEPOSITS.compute({
			mesh,
			seed: params.seed,
			planetRadiusKm: params.planetRadiusKm,
			crust: presentTectonics.crust,
			simMesh: presentTectonics.simMesh,
			sample: presentTectonics.sample,
			isLand,
			elevationKm: elevation_km,
			rock: surfaceFields.rock,
			youngKind: surfaceFields.youngKind,
			glaciated: surfaceFields.glaciated,
			temperatureMonthly: climate.temperature_monthly,
			rainfallMonthly: rainfall.monthly,
			flow: rivers.flow,
			lakeKind: rivers.lakeKind,
			coastal: coastalMask,
			sand: groundwater.layers.sand,
		})
		TIMING.record({ stage: "Post: deposits", startedAt: t0, timings })
		onProgress?.("Post: deposits", 69)
	}

	// ── Hazards ────────────────────────────────────────────────────────
	t0 = performance.now()
	const hazards = HAZARDS.computeHazards({
		mesh,
		boundary,
		distFields,
		elevationKm: elevation_km,
		isLand,
		volcanoActivity,
		planetRadiusKm: params.planetRadiusKm,
	})
	TIMING.record({ stage: "Post: hazards", startedAt: t0, timings })
	onProgress?.("Post: hazards", 70)

	if (surface && surfaceFields && groundwaterLayers && shoreExposure) {
		t0 = performance.now()
		const shore = SHORE.classify({
			mesh,
			isLand,
			openWater,
			elevationKm: elevation_km,
			planetRadiusKm: params.planetRadiusKm,
			exposure: shoreExposure,
			rock: surfaceFields.rock,
			youngKind: surfaceFields.youngKind,
			glaciated: surfaceFields.glaciated,
			pastaClimate,
			groundwater: groundwaterLayers,
			flow: rivers.flow,
			tidalRange,
			volcano: hazards.volcano,
		})
		shoreLayers = shore.layers
		shoreStats = shore.stats
		TIMING.record({ stage: "Post: shoreline", startedAt: t0, timings })
		onProgress?.("Post: shoreline", 70)

		t0 = performance.now()
		const seabed = SEABED.compute({
			mesh,
			isLand,
			openWater,
			elevationKm: elevation_km,
			planetRadiusKm: params.planetRadiusKm,
			flow: rivers.flow,
			shore: shore.layers,
			climate,
			iceMinMonthly,
			iceMaxMonthly,
		})
		seabedLayers = seabed.layers
		seabedStats = seabed.stats
		TIMING.record({ stage: "Post: seabed", startedAt: t0, timings })
		onProgress?.("Post: seabed", 70)

		t0 = performance.now()
		const karstCaves = KARST_CAVES.compute({
			mesh,
			seed: params.seed,
			isLand,
			openWater,
			surface: surfaceFields,
			groundwater: groundwaterLayers,
			shore: shore.layers,
			volcano: hazards.volcano,
			topography,
			slopeScore,
			iceMinMonthly,
			pastaClimate,
			climate,
			rainfall,
		})
		karstLayers = karstCaves.karst
		caveSites = karstCaves.sites
		karstStats = karstCaves.stats
		TIMING.record({ stage: "Post: karst and caves", startedAt: t0, timings })
		onProgress?.("Post: karst and caves", 70)
	}

	t0 = performance.now()
	const cycloneRisk = CYCLONES.computeCycloneRisk({
		mesh,
		climate,
		isLand,
		topography,
		circulation,
		rainfallAnnual: rainfall.annual,
		params,
	})
	TIMING.record({ stage: "Post: cyclones", startedAt: t0, timings })

	t0 = performance.now()
	const tornadoRisk = TORNADOES.computeTornadoRisk({
		mesh,
		temperatureAvg: climate.temperature_avg,
		temperatureMax: climate.temperature_max,
		temperatureMin: climate.temperature_min,
		isLand,
		topography,
		vegetation,
		oceanDist,
		circulation,
	})
	TIMING.record({ stage: "Post: tornadoes", startedAt: t0, timings })

	// ── Provinces ──────────────────────────────────────────────────────
	t0 = performance.now()
	const habitability = HABITABILITY.classify({
		climate,
		rainfall,
		dtrMonthly: dtr_monthly,
		oceanDist,
		isLand,
		pressureBar: CLIMATEV2_ORBIT.surfacePressureBar(params),
		numRegions: N,
	})
	const provinceOptions = {
		habitability,
		oceanCoastal,
		lakeCoastal,
		riverVisible: rivers.visible,
		planetRadiusKm: params.planetRadiusKm,
	}
	const provinces: GenesisProvinces = eu4ProvinceIds
		? PROVINCES.computeProvincesFromRaster({
				mesh,
				isLand,
				regionIds: eu4ProvinceIds,
				seed: params.seed,
				options: provinceOptions,
				fallbackSeeds: eu4ProvinceFallbackSeeds,
			})
		: realProvinceSeeds && realProvinceSeeds.regions.length > 0
			? PROVINCES.computeWeightedProvinces({
					mesh,
					isLand,
					_topography: topography,
					seedRegions: realProvinceSeeds.regions,
					seedNames: realProvinceSeeds.names,
					seed: params.seed,
					options: provinceOptions,
					seedWeights: realProvinceSeeds.weights,
				})
			: PROVINCES.computeProvinces({
					mesh,
					isLand,
					topography,
					seed: params.seed,
					options: provinceOptions,
				})
	TIMING.record({ stage: "Post: provinces", startedAt: t0, timings })
	onProgress?.("Post: provinces", 72)

	const { waterAccess, riverAccess, lakeAccess } = provinces

	t0 = performance.now()
	const locations: GenesisLocations = LOCATIONS.computeLocations({
		provinces,
		mesh,
		seed: params.seed,
		options: { planetRadiusKm: params.planetRadiusKm },
	})
	TIMING.record({ stage: "Post: locations", startedAt: t0, timings })
	onProgress?.("Post: locations", 73)

	// ── Migration diffusion ─────────────────────────────────────────────
	// Migration runs before full population so that provinces unreachable
	// from any cradle can be marked desolate, which in turn zeroes their
	// population and habitability in the population pass below.
	t0 = performance.now()
	const rawHabitability = POPULATION.computeProvinceHabitability({
		provinces,
		_landmarks: landmarks,
		climateZones,
		vegetation,
		topography,
		oceanCoastal,
		lakeCoastal,
		riverVisible: rivers.visible,
		seed: params.seed,
	})
	const planetRadiusKm = params.planetRadiusKm ?? UNITS.defaultPlanetRadiusKm
	const migrationParams = {
		provinces,
		habitability: rawHabitability,
		mesh,
		isLand,
		elevationKm: elevation_km,
		temperatureC: climate.temperature_avg,
		rainfallMm: rainfall.annual,
		originHint: input.originHint ?? null,
		planetRadiusKm,
		seed: params.seed,
		horizonYear: MIGRATION_HORIZON_YEAR,
	}
	const farmingParams = {
		provinces,
		mesh,
		planetRadiusKm,
		temperatureMonthly: climate.temperature_monthly,
		rainfallMonthly: rainfall.monthly,
		petMonthly: climate.pet_monthly,
		elevationKm: elevation_km,
		slopeScore,
		soilFertility: surfaceFields?.soilFertility ?? null,
		gdd: pastaDebug.gdd,
		topography,
		vegetation,
		riverVisible: rivers.visible,
		horizonYear: MIGRATION_HORIZON_YEAR,
	}

	const ungated = MIGRATION.compute({
		...migrationParams,
		gateYears: DESOLATE_CROSSINGS.gates.map(() => -Infinity),
	})
	provinces.areaKm2 = ungated.result.areaKm2
	const firstFarming = FARMING.compute({ ...farmingParams, migration: ungated })
	const clock = {
		farming: firstFarming.startClock,
		areaKm2: ungated.result.areaKm2,
		graph: provinces,
		horizonYear: MIGRATION_HORIZON_YEAR,
	}
	const gateYears = DESOLATE_CROSSINGS.gates.map(({ techLevel }) =>
		TECH_START.farms(clock)
			? TECH_START.targetYear({ ...clock, target: techLevel })
			: Infinity,
	)
	const migrationOutput = MIGRATION.compute({ ...migrationParams, gateYears })
	const migration = migrationOutput.result
	provinces.areaKm2 = migration.areaKm2
	const farming = FARMING.compute({
		...farmingParams,
		migration: migrationOutput,
	})
	const siteScore = Float32Array.from(
		{ length: provinces.count },
		(_, province) =>
			PLACEMENT.nationPlacementScore({
				province,
				habitability: rawHabitability,
				waterAccess: provinces.waterAccess,
				provinceContinent: undefined,
				target: 1,
			}),
	)
	const cradles = MIGRATION.cradles({
		provinces,
		arrivalYear: migration.arrivalYear,
		siteScore,
		r_xyz: mesh.r_xyz,
		planetRadiusKm,
	})
	const migrationWave = migration.migrationWave
	TIMING.record({ stage: "Post: migration", startedAt: t0, timings })
	onProgress?.("Post: migration", 74)

	// ── Population ─────────────────────────────────────────────────────
	t0 = performance.now()
	const techLevel = TECH_LEVEL.averageLevel({
		target: params.targetTechLevel,
	})
	const eraConfig = ERAS.getEraConfig(ERAS.eraOf({ techLevel }))
	const stateHeld = TECH_LEVEL.stateHeld({ techLevel })
	const startYear = TECH_START.startYear({
		farming: farming.startClock,
		areaKm2: migration.areaKm2,
		graph: provinces,
		horizonYear: MIGRATION_HORIZON_YEAR,
		techLevel,
	})

	let actualSettlementWave = 1
	const eraSettledMask: Uint8Array = new Uint8Array(provinces.count)
	let eraStatehoodMask: Uint8Array | undefined
	let agrarianShare: Float32Array | undefined
	const wayOfLife = cradles
		? FARMING_WAY_OF_LIFE.wayOfLife({
				farming,
				graph: provinces,
				year: startYear,
				techLevel,
			})
		: null
	if (cradles) {
		// Settled land has people (cultures, population); state-held land is the
		// part of it that gets nations. Both are read from the arrival field at
		// the planet's own start year.
		actualSettlementWave = Math.fround(
			MIGRATION.waveOf({
				year: startYear,
				horizonYear: MIGRATION_HORIZON_YEAR,
			}),
		)
		// Cultures and religions cover every habitable province, so land settled
		// after the start (or never) already has them and a name.
		const settledAtStart = new Uint8Array(provinces.count)
		let settledCount = 0
		for (let p = 0; p < provinces.count; p++) {
			if (provinces.desolate[p]) continue
			eraSettledMask[p] = 1
			settledAtStart[p] = migration.arrivalYear[p] <= startYear ? 1 : 0
			settledCount += settledAtStart[p]
		}
		// The share of each settled province's people who farm or herd at the
		// start: capitals need a majority and placement prefers more.
		agrarianShare = Float32Array.from(settledAtStart, (settled, province) =>
			settled && wayOfLife
				? wayOfLife.farm[province] + wayOfLife.herd[province]
				: 0,
		)
		const farmingGate = (
			globalThis as { process?: { env: Record<string, string | undefined> } }
		).process?.env.STATE_GATE?.includes("G")
		const stateLand = Uint8Array.from(settledAtStart, (settled, p) =>
			settled &&
			(!farmingGate ||
				startYear -
					Math.min(farming.adoptionYear[p], farming.herdAdoptionYear[p]) >=
					4000)
				? 1
				: 0,
		)
		const stateLandCount = stateLand.reduce((sum, value) => sum + value, 0)
		if (eraConfig.hasNations && provinces.count > 0)
			eraStatehoodMask = MIGRATION.heldCore({
				provinces,
				suitability: Float64Array.from(
					migration.suitability,
					(value, p) => value * agrarianPreference(agrarianShare?.[p] ?? 0),
				),
				settled: stateLand,
				siteScore: Float32Array.from(
					siteScore,
					(value, p) => value * agrarianPreference(agrarianShare?.[p] ?? 0),
				),
				heldWeight: Float32Array.from(migration.contactYear, (year, p) =>
					stateLand[p]
						? TARGET_PROFILE.contactShare({ years: startYear - year }) *
							agrarianPreference(agrarianShare?.[p] ?? 0)
						: 0,
				),
				activeCradles: MIGRATION.activeCradles({ cradles, year: startYear }),
				fallbackSource: migration.origin,
				count: Math.min(stateLandCount, Math.round(stateHeld * settledCount)),
				r_xyz: mesh.r_xyz,
				planetRadiusKm,
			})
	}

	const demography = POPULATION.computePopulation({
		provinces,
		landmarks,
		climateZones,
		vegetation,
		topography,
		oceanCoastal,
		lakeCoastal,
		riverVisible: rivers.visible,
		seed: params.seed,
		mesh,
		planetRadiusKm: params.planetRadiusKm,
		techLevel,
		migrationWave,
		settlementWave: actualSettlementWave,
		migrationFalloff: eraConfig.migrationFalloff,
		densityWeights: wayOfLife
			? Float32Array.from(
					wayOfLife.density,
					(density, province) => density * migration.areaKm2[province],
				)
			: undefined,
	})
	const calendar = cradles
		? PLANET_CALENDAR.rebase({
				migration,
				farming,
				cradles,
				graph: provinces,
				startYear,
				horizonYear: MIGRATION_HORIZON_YEAR,
			})
		: null
	const population: ProvincePopulation = {
		...demography,
		migrationWave,
		startYear: calendar?.startYear ?? startYear,
		...(calendar && {
			arrivalYear: calendar.arrivalYear,
			contactYear: calendar.contactYear,
			predecessor: migration.predecessor,
			settlementOrder: migration.order,
			cradles: calendar.cradles,
			migrationDiagnostics: migration.diagnostics,
		}),
	}
	TIMING.record({ stage: "Post: population", startedAt: t0, timings })
	onProgress?.("Post: population", 74)

	// ── Trade goods ─────────────────────────────────────────────────────
	t0 = performance.now()
	const tradeGoods = locations
		? TRADE_GOODS.computeTradeGoods({
				seed: params.seed,
				locations,
				provinces,
				climateZones,
				vegetation,
				topography,
				coastal,
				numRegions: N,
				pastaClimate,
				r_xyz: mesh.r_xyz,
				regionLandmark: landmarks.regionLandmark,
				leaderTechLevel: TECH_LEVEL.leaderLevel({ techLevel }),
				wayOfLife: wayOfLife
					? {
							farm: wayOfLife.farm,
							herd: wayOfLife.herd,
							density: wayOfLife.density,
							herdAdoptionYear: farming.herdAdoptionYear,
							startYear,
						}
					: null,
			})
		: undefined
	TIMING.record({ stage: "Post: trade goods", startedAt: t0, timings })
	onProgress?.("Post: trade goods", 75)

	return {
		climate,
		wind,
		windMonthly: { u: climateV2.windUMonthly, v: climateV2.windVMonthly },
		observedCloudCover,
		rainfall,
		hydrology,
		vegetation,
		realVegetation,
		rivers,
		iceThickness,
		iceMinMonthly,
		iceMaxMonthly,
		topography,
		coastal,
		slopeScore,
		surface: surfaceFields,
		groundwater: groundwaterLayers,
		groundwaterStats,
		shore: shoreLayers,
		shoreStats,
		seabed: seabedLayers,
		seabedStats,
		karst: karstLayers,
		caveSites,
		karstStats,
		deposits,
		climateZones,
		realClimateZones,
		koppenClimate,
		pastaClimate,
		pastaDebug,
		realPastaDebug,
		realPastaClimate,
		dtr_annual,
		dtr_monthly,
		observedDtr,
		observedWind,
		observedCurrent,
		waterAccess,
		riverAccess,
		lakeAccess,
		provinces,
		locations,
		population,
		farming: calendar?.farming ?? farming,
		tradeGoods,
		hazards,
		cycloneRisk,
		circulationBelts: circulation?.belts ?? null,
		cloudCoverMonthly: climateV2.cloudCoverMonthly,
		tornadoRisk,
		tidalRange,
		tidalSchedule,
		landmarks,
		oceanCurrents,
		timings,
		eraSettledMask,
		agrarianShare,
		eraStatehoodMask,
	}
}

export const POST_ELEVATION = {
	runPostElevationPipeline,
}
