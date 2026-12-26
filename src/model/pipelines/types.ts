import type { MoonBody } from "@/model/celestial/moons/types"
import type { TideLock } from "@/model/celestial/orbit-body/types"
import type { PastaDebug } from "@/model/climate/classification/pasta/types"
import type {
	GenesisObservedCurrent,
	GenesisObservedDtr,
	GenesisObservedHumidity,
	GenesisObservedWind,
} from "@/model/climate/observed-earth/types"
import type { TidalSchedule } from "@/model/climate/ocean/tides/tidal-schedule/types"
import type {
	GenesisClimate,
	GenesisHydrology,
	GenesisOceanCurrents,
	GenesisRainfall,
} from "@/model/climate/types"
import type {
	GenesisWindMonthly,
	WindVectors,
} from "@/model/climate/weather/wind/types"
import type { CirculationBelts } from "@/model/climatev2/vendor/circulation.js"
import type {
	BoundaryInfo,
	DistanceFields,
	GenesisTerrainFeatures,
	TectonicPlate,
} from "@/model/geography/tectonics/types"
import type { ArcCrustRun } from "@/model/geography/terrain/arc-crust/types"
import type { GenesisCaveSites } from "@/model/geography/terrain/caves/types"
import type { GenesisDeposits } from "@/model/geography/terrain/deposits/types"
import type { GenesisSeismicity } from "@/model/geography/terrain/earthquakes/types"
import type {
	GroundwaterLayers,
	GroundwaterStats,
} from "@/model/geography/terrain/groundwater/types"
import type { GenesisHazards } from "@/model/geography/terrain/hazards/types"
import type {
	GenesisKarst,
	KarstCavesStats,
} from "@/model/geography/terrain/karst-caves/types"
import type {
	GenesisLandformSites,
	LandformStats,
} from "@/model/geography/terrain/landforms/types"
import type { GenesisLandmarks } from "@/model/geography/terrain/landmarks/types"
import type { GenesisLocations } from "@/model/geography/terrain/locations/types"
import type { GenesisRivers } from "@/model/geography/terrain/rivers/types"
import type {
	SeabedLayers,
	SeabedStats,
} from "@/model/geography/terrain/seabed/types"
import type {
	ShoreLayers,
	ShoreStats,
} from "@/model/geography/terrain/shore/types"
import type { GenesisVolcanism } from "@/model/geography/terrain/volcano-edifices/types"
import type { ColonialDiagnostics } from "@/model/history/sim/culture/colonial/types"
import type { CultureTraditions } from "@/model/history/sim/culture/traditions/types"
import type { LanguageShiftDiagnostics } from "@/model/history/sim/language-shift/types"
import type { TheocracyPlacement } from "@/model/history/sim/nations/government/types"
import type { HolySites } from "@/model/history/sim/religion/holy-sites/types"
import type { ReligionPlacementDiagnostics } from "@/model/history/sim/religion/placement/types"
import type { ReligionTenets } from "@/model/history/sim/religion/tenets/types"
import type { SphereMesh } from "@/model/mesh/types"
import type { PresentTectonics } from "@/model/pipelines/present-tectonics/types"
import type { StageTiming } from "@/model/shared/timing/types"
import type { FarmingResult } from "@/model/society/farming/types"
import type { RouteComputation } from "@/model/society/infrastructure/trade/routing/types"
import type { ProvincePopulation } from "@/model/society/population/types"
import type {
	GenesisNationHierarchy,
	GenesisPartition,
	GenesisProvinces,
} from "@/model/society/types"

export type TerrainSnapshot = {
	mesh: Pick<
		SphereMesh,
		| "numRegions"
		| "numTriangles"
		| "numSides"
		| "s_begin_r"
		| "s_inner_t"
		| "s_outer_t"
		| "r_xyz"
		| "t_xyz"
	>
	elevation: Float32Array
	elevation_km: Float32Array
}

