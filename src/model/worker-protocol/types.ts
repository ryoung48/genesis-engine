import type { MoonBody } from "@/model/celestial/moons/types"
import type { TideLock } from "@/model/celestial/orbit-body/types"
import type { TidalSchedule } from "@/model/climate/ocean/tides/tidal-schedule/types"
import type {
	GenesisOceanCurrents,
	GenesisRainfall,
} from "@/model/climate/types"
import type {
	GenesisWindMonthly,
	WindVectors,
} from "@/model/climate/weather/wind/types"
import type { CirculationBelts } from "@/model/climatev2/vendor/circulation.js"
import type { GenesisCaveSites } from "@/model/geography/terrain/caves/types"
import type { GenesisDeposits } from "@/model/geography/terrain/deposits/types"
import type { GenesisSeismicity } from "@/model/geography/terrain/earthquakes/types"
import type { Eruption } from "@/model/geography/terrain/eruptions/types"
import type {
	GroundwaterLayers,
	GroundwaterStats,
} from "@/model/geography/terrain/groundwater/types"
import type {
	GenesisKarst,
	KarstCavesStats,
} from "@/model/geography/terrain/karst-caves/types"
import type {
	GenesisLandformSites,
	LandformStats,
} from "@/model/geography/terrain/landforms/types"
import type { GenesisLocations } from "@/model/geography/terrain/locations/types"
import type { RiverVertex } from "@/model/geography/terrain/rivers/types"
import type {
	SeabedLayers,
	SeabedStats,
} from "@/model/geography/terrain/seabed/types"
import type {
	ShoreLayers,
	ShoreStats,
} from "@/model/geography/terrain/shore/types"
import type { CultureTraditions } from "@/model/history/sim/culture/traditions/types"
import type { JournalTransaction } from "@/model/history/sim/engine/journal/types"
import type {
	PlayAction,
	PlayAlert,
	PlayView,
} from "@/model/history/sim/engine/play/types"
import type { HistoryState } from "@/model/history/sim/engine/state/types"
import type { HolySites } from "@/model/history/sim/religion/holy-sites/types"
import type { ReligionTenets } from "@/model/history/sim/religion/tenets/types"
import type { GenesisParams, TerrainSnapshot } from "@/model/pipelines/types"
import type { StageTiming } from "@/model/shared/timing/types"
import type { FarmingResult } from "@/model/society/farming/types"
import type { SerializedRoutes } from "@/model/society/infrastructure/transport/types"
import type {
	CradleChoice,
	MigrationDiagnostics,
} from "@/model/society/migration/types"
import type {
	GenesisNationHierarchy,
	GenesisPartition,
	GenesisProvinces,
} from "@/model/society/types"

interface SerializedSphereMesh {
	numRegions: number
	numTriangles: number
	numSides: number
	r_xyz: Float32Array
	t_xyz: Float32Array
	triangles: Int32Array
	halfedges: Int32Array
	adjOffset: Int32Array
	adjList: Int32Array
	neighborDist: Float32Array
	regionArea: Float32Array
	s_begin_r: Int32Array
	s_end_r: Int32Array
	s_inner_t: Int32Array
	s_outer_t: Int32Array
}

interface SerializedGenesisClimate {
	sea_ice_months: Uint8Array
	temperature_avg: Float32Array
	temperature_min: Float32Array
	temperature_max: Float32Array
	temperature_monthly: Float32Array
	real_temperature_avg?: Float32Array
	real_temperature_monthly?: Float32Array
	temperature_diff_avg?: Float32Array
	temperature_diff_monthly?: Float32Array
	temperature_monthly_range: Float32Array
	insolation_monthly: Float32Array
	declination_monthly: Float32Array
	pet_monthly: Float32Array
	daylight_hours_monthly: Float32Array
	/** [JUSTIFICATION] Cached cloud cover is absent from worlds generated before this cache was introduced. */
	cloud_cover_monthly?: Float32Array
	/** [JUSTIFICATION] Observed-input cloud cover is only available for imported Earth worlds. */
	real_cloud_cover_monthly?: Float32Array
}

type SerializedPartition = GenesisPartition

type SerializedProvinces = GenesisProvinces

type SerializedLocations = GenesisLocations

type SerializedNationHierarchy = GenesisNationHierarchy