export type WorldAge =
	| "mature"
	| "young"
	| "dripPlume"
	| "stagnantLid"
	| "squishyLid"
	| "deformableLid"
	| "episodicLid"
	| "sluggishLid"
	| "distributed"
	| "earlyPlates"
	| "heatPipe"
	| "ridgeOnly"

export interface GenesisParams {
	seed: number
	worldAge: WorldAge
	numPoints: number
	numPlates: number
	landDistribution: number
	continentSizeVariety: number
	landCoverage: number
	jitter: number
	roughness: number
	terrainWarp: number
	smoothing: number
	hydraulicErosion: number
	thermalErosion: number
	ridgeSharpening: number
	glacialErosion: number
	seaLevel: number
	volcanism?: number
	craters?: number // 0 = none, 1 = heavily cratered
	maxElevation?: number // max elevation in meters, default 6000
	planetRadiusKm: number
	obliquity: number // axial tilt in degrees, default 23.5
	eccentricity: number // orbital eccentricity, default 0.0167
	spectralClass: string // stellar spectral class, default "G"
	starSubtype: number // spectral subtype 0–9, default 2.0 (G2 ≈ Sol)
	// [JUSTIFICATION] Captured host radii are absent on authored worlds, which use spectral fallback.
	starDiameterSol?: number
	orbitalDistanceAU: number // orbital semi-major axis in AU, default 1.0
	daysPerYear: number // orbital year length in local days, default 365
	hoursPerDay: number // rotation period expressed as local hours per day, default 24
	pastaGintThreshold: number // GInt needed for a zero-GDD period to interrupt accumulation, default 1250
	tideLock: TideLock | null // null = not locked
	moons: MoonBody[]
	substellarLon: number // longitude of the substellar point in degrees (0-360), default 0
	perihelion: number // argument of perihelion in degrees (0-360), default 90
	pressure?: number // atmospheric pressure in bars, default 1.0
	/** Real per-body Bond albedo override (0..1) -- pass this for a known real
	 * body (e.g. Sol's Earth, see sol-system.ts's SolPlanetSeed.albedo doc);
	 * leave unset for a procedurally generated world, which falls back to
	 * EMB_CONSTANTS.surface.ALBEDO.BASE. */
	albedo?: number
	/** Real per-body EBM greenhouseFactor override -- pass this alongside
	 * albedo for a known real body (see ebm/index.ts's EBMConfig.
	 * greenhouseFactor doc for what it means and how it's fit); leave unset
	 * for a procedurally generated world, which falls back to
	 * EMB_CONSTANTS.surface.GREENHOUSE_FACTOR. */
	greenhouseFactor?: number
	/** Geologic/tidal heating (system-seismology.ts's SeismologyProfile.
	 * totalHeating), applied on top of the EBM's own solved equilibrium --
	 * see ebm/index.ts's EBMConfig.seismologyTotalHeatingK doc. 0/unset for
	 * the overwhelming majority of bodies; only matters for a geologically or
	 * tidally active world/moon (e.g. an Io-analog). Never pass this for a
	 * jovian -- see that doc's explanation of why it breaks their
	 * temperature calibration. */
	seismologyTotalHeatingK?: number
	targetTechLevel: number
}

export interface GenesisWorld {
	routes: RouteComputation | null
	markets: Int32Array | null
	farming: FarmingResult | null
	mesh: SphereMesh
	plates: TectonicPlate[]
	plateAssignment: Int32Array
	boundary: BoundaryInfo
	distFields: DistanceFields
	elevation: Float32Array
	terrainFeatures?: GenesisTerrainFeatures
	/** [JUSTIFICATION] Present only for procedural worlds; an Earth import has no plates to cut arcs from. */
	arcRun?: ArcCrustRun
	/** [JUSTIFICATION] Present only for procedural worlds; an Earth import has no plates to record. */
	presentTectonics?: PresentTectonics
	/** Per-cell elevation in km (radius-scaled). Positive = land height, negative = ocean depth. */
	elevation_km: Float32Array
	params: GenesisParams
	/** True when this world came from the "Load Earth" heightmap-import pipeline, not procedural generation. */
	isEarthImport?: boolean
	timings?: StageTiming[]
	climate: GenesisClimate
	wind: WindVectors
	windMonthly: GenesisWindMonthly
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
	/** Distance from nearest ocean cell in km (land cells only, 0 for ocean) */
	oceanDist: Float32Array
	rainfall: GenesisRainfall
	hazards: GenesisHazards
	volcanism: GenesisVolcanism
	seismicity: GenesisSeismicity
	/** Per-cell climate zone code (0=ocean, 1=arctic, 2=subarctic, 3=boreal, 4=temperate, 5=subtropical, 6=tropical, 7=infernal, 8=chaotic) */
	climateZones: Uint8Array
	/** Per-cell climate zone code classified from observed-Earth temperature instead of the procedural model. Earth-import only. */
	realClimateZones?: Uint8Array
	/** Per-cell pasta climate code (0=fallback/ocean, 1+=PASTA_LABELS order) */
	pastaClimate: Uint8Array
	/** Per-cell pasta climate detail metrics used by hover charts */
	pastaDebug?: PastaDebug
	iceThickness: Float32Array
	/** Per-cell minimum ice across final-year months (mm w.e.) — for sea ice classification */
	iceMinMonthly: Float32Array
	/** Per-cell maximum ice across final-year months (mm w.e.) — for sea ice classification */
	iceMaxMonthly: Float32Array
	/** Per-cell Koppen climate code (index into KOPPEN_CLASSES) */
	koppenClimate: Uint8Array
	/** Per-cell Koppen climate code classified from observed-Earth temp/rain instead of the procedural model. Earth-import only. */
	realKoppenClimate?: Uint8Array
	/** Per-cell pasta climate code classified from observed-Earth temp/rain (PET/AET approximated via Thornthwaite/bucket model). Earth-import only. */
	realPastaClimate?: Uint8Array
	/** Per-cell pasta climate detail metrics for realPastaClimate — distinct from pastaDebug since observed and modeled temps/DTR differ. Earth-import only. */
	realPastaDebug?: PastaDebug
	oceanCurrents: GenesisOceanCurrents
	/** Per-cell cyclone risk score in [0, 1]. */
	cycloneRisk?: Float32Array
	circulationBelts: CirculationBelts[] | null
	cloudCoverMonthly: Float32Array
	/** Per-cell tornado risk score in [0, 1]. */
	tornadoRisk?: Float32Array
	/** Per-cell modeled tidal range in meters. */
	tidalRange?: Float32Array
	/** Tidal schedule with events. */
	tidalSchedule?: TidalSchedule
	/** Per-cell biome code (0=ocean, 1=desert, 2=sparse, 3=grasslands, 4=woods, 5=forest, 6=jungle) */
	vegetation: Uint8Array
	/** [JUSTIFICATION] Present only for Earth imports, where it is classified from observed climate data. */
	realVegetation?: Uint8Array
	/** Per-cell topography code, index into GENESIS_TOPOGRAPHY_LABELS */
	topography: Uint8Array
	/** Per-cell EU5 (Project Caesar) location topography code, -1 if unmapped. Index into EU5_TOPOGRAPHY_CATEGORIES in src/ui/planet/colors.ts. Earth-import only. */
	eu5Topography?: Int16Array
	/** Per-cell EU5 location vegetation code, -1 if unmapped. Index into EU5_VEGETATION_CATEGORIES. Earth-import only. */
	eu5Vegetation?: Int16Array
	/** Per-cell EU5 location climate code, -1 if unmapped. Index into EU5_CLIMATE_CATEGORIES. Earth-import only. */
	eu5Climate?: Int16Array
	/** Per-cell coastal flag (1 = borders ocean or lake, 0 = otherwise). */
	coastal: Uint8Array
	/** Per-province water access level (0=none, 1=river/lake, 2=ocean). */
	waterAccess?: Uint8Array
	/** Per-province flag: has at least one visible river cell. */
	riverAccess?: Uint8Array
	/** Per-province flag: adjacent to a lake. */
	lakeAccess?: Uint8Array
	/** Per-cell normalized local slope/ruggedness score (0..1, p95-normalized). */
	slopeScore: Float32Array
	/** [JUSTIFICATION] Surface rock kind per region (index into ROCKS.kinds); present only for procedural worlds. */
	rock?: Uint8Array
	/** [JUSTIFICATION] Young-sediment tag per region (index into ROCKS.youngKinds); present only for procedural worlds. */
	youngKind?: Uint8Array
	/** [JUSTIFICATION] Rock a region shows without its young-sediment tag; present only for procedural worlds, and kept in the model (the UI does not receive it). */
	bedrock?: Uint8Array
	/** [JUSTIFICATION] Land under the glacial model's ice; present only for procedural worlds. */
	glaciated?: Uint8Array
	/** [JUSTIFICATION] Soil fertility 0..1 per region; absent for Earth imports, where the farming soil factor is 1. */
	soilFertility?: Float32Array
	/** [JUSTIFICATION] Dominant soil climate modifier code per region (none, black, leached, podzol); absent for Earth imports. */
	soilModifier?: Uint8Array
	/** [JUSTIFICATION] Groundwater layers need the rock layer; absent for Earth imports. */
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
	rivers: GenesisRivers
	dtr_annual: Float32Array
	dtr_monthly: Float32Array
	observedDtr?: GenesisObservedDtr
	observedHumidity?: GenesisObservedHumidity
	observedWind?: GenesisObservedWind
	observedCurrent?: GenesisObservedCurrent
	hydrology: GenesisHydrology
	isLand: Uint8Array
	riverLand: Uint8Array
	provinces?: GenesisProvinces
	locations?: GenesisLocations
	nations?: GenesisNationHierarchy
	cultures?: GenesisPartition
	heritages?: GenesisPartition
	// [JUSTIFICATION] Earth imports and worlds without migration contact dates have no language areas.
	languages?: GenesisPartition
	// [JUSTIFICATION] Only procedural worlds shift cultures between language areas; the diagnostics stay on the generating thread.
	languageShift?: LanguageShiftDiagnostics
	// [JUSTIFICATION] Only procedural worlds with colonies have colonial cultures; the diagnostics stay on the generating thread.
	colonialCultures?: ColonialDiagnostics
	religions?: GenesisPartition
	/** [JUSTIFICATION] Religion families are only generated after province society is derived. */
	religionFamilies?: Int32Array
	religionTypes?: Uint8Array
	// [JUSTIFICATION] Earth imports and worlds without religions have no gender preference.
	religionGender?: Uint8Array
	// [JUSTIFICATION] Only procedural worlds place religions from founding candidates; the diagnostics stay on the generating thread.
	religionPlacement?: ReligionPlacementDiagnostics
	// [JUSTIFICATION] Earth imports and worlds without procedural religions have no holy sites.
	holySites?: HolySites
	// [JUSTIFICATION] Earth imports and worlds without procedural religions have no tenets.
	religionTenets?: ReligionTenets
	// [JUSTIFICATION] Earth imports and worlds without procedural cultures and religions have no ethos or traditions.
	cultureTraditions?: CultureTraditions
	// [JUSTIFICATION] Only procedural worlds place theocracies on spiritual seats; the diagnostics stay on the generating thread.
	theocracyPlacement?: TheocracyPlacement
	landmarks?: GenesisLandmarks
	population?: ProvincePopulation
	// [JUSTIFICATION] Worlds without provinces or nations have no trade goods.
	locationGoods?: Int8Array
	// [JUSTIFICATION] Province × good, the part of its people who make it; only
	// worlds with nations earn income from goods.
	goodShares?: Float32Array
	settlementRegions?: Int32Array
	settlementWaterLandmarks?: Int32Array
	settlementPortRegions?: Int32Array
	/** Per-province urban population from the urbanization stage. */
	urbanPopulation?: Float32Array
	/** Per-province development in [0, 1] from the urbanization stage. */
	development?: Float32Array
	continentCount: number
}