export interface SerializedGenesisWorld {
	routes: SerializedRoutes | null
	// [JUSTIFICATION] Generated worlds and history frames carry markets; Earth imports and heightmap imports have none.
	markets?: Int32Array
	network: SerializedNetwork | null
	farming: FarmingResult | null
	mesh: SerializedSphereMesh
	plateAssignment: Int32Array
	elevation: Float32Array
	terrainFeatures?: {
		featureMask: Uint32Array
		dominantFeature: Uint8Array
	}
	elevation_km: Float32Array
	params: GenesisParams
	isEarthImport?: boolean
	timings?: StageTiming[]
	continentCount: number
	climate: SerializedGenesisClimate
	wind: WindVectors
	windMonthly: GenesisWindMonthly
	oceanDist: Float32Array
	distCoast?: Float32Array
	rainfall: GenesisRainfall
	cycloneRisk?: Float32Array
	circulationBelts: CirculationBelts[] | null
	cloudCoverMonthly: Float32Array
	tornadoRisk?: Float32Array
	tidalRange?: Float32Array
	tidalSchedule?: TidalSchedule
	hazards: {
		earthquake: Float32Array
		volcano: Float32Array
		danger: Float32Array
	}
	volcanism: {
		volcanoes: Int32Array
		hotspot: Float32Array
		eruptions: Eruption[]
		hotspotExposure?: {
			threshold: number
			activeCells: number
			aboveWaterBeforeFlood: number
			aboveWaterAfterFlood: number
		}
	}
	seismicity: GenesisSeismicity
	climateZones: Uint8Array
	/** [JUSTIFICATION] Present only for Earth imports, where zones are classified from observed temperatures. */
	realClimateZones?: Uint8Array
	pastaClimate: Uint8Array
	pastaDebug?: {
		ar: Float32Array
		gdd: Float32Array
		gar: Float32Array
		grs: Float32Array
		gint: Float32Array
		gdd_monthly: Float32Array
		gint_monthly: Float32Array
		minT: Float32Array
		maxT: Float32Array
	}
	hydrology: {
		aet_monthly: Float32Array
	}
	iceThickness: Float32Array
	iceMinMonthly: Float32Array
	iceMaxMonthly: Float32Array
	koppenClimate: Uint8Array
	realKoppenClimate?: Uint8Array
	realPastaClimate?: Uint8Array
	realPastaDebug?: {
		ar: Float32Array
		gdd: Float32Array
		gar: Float32Array
		grs: Float32Array
		gint: Float32Array
		gdd_monthly: Float32Array
		gint_monthly: Float32Array
		minT: Float32Array
		maxT: Float32Array
	}
	vegetation: Uint8Array
	/** [JUSTIFICATION] Present only for Earth imports, where it is classified from observed climate data. */
	realVegetation?: Uint8Array
	topography: Uint8Array
	eu5Topography?: Int16Array
	eu5Vegetation?: Int16Array
	eu5Climate?: Int16Array
	coastal: Uint8Array
	waterAccess?: Uint8Array
	riverAccess?: Uint8Array
	lakeAccess?: Uint8Array
	slopeScore: Float32Array
	/** [JUSTIFICATION] Rock, young-sediment tag, ice mask and soil fertility exist only for procedural worlds. */
	rock?: Uint8Array
	youngKind?: Uint8Array
	glaciated?: Uint8Array
	soilFertility?: Float32Array
	soilModifier?: Uint8Array
	/** [JUSTIFICATION] Groundwater needs the rock layer, so only procedural worlds have it. */
	groundwater?: GroundwaterLayers
	/** [JUSTIFICATION] Present exactly when groundwater is. */
	groundwaterStats?: GroundwaterStats
	/** [JUSTIFICATION] Shoreline classification needs the rock and groundwater layers, so only procedural worlds have it. */
	shore?: ShoreLayers
	/** [JUSTIFICATION] Present exactly when shore is. */
	shoreStats?: ShoreStats
	/** [JUSTIFICATION] Seabed layers need the shore layer and plate boundaries, so only procedural worlds have them. */
	seabed?: SeabedLayers
	/** [JUSTIFICATION] Present exactly when seabed is. */
	seabedStats?: SeabedStats
	/** [JUSTIFICATION] Karst needs the rock, groundwater and shore layers, so only procedural worlds have it. */
	karst?: GenesisKarst
	/** [JUSTIFICATION] Present exactly when karst is. */
	caveSites?: GenesisCaveSites
	/** [JUSTIFICATION] Present exactly when karst is. */
	karstStats?: KarstCavesStats
	/** [JUSTIFICATION] Landforms read the shore, seabed and karst layers, so only procedural worlds have them. */
	landformSites?: GenesisLandformSites
	/** [JUSTIFICATION] Present exactly when landformSites is. */
	landformStats?: LandformStats
	/** [JUSTIFICATION] Deposits read the rock layer, which only procedural worlds have. */
	deposits?: GenesisDeposits
	isLand: Uint8Array
	riverLand: Uint8Array
	dtr_annual: Float32Array
	dtr_monthly: Float32Array
	/** [JUSTIFICATION] Present only for Earth imports with an observed cloud-cover raster. */
	observedCloudCover?: {
		real_monthly: Float32Array
		real_annual: Float32Array
	}
	/** [JUSTIFICATION] Derived only while importing Earth from observed temperature, rainfall, and DTR rasters. */
	observedHydrology?: {
		aet_monthly: Float32Array
		pet_monthly: Float32Array
	}
	observedDtr?: {
		real_monthly?: Float32Array
		real_annual?: Float32Array
		diff_monthly?: Float32Array
		diff_annual?: Float32Array
	}
	observedHumidity?: {
		real_monthly?: Float32Array
		real_annual?: Float32Array
	}
	observedWind?: {
		real_u_monthly?: Float32Array
		real_v_monthly?: Float32Array
		real_speed_monthly?: Float32Array
	}
	observedCurrent?: {
		real_u_monthly?: Float32Array
		real_v_monthly?: Float32Array
		real_speed_monthly?: Float32Array
		real_sst_anomaly_monthly?: Float32Array
	}
	rivers: {
		lines: RiverVertex[][]
		maxFlow: number
		minFlow: number
		flow: Float32Array
		flow_monthly: Float32Array
		riverId: Int32Array
		riverLengthKm: Float32Array
		riverNames?: (string | null)[]
		visible: Uint8Array
		drawn: Uint8Array
		// The region each region's water runs to, or -1
		drainTarget: Int32Array
		basinId: Int32Array
		waterLevel: Float32Array
		lakeKind: Uint8Array
		regime: Uint8Array
		floodFrom: Uint8Array
		floodTo: Uint8Array
		farFed: Uint8Array
		lakeSeason: Uint8Array
		lakeHigh: Uint8Array
		lakeLow: Uint8Array
		lakeSwingM: Float32Array
	}
	oceanCurrents: GenesisOceanCurrents
	provinces?: SerializedProvinces
	locations?: SerializedLocations
	nations?: SerializedNationHierarchy
	leaderDynasty?: Int32Array
	leaderNameSeed?: Int32Array
	leaderClaim?: Int32Array
	leaderBirthYear?: Float32Array
	cultures?: SerializedPartition
	heritages?: SerializedPartition
	// [JUSTIFICATION] Earth imports and worlds without migration contact dates have no language areas.
	languages?: SerializedPartition
	religions?: SerializedPartition
	/** [JUSTIFICATION] Religion families are absent from worlds without procedural society generation. */
	religionFamilies?: Int32Array
	religionTypes?: Uint8Array
	// [JUSTIFICATION] Earth imports and worlds without religions have no gender preference.
	religionGender?: Uint8Array
	// [JUSTIFICATION] Earth imports and worlds without procedural religions have no holy sites.
	holySites?: HolySites
	// [JUSTIFICATION] Earth imports and worlds without procedural religions have no tenets.
	religionTenets?: ReligionTenets
	// [JUSTIFICATION] Earth imports and worlds without procedural cultures and religions have no ethos or traditions.
	cultureTraditions?: CultureTraditions
	landmarks?: {
		regionLandmark: Int32Array
		type: Uint8Array
		size: Int32Array
		dominantCulture?: Int32Array
		nameSeeds?: Int32Array
		realNames?: (string | null)[]
		count: number
	}
	// [JUSTIFICATION] Tech level is supplied by procedural history frames, not generation or Earth imports.
	techLevel?: Float32Array
	development?: Float32Array
	urbanPopulation?: Float32Array
	population?: {
		habitability: Float32Array
		population: Float32Array
		techLevel: Float32Array
		habitabilityScore: number
		totalPopulation: number
		migrationWave?: Float32Array
		// [JUSTIFICATION] Earth imports and eras without migration carry no settlement field.
		arrivalYear?: Int32Array
		// [JUSTIFICATION] Present exactly when arrivalYear is.
		predecessor?: Int32Array
		// [JUSTIFICATION] Present exactly when arrivalYear is.
		settlementOrder?: Int32Array
		// [JUSTIFICATION] Present exactly when arrivalYear is.
		contactYear?: Int32Array
		// [JUSTIFICATION] Present exactly when arrivalYear is.
		cradles?: CradleChoice[]
		// [JUSTIFICATION] Present exactly when arrivalYear is.
		migrationDiagnostics?: MigrationDiagnostics
		settlementWave?: number
		// [JUSTIFICATION] Set by generation from the requested tech level; Earth imports start on their own calendar.
		startYear?: number
	}
	realPopulation?: {
		population: Float32Array
		difference: Float32Array
		totalPopulation: number
		sourceTimeDays: number
		sourceTimeLabel: string
	}
	realUrbanPopulation?: {
		population: Float32Array
		totalPopulation: number
		sourceTimeDays: number
		sourceTimeLabel: string
	}
	/** Per compact province index: the largest real GHSL settlement in that
	 * province at the current date, if any (see
	 * scripts/build-ghsl-settlements.py, GenesisView.tsx's
	 * buildBestSettlementByProvince). null/0 where there isn't one. */
	realSettlement?: {
		names: (string | null)[]
		population: Float32Array
		/** Real lon/lat per compact province index, parallel to `names` --
		 * lets settlement-label placement use the settlement's exact real
		 * coordinate instead of the procedural settlementRegions seed cell
		 * (see buildGlobeSettlementLabels/buildMapSettlementLabels). Only
		 * meaningful where names[p] is non-null. */
		lons: Float32Array
		lats: Float32Array
		/** Compact province index used by the Earth settlement marker overlay,
		 * parallel to `names`; -1 where names[p] is null. This keeps labels
		 * and markers matched when a historical anchor differs from its GHSL
		 * population carrier. */
		sourceIndex: Int32Array
	}
	// [JUSTIFICATION] Worlds without provinces or nations have no trade goods.
	locationGoods?: Int8Array
	// [JUSTIFICATION] Province × good, the part of its people who make it; only
	// worlds with nations earn income from goods.
	goodShares?: Float32Array
	settlementRegions?: Int32Array
	settlementWaterLandmarks?: Int32Array
	settlementPortRegions?: Int32Array
	// [JUSTIFICATION] Geometry is supplied separately by the browser geometry worker.
	precomputedTerrainGeometry?: {
		contourSides: Int32Array
		positions: Float32Array
		normals: Float32Array
		colors: Float32Array
		faceToRegion: Int32Array
	}
	// [JUSTIFICATION] Geometry is supplied separately by the browser geometry worker.
	precomputedMapGeometry?: {
		contourSides: Int32Array
		positions: Float32Array
		colors: Float32Array
		lonLat: Float32Array
		faceToRegion: Int32Array
	}
}

export interface SerializedNetwork {
	fromRegion: Int32Array
	toRegion: Int32Array
	kind: Uint8Array
	usage: Int32Array
	weight: Float32Array
}

export type GenesisWorkerRequest =
	| {
			type: "generate"
			params: GenesisParams
	  }
	| {
			type: "import"
			params: {
				seed: number
				targetTechLevel: number
				numPoints: number
				jitter: number
				grayscale: Uint8Array
				imageWidth: number
				imageHeight: number
				coastlineMask?: Uint8Array
				maskWidth?: number
				maskHeight?: number
				coastDensityBoost?: number
				lakeMask?: Uint8Array
				lakeMaskWidth?: number
				lakeMaskHeight?: number
				riverLines?: { points: number[]; strokeweig: number }[]
				lakeNames?: { name: string; ring: [number, number][] }[]
				realProvinces?: {
					name: string
					lon: number
					lat: number
					weight: number
				}[]
				realClimateMonthly?: Int16Array
				realClimateWidth?: number
				realClimateHeight?: number
				realClimateMonths?: number
				realClimateScale?: number
				realClimateNoData?: number
				realPrecipMonthly?: Int16Array
				realPrecipWidth?: number
				realPrecipHeight?: number
				realPrecipMonths?: number
				realPrecipScale?: number
				realPrecipNoData?: number
				/** Observed-Earth monthly total cloud-cover raster (fraction * scale). */
				realCloudCoverMonthly?: Int16Array
				realCloudCoverWidth?: number
				realCloudCoverHeight?: number
				realCloudCoverMonths?: number
				realCloudCoverScale?: number
				realCloudCoverNoData?: number
				realDtrMonthly?: Int16Array
				realDtrWidth?: number
				realDtrHeight?: number
				realDtrMonths?: number
				realDtrScale?: number
				realDtrNoData?: number
				realVaporPressureMonthly?: Int16Array
				realVaporPressureWidth?: number
				realVaporPressureHeight?: number
				realVaporPressureMonths?: number
				realVaporPressureScale?: number
				realVaporPressureNoData?: number
				realWindUMonthly?: Int16Array
				realWindVMonthly?: Int16Array
				realWindWidth?: number
				realWindHeight?: number
				realWindMonths?: number
				realWindScale?: number
				realWindNoData?: number
				realCurrentUMonthly?: Int16Array
				realCurrentVMonthly?: Int16Array
				realCurrentWidth?: number
				realCurrentHeight?: number
				realCurrentMonths?: number
				realCurrentScale?: number
				realCurrentNoData?: number
				realSstAnomalyMonthly?: Int16Array
				realSstAnomalyWidth?: number
				realSstAnomalyHeight?: number
				realSstAnomalyMonths?: number
				realSstAnomalyScale?: number
				realSstAnomalyNoData?: number
				realElevationRaster?: Int16Array
				realElevationWidth?: number
				realElevationHeight?: number
				realElevationScale?: number
				realElevationNoData?: number
				eu5TopographyRaster?: Int16Array
				eu5TopographyWidth?: number
				eu5TopographyHeight?: number
				eu5TopographyNoData?: number
				eu5VegetationRaster?: Int16Array
				eu5VegetationWidth?: number
				eu5VegetationHeight?: number
				eu5VegetationNoData?: number
				eu5ClimateRaster?: Int16Array
				eu5ClimateWidth?: number
				eu5ClimateHeight?: number
				eu5ClimateNoData?: number
				eu4ProvincesRaster?: Int16Array
				eu4ProvincesWidth?: number
				eu4ProvincesHeight?: number
				eu4ProvincesNoData?: number
				eu4ProvinceFallbackSeeds?: { id: number; lon: number; lat: number }[]
				terrainWarp: number
				smoothing: number
				hydraulicErosion: number
				thermalErosion: number
				ridgeSharpening: number
				glacialErosion: number
				seaLevel: number
				volcanism?: number
				craters?: number
				maxElevation?: number
				planetRadiusKm?: number
				obliquity?: number
				eccentricity?: number
				spectralClass?: string
				starSubtype?: number
				orbitalDistanceAU?: number
				daysPerYear?: number
				hoursPerDay?: number
				tideLock?: TideLock | null
				moons: MoonBody[]
				substellarLon?: number
				perihelion?: number
				pressure?: number
				albedo?: number
				greenhouseFactor?: number
				seismologyTotalHeatingK?: number
			}
	  }
	| {
			type: "pathfind"
			startRegion: number
			endRegion: number
			allowLand: boolean
			allowSea: boolean
			network?: SerializedNetwork | null
	  }
	| {
			type: "simulate"
			tickMs?: number
			// [JUSTIFICATION] The timeline runs flat out; a reign waits between months.
			delayMs?: number
	  }
	| {
			type: "play"
			// Null only asks for a fresh view.
			action: PlayAction | null
			province: number
	  }
	| {
			type: "pause"
	  }

export type ProceduralHistoryInitial =
	| { pipeline: "simulation"; journal: JournalTransaction[] }
	| { pipeline: "earth" }

export type GenesisWorkerResponse =
	| {
			type: "play-view"
			timeMs: number
			view: PlayView
	  }
	| {
			type: "history-stopped"
			session: number
			timeMs: number
			complete: boolean
	  }
	| {
			type: "progress"
			stage: string
			label: string
			pct?: number
	  }
	| {
			type: "terrain-ready"
			terrain: TerrainSnapshot
	  }
	| {
			type: "done"
			world: SerializedGenesisWorld
			history: ProceduralHistoryInitial
	  }
	| {
			type: "error"
			message: string
			stack?: string
	  }
	| {
			type: "pathfind-result"
			pathRegions: Int32Array
			distanceKm: number
			landKm: number
			seaKm: number
			travelDays: number
			reachable: boolean
	  }
	| {
			type: "sim-progress"
			timeMs: number
			journal: JournalTransaction[]
	  }

export interface RunSimulationParams {
	tickMs: number
	delayMs: number
}

export interface PostPlayViewParams {
	state: HistoryState
	alerts: PlayAlert[]
	message: string
}
