import { PASTA } from "@/model/climate/classification/pasta"
import { CAVES } from "@/model/geography/terrain/caves"
import type { CaveType } from "@/model/geography/terrain/caves/types"
import { CLASSIFICATION } from "@/model/geography/terrain/classification"
import { OASES } from "@/model/geography/terrain/groundwater/oases"
import type { WetlandKind } from "@/model/geography/terrain/groundwater/types"
import { WETLANDS } from "@/model/geography/terrain/groundwater/wetlands"
import { LAKES } from "@/model/geography/terrain/lakes"
import { LANDFORMS } from "@/model/geography/terrain/landforms"
import type { LandformType } from "@/model/geography/terrain/landforms/types"
import { ROCKS } from "@/model/geography/terrain/rocks"
import { HASH } from "@/model/shared/random/hash"
import { FARMING_GROUND } from "@/model/society/farming/ground"
import { FARMING_WAY_OF_LIFE } from "@/model/society/farming/way-of-life"
import type { SerializedGenesisWorld } from "@/model/worker-protocol/types"
import { uiTerrainIcons } from "@/ui/components/tokens"
import { EU5_TOPOGRAPHY_CATEGORIES } from "@/ui/genesis/shared/colors"
import { getWayOfLife } from "@/ui/genesis/shared/farming-display"
import type {
	BetweenParams,
	CaveIconKind,
	ClearingPattern,
	ClimatePlants,
	CoverAtParams,
	DistancesParams,
	FallsParams,
	GroupAtParams,
	HillIconKind,
	HillParams,
	IconAtParams,
	IconCover,
	InClearingParams,
	InfillCountParams,
	LandformIconKind,
	LandformRegionsParams,
	PlantGroup,
	RanksParams,
	ScatteredPoint,
	ScatterParams,
	SiteIcon,
	SizeScaleParams,
	SourceParams,
	SpacingParams,
	TerrainIconKind,
	TerrainIconSites,
	TerrainIconSource,
	TerrainIconWorld,
	WetlandAtParams,
	WetlandIconKind,
} from "@/ui/genesis/shared/terrain-icons/types"

const KINDS: readonly TerrainIconKind[] = [
	"mountain",
	"snowPeak",
	"volcano",
	"hill",
	"dune",
	"stipple",
	"rainforest",
	"palm",
	"acacia",
	"baobab",
	"laurel",
	"oak",
	"redwood",
	"spruce",
	"larch",
	"cypress",
	"snag",
	"grass",
	"tundra",
	"scrub",
	"cactus",
	"cracks",
	"marsh",
	"canyon",
	"gorge",
	"waterfall",
	"seaCliffs",
	"towerKarst",
	"stoneForest",
	"sinkholes",
	"badlands",
	"geyser",
	"crater",
	"caldera",
	"lavaLake",
	"bog",
	"fen",
	"saltMarsh",
	"floodplain",
	"mangrove",
	"swamp",
	"peatForest",
	"caveSolution",
	"caveSinkhole",
	"caveGrotto",
	"caveLava",
	"caveSea",
	"caveTalus",
	"caveGlacier",
	"hillWooded",
	"hillPine",
	"hillRocky",
	"hillTerraced",
]

const HILL_KINDS: ReadonlySet<TerrainIconKind> = new Set([
	"hill",
	"hillWooded",
	"hillPine",
	"hillRocky",
	"hillTerraced",
])
const CONIFERS: ReadonlySet<TerrainIconKind> = new Set([
	"spruce",
	"larch",
	"redwood",
])
const ROCKY_HILL_SHARE = { open: 0.4, wooded: 0.15 }

const CAVE_ICONS: Record<CaveType, CaveIconKind> = {
	solution: "caveSolution",
	sinkhole: "caveSinkhole",
	grotto: "caveGrotto",
	lava: "caveLava",
	sea: "caveSea",
	talus: "caveTalus",
	glacier: "caveGlacier",
}
const CAVE_KINDS: ReadonlySet<TerrainIconKind> = new Set(
	Object.values(CAVE_ICONS),
)
const WETLAND_ICONS: Partial<Record<WetlandKind, WetlandIconKind>> = {
	mangrove: "mangrove",
	coastalSaltMarsh: "saltMarsh",
	inlandSaltMarsh: "saltMarsh",
	floodplain: "floodplain",
	peatBog: "bog",
	wetMeadow: "fen",
	marsh: "marsh",
	swampForest: "swamp",
	forestedPeatland: "peatForest",
}
const WETLAND_KINDS: ReadonlySet<TerrainIconKind> = new Set([
	"marsh",
	...Object.values(WETLAND_ICONS),
])
/** Wet ground that gets no marsh from afar still shows up close where this much of it is wet; coasts are seldom wetter. */
const CLOSE_WETLAND_SHARE = 0.15

const LANDFORM_ICONS: Partial<Record<LandformType, LandformIconKind>> = {
	canyon: "canyon",
	gorge: "gorge",
	waterfall: "waterfall",
	greatWaterfall: "waterfall",
	seaCliffs: "seaCliffs",
	towerKarst: "towerKarst",
	stoneForest: "stoneForest",
	sinkholeField: "sinkholes",
	badlands: "badlands",
	geyserField: "geyser",
	impactCrater: "crater",
	caldera: "caldera",
	lavaLake: "lavaLake",
}
const LANDFORM_KINDS: readonly LandformIconKind[] = [
	...new Set([...Object.values(LANDFORM_ICONS), ...Object.values(CAVE_ICONS)]),
]
const LANDFORM_SPACING_PX = 16

const JUNGLE: ClimatePlants = {
	main: "rainforest",
	mixedIn: "palm",
	cover: "forest",
}
const TROPICAL_FOREST: ClimatePlants = {
	main: "palm",
	mixedIn: "rainforest",
	cover: "forest",
}
const TROPICAL_SAVANNA: ClimatePlants = {
	main: "grass",
	mixedIn: "acacia",
	cover: "open",
}
const SUBTROPICAL_FOREST: ClimatePlants = {
	main: "laurel",
	mixedIn: "palm",
	cover: "forest",
}
const SUBTROPICAL_SAVANNA: ClimatePlants = {
	main: "grass",
	mixedIn: "laurel",
	cover: "open",
}
const TEMPERATE_FOREST: ClimatePlants = {
	main: "oak",
	mixedIn: "oak",
	cover: "forest",
}
const MIXED_FOREST: ClimatePlants = {
	main: "oak",
	mixedIn: "spruce",
	cover: "forest",
}
const TEMPERATE_RAINFOREST: ClimatePlants = {
	main: "redwood",
	mixedIn: "spruce",
	cover: "forest",
}
const BOREAL_FOREST: ClimatePlants = {
	main: "spruce",
	mixedIn: "spruce",
	cover: "forest",
}
const LARCH_FOREST: ClimatePlants = {
	main: "larch",
	mixedIn: "spruce",
	cover: "woodland",
}
const MEDITERRANEAN_WOODS: ClimatePlants = {
	main: "cypress",
	mixedIn: "oak",
	cover: "woodland",
}
const MEDITERRANEAN_SCRUB: ClimatePlants = {
	main: "scrub",
	mixedIn: "cypress",
	cover: "open",
}
const SWELTER_FOREST: ClimatePlants = {
	main: "baobab",
	mixedIn: "acacia",
	cover: "woodland",
}
const DRY_SAVANNA: ClimatePlants = {
	main: "grass",
	mixedIn: "oak",
	cover: "open",
}
const STEPPE: ClimatePlants = { main: "grass", mixedIn: "scrub", cover: "open" }
const TUNDRA: ClimatePlants = {
	main: "tundra",
	mixedIn: "stipple",
	cover: "open",
}
const PARCH: ClimatePlants = { main: "scrub", mixedIn: "snag", cover: "bare" }
const WARM_SEMIDESERT: ClimatePlants = {
	main: "scrub",
	mixedIn: "cactus",
	cover: "open",
}
const COLD_SEMIDESERT: ClimatePlants = {
	main: "scrub",
	mixedIn: "stipple",
	cover: "open",
}
const DESERT: ClimatePlants = {
	main: "stipple",
	mixedIn: "stipple",
	cover: "bare",
}

const CLIMATE_PLANTS: Record<
	(typeof PASTA.pastaLabels)[number],
	ClimatePlants | null
> = {
	ocean: null,
	Ofi: null,
	Ofd: null,
	Ofg: null,
	Og: null,
	Oc: null,
	Ot: null,
	Oh: null,
	Or: null,
	Oe: null,
	TUr: JUNGLE,
	TUrp: JUNGLE,
	TUf: TROPICAL_FOREST,
	TUfp: TROPICAL_FOREST,
	TUs: TROPICAL_SAVANNA,
	TUsp: TROPICAL_SAVANNA,
	TUA: TROPICAL_SAVANNA,
	TUAp: TROPICAL_SAVANNA,
	TQf: TROPICAL_FOREST,
	TQfp: TROPICAL_FOREST,
	TQs: TROPICAL_SAVANNA,
	TQsp: TROPICAL_SAVANNA,
	TQA: TROPICAL_SAVANNA,
	TQAp: TROPICAL_SAVANNA,
	TF: TUNDRA,
	TG: null,
	CTf: SUBTROPICAL_FOREST,
	CTfp: SUBTROPICAL_FOREST,
	CTs: SUBTROPICAL_SAVANNA,
	CTsp: SUBTROPICAL_SAVANNA,
	CDa: TEMPERATE_FOREST,
	CDap: TEMPERATE_RAINFOREST,
	CDb: MIXED_FOREST,
	CDbp: TEMPERATE_RAINFOREST,
	CEa: BOREAL_FOREST,
	CEap: BOREAL_FOREST,
	CEb: BOREAL_FOREST,
	CEbp: BOREAL_FOREST,
	CEc: LARCH_FOREST,
	CEcp: LARCH_FOREST,
	CMa: MEDITERRANEAN_WOODS,
	CMb: MEDITERRANEAN_WOODS,
	CAMa: MEDITERRANEAN_SCRUB,
	CAMb: MEDITERRANEAN_SCRUB,
	CAa: DRY_SAVANNA,
	CAap: DRY_SAVANNA,
	CAb: STEPPE,
	CAbp: STEPPE,
	CFa: TUNDRA,
	CFb: TUNDRA,
	CG: null,
	CI: null,
	HTf: TROPICAL_FOREST,
	HTfp: TROPICAL_FOREST,
	HTs: TROPICAL_SAVANNA,
	HTsp: TROPICAL_SAVANNA,
	HDa: SWELTER_FOREST,
	HDap: SWELTER_FOREST,
	HDb: SWELTER_FOREST,
	HDbp: SWELTER_FOREST,
	HDc: SWELTER_FOREST,
	HDcp: SWELTER_FOREST,
	HMa: MEDITERRANEAN_WOODS,
	HMb: MEDITERRANEAN_WOODS,
	HMc: MEDITERRANEAN_WOODS,
	HAMa: MEDITERRANEAN_SCRUB,
	HAMb: MEDITERRANEAN_SCRUB,
	HAMc: MEDITERRANEAN_SCRUB,
	HAa: TROPICAL_SAVANNA,
	HAap: TROPICAL_SAVANNA,
	HAb: STEPPE,
	HAbp: STEPPE,
	HAc: STEPPE,
	HAcp: STEPPE,
	HFa: PARCH,
	HFb: PARCH,
	HFc: PARCH,
	HG: null,
	ETf: SUBTROPICAL_FOREST,
	ETfp: SUBTROPICAL_FOREST,
	ETs: SUBTROPICAL_SAVANNA,
	ETsp: SUBTROPICAL_SAVANNA,
	EDa: MIXED_FOREST,
	EDap: TEMPERATE_RAINFOREST,
	EDb: LARCH_FOREST,
	EDbp: TEMPERATE_RAINFOREST,
	EMa: MEDITERRANEAN_WOODS,
	EMb: MEDITERRANEAN_WOODS,
	EAMa: MEDITERRANEAN_SCRUB,
	EAMb: MEDITERRANEAN_SCRUB,
	EAa: DRY_SAVANNA,
	EAap: DRY_SAVANNA,
	EAb: STEPPE,
	EAbp: STEPPE,
	EFa: TUNDRA,
	EFb: TUNDRA,
	EG: null,
	Ada: WARM_SEMIDESERT,
	Adc: COLD_SEMIDESERT,
	Adh: WARM_SEMIDESERT,
	Ade: COLD_SEMIDESERT,
	Aha: DESERT,
	Ahc: DESERT,
	Ahh: DESERT,
	Ahe: DESERT,
}

const SNOWY_CLIMATES: ReadonlySet<string> = new Set(["CFa", "CFb", "CG", "CI"])
const PALM_OASIS_CLIMATES: ReadonlySet<string> = new Set([
	"Ada",
	"Adh",
	"Aha",
	"Ahh",
])
const PAN_TOPOGRAPHY = EU5_TOPOGRAPHY_CATEGORIES.indexOf("salt_pans")
const DUNE_TOPOGRAPHY = EU5_TOPOGRAPHY_CATEGORIES.indexOf("dune_wasteland")
const WETLAND_TOPOGRAPHY: ReadonlySet<number> = new Set([
	EU5_TOPOGRAPHY_CATEGORIES.indexOf("wetlands"),
	EU5_TOPOGRAPHY_CATEGORIES.indexOf("wetlands_wasteland"),
])
const WATERSIDE_WETLANDS: ReadonlySet<number> = new Set([
	WETLANDS.code.floodplain,
	WETLANDS.code.mangrove,
	WETLANDS.code.coastalSaltMarsh,
	WETLANDS.code.inlandSaltMarsh,
])
const WATERSIDE_SHARE = 0.15
const WOODED_MARSH_SHARE = 0.5
const NO_OASIS = OASES.kinds.indexOf("none")
const PLANT_CHANNEL = 1
const HILL_CHANNEL = 2
const HILL_LOOK_CHANNEL = 10
const MARSH_CHANNEL = 5
const TURN_CHANNEL = 6
const REACH_CHANNEL = 7
/** Just under half way to the neighbour, so an icon stays inside its own region. */
const SCATTER_REACH = 0.48
const MOST_PER_REGION = Math.max(...Object.values(uiTerrainIcons.perRegion))
const SCALE_CHANNEL = 8
const INFILL_NEIGHBOR_CHANNEL = 10
const INFILL_REACH_CHANNEL = 11
/** Extra groves spread a little past half way, so neighbouring regions run together. */
const INFILL_REACH = 0.62
/**
 * Gathers sparse icons into drifts, with drifts inside drifts as the map is enlarged. The broadest wave is weak: on its own
 * it leaves country-sized holes.
 */
const DRIFTS: ClearingPattern["waves"] = [
	[20, 0.35],
	[55, 0.9],
	[210, 0.5],
]
/** Waves that part the icons, as frequency and strength; places below `level` stay clear. */
const CLEARINGS: Record<
	Exclude<IconCover, "mountain" | "volcano" | "hill" | "cracks" | "marsh">,
	ClearingPattern
> = {
	forest: {
		waves: [
			[75, 0.9],
			[260, 0.4],
		],
		level: -0.16,
	},
	woodland: {
		waves: [
			[60, 1],
			[240, 1],
		],
		level: -0.04,
	},
	open: { waves: DRIFTS, level: -0.1 },
	bare: { waves: DRIFTS, level: -0.03 },
	dune: { waves: DRIFTS, level: -0.08 },
}
/** The extra groves ignore the broad clearings, which look country-sized up close, and leave only small glades. */
const GLADES: ClearingPattern = {
	waves: [
		[420, 0.8],
		[1100, 0.6],
	],
	level: -0.42,
}
/** Smoothing passes that spread each region's height over its surroundings, about one mountain range wide. */
const RANGE_SMOOTHING = 30
const PEAK_HEIGHT_SHARE = 0.85
const RELIEF_KINDS: ReadonlySet<TerrainIconKind> = new Set([
	"mountain",
	"snowPeak",
	"volcano",
	...HILL_KINDS,
	"dune",
	...LANDFORM_KINDS,
])
const PATCH_KINDS: ReadonlySet<TerrainIconKind> = new Set([
	"grass",
	"tundra",
	"scrub",
	"stipple",
	"cracks",
	...WETLAND_KINDS,
])
const PATCH_SHARES = { single: 0.1, few: 0.25 }
const PLANT_GROUPS: readonly PlantGroup[] = ["single", "few", "grove"]
const GROUP_CHANNEL = 9
const LONE_SHARE = 0.4
const SMALL_GROVE_SHARE = 0.25
const FARTHEST = 16
/** Single trees fill only this strip, or they would crowd out the groves. */
const SHORE_REGIONS = 2
const WOODED_COVERS: ReadonlySet<IconCover> = new Set(["forest", "woodland"])
const MIXED_SHARE = 0.25
/** Fewer in open country, so trees stand among the grass instead of covering it. */
const OPEN_MIXED_SHARE = 0.18
const FOREST_HILL_SHARE = 0.35

function hasDunes({
	world,
	region,
}: Pick<IconAtParams, "world" | "region">): boolean {
	if (world.youngKind) return world.youngKind[region] === ROCKS.youngCode.erg
	return world.eu5Topography?.[region] === DUNE_TOPOGRAPHY
}

function isDriedLake({
	world,
	region,
}: Pick<IconAtParams, "world" | "region">): boolean {
	return (
		world.lakeKind[region] === LAKES.kindCode.pan ||
		world.eu5Topography?.[region] === PAN_TOPOGRAPHY
	)
}

function isMarsh({
	world,
	region,
}: Pick<IconAtParams, "world" | "region">): boolean {
	const { topography, eu5Topography, wetland } = world
	if (topography[region] === CLASSIFICATION.topoMarsh) return true
	if (wetland)
		return (
			WATERSIDE_WETLANDS.has(wetland.kind[region]) &&
			wetland.share[region] >= WATERSIDE_SHARE
		)
	return eu5Topography ? WETLAND_TOPOGRAPHY.has(eu5Topography[region]) : false
}

function wetlandAt({
	world: { wetland },
	region,
}: WetlandAtParams): WetlandIconKind | null {
	if (!wetland) return null
	return WETLAND_ICONS[WETLANDS.kinds[wetland.kind[region]]] ?? null
}

function hillAt({ world, region, plants }: HillParams): HillIconKind {
	if (world.terraced?.[region]) return "hillTerraced"
	if (!plants || plants.cover === "bare" || plants.main === "tundra")
		return "hillRocky"
	const draw = HASH.unit({ seed: 0, channel: HILL_LOOK_CHANNEL, salt: region })
	const wooded = WOODED_COVERS.has(plants.cover)
	if (draw > 1 - ROCKY_HILL_SHARE[wooded ? "wooded" : "open"])
		return "hillRocky"
	if (!wooded) return "hill"
	return CONIFERS.has(plants.main) ? "hillPine" : "hillWooded"
}

function iconAt({
	world,
	volcanoes,
	pasta,
	region,
}: IconAtParams): SiteIcon | null {
	if (volcanoes.has(region)) return { kind: "volcano", cover: "volcano" }
	const climate = PASTA.pastaLabels[pasta[region]]
	const topography = world.topography[region]
	if (topography === CLASSIFICATION.topoMountain)
		return {
			kind: SNOWY_CLIMATES.has(climate) ? "snowPeak" : "mountain",
			cover: "mountain",
		}
	const oasis = world.oasis?.[region] ?? NO_OASIS
	if (oasis !== NO_OASIS && PALM_OASIS_CLIMATES.has(climate))
		return { kind: "palm", cover: "woodland" }
	if (isDriedLake({ world, region })) return { kind: "cracks", cover: "cracks" }
	const plants = CLIMATE_PLANTS[climate]
	const wooded = plants !== null && WOODED_COVERS.has(plants.cover)
	if (
		isMarsh({ world, region }) &&
		(!wooded ||
			HASH.unit({ seed: 0, channel: MARSH_CHANNEL, salt: region }) <
				WOODED_MARSH_SHARE)
	)
		return { kind: wetlandAt({ world, region }) ?? "marsh", cover: "marsh" }
	if (hasDunes({ world, region })) return { kind: "dune", cover: "dune" }
	if (
		topography === CLASSIFICATION.topoHill &&
		HASH.unit({ seed: 0, channel: HILL_CHANNEL, salt: region }) <
			FOREST_HILL_SHARE
	)
		return { kind: hillAt({ world, region, plants }), cover: "hill" }
	if (!plants) return null
	const mixed =
		HASH.unit({ seed: 0, channel: PLANT_CHANNEL, salt: region }) <
		(plants.cover === "open" ? OPEN_MIXED_SHARE : MIXED_SHARE)
	return { kind: mixed ? plants.mixedIn : plants.main, cover: plants.cover }
}

function scatter({ world, region, copy }: ScatterParams): ScatteredPoint {
	const { adjOffset, adjList } = world.mesh
	const id = region * MOST_PER_REGION + copy
	const neighbors = adjOffset[region + 1] - adjOffset[region]
	const turn = HASH.unit({ seed: 0, channel: TURN_CHANNEL, salt: region })
	const neighbor =
		adjList[
			adjOffset[region] +
				(Math.floor((turn + copy / MOST_PER_REGION) * neighbors) % neighbors)
		]
	// A clump is as wide as a region, so beside water it stays in the middle of its own
	const reach = world.isLand[neighbor]
		? SCATTER_REACH * HASH.unit({ seed: 0, channel: REACH_CHANNEL, salt: id })
		: 0
	return between({ world, region, neighbor, reach })
}

/** The spot part of the way from a region to its neighbour. */
function between({
	world,
	region,
	neighbor,
	reach,
}: BetweenParams): ScatteredPoint {
	const { r_xyz } = world.mesh
	const mix = (values: Float32Array, a: number, b: number) =>
		values[a] + (values[b] - values[a]) * reach
	const at = (axis: number) =>
		mix(r_xyz, 3 * region + axis, 3 * neighbor + axis)
	const [x, y, z] = [at(0), at(1), at(2)]
	const length = Math.hypot(x, y, z)
	return {
		xyz: [x / length, y / length, z / length],
		elevation: mix(world.elevation, region, neighbor),
	}
}

/** How many extra groves a region grows up close. Wooded hills get them too, so they are not bare gaps. */
function infillCount({ kind, cover, climate }: InfillCountParams): number {
	if (cover === "hill" && kind !== "hillWooded" && kind !== "hillPine") return 0
	const { forest, woodland } = uiTerrainIcons.infillPerRegion
	const wooded = cover === "hill" ? climate?.cover : cover
	if (kind === "palm" && climate?.cover !== "forest") return 0
	if (wooded === "forest") return forest
	return wooded === "woodland" ? woodland : 0
}

/** A spot for an extra grove, anywhere over its region. */
function infillPoint({ world, region, copy }: ScatterParams): ScatteredPoint {
	const { adjOffset, adjList } = world.mesh
	const salt = region * uiTerrainIcons.infillPerRegion.forest + copy
	const neighbors = adjOffset[region + 1] - adjOffset[region]
	const neighbor =
		adjList[
			adjOffset[region] +
				Math.floor(
					HASH.unit({ seed: 0, channel: INFILL_NEIGHBOR_CHANNEL, salt }) *
						neighbors,
				)
		]
	const reach = world.isLand[neighbor]
		? INFILL_REACH *
			Math.sqrt(HASH.unit({ seed: 0, channel: INFILL_REACH_CHANNEL, salt }))
		: 0
	return between({ world, region, neighbor, reach })
}

function inClearing({
	xyz: [x, y, z],
	pattern: { waves, level },
}: InClearingParams): boolean {
	const wave = (frequency: number) =>
		Math.sin(frequency * x + 3 * Math.sin(0.37 * frequency * z)) *
		Math.sin(frequency * y + 3 * Math.sin(0.41 * frequency * x)) *
		Math.sin(frequency * z + 3 * Math.sin(0.33 * frequency * y))
	return (
		waves.reduce(
			(sum, [frequency, strength]) => sum + strength * wave(frequency),
			0,
		) < level
	)
}

/** Rank of each listed region by value, from 0 for the lowest to 1 for the highest. */
function ranks({ regions, values }: RanksParams): Float32Array {
	const rank = new Float32Array(values.length)
	const last = Math.max(1, regions.length - 1)
	Int32Array.from(regions)
		.sort((a, b) => values[a] - values[b])
		.forEach((region, k) => {
			rank[region] = k / last
		})
	return rank
}

/** How tall each mountain region stands, 0 to 1: half its true height, half how far it rises above its surroundings. */
function peakHeights({
	mesh: { numRegions, adjOffset, adjList },
	topography,
	elevation,
}: Pick<
	IconAtParams["world"],
	"mesh" | "topography" | "elevation"
>): Float32Array {
	let around = Float32Array.from(elevation, (height) => Math.max(0, height))
	for (let pass = 0; pass < RANGE_SMOOTHING; pass++) {
		const next = new Float32Array(numRegions)
		for (let region = 0; region < numRegions; region++) {
			let sum = around[region]
			for (let k = adjOffset[region]; k < adjOffset[region + 1]; k++)
				sum += around[adjList[k]]
			next[region] = sum / (1 + adjOffset[region + 1] - adjOffset[region])
		}
		around = next
	}
	const regions = Array.from(topography.keys()).filter(
		(region) => topography[region] === CLASSIFICATION.topoMountain,
	)
	const height = ranks({ regions, values: elevation })
	const rise = ranks({
		regions,
		values: elevation.map((value, region) => value - around[region]),
	})
	return ranks({
		regions,
		values: height.map((value, region) => value + rise[region]),
	})
}

function sizeScale({ id, kind, peakHeight }: SizeScaleParams): number {
	const chance = HASH.unit({ seed: 0, channel: SCALE_CHANNEL, salt: id })
	const roll =
		kind === "mountain" || kind === "snowPeak"
			? chance + (peakHeight - chance) * PEAK_HEIGHT_SHARE
			: chance
	if (kind === "volcano") {
		const [least, most] = uiTerrainIcons.volcanoScale
		return least + (most - least) * chance
	}
	const [least, most] = RELIEF_KINDS.has(kind)
		? uiTerrainIcons.reliefScale
		: uiTerrainIcons.plantScale
	return least + (most - least) * roll ** 2
}

function groupAt({ kind, cover, copy, id }: GroupAtParams): PlantGroup {
	const roll = HASH.unit({ seed: 0, channel: GROUP_CHANNEL, salt: id })
	if (PATCH_KINDS.has(kind)) {
		if (roll < PATCH_SHARES.single) return "single"
		return roll < PATCH_SHARES.single + PATCH_SHARES.few ? "few" : "grove"
	}
	if (WOODED_COVERS.has(cover)) {
		if (copy === uiTerrainIcons.perRegion[cover] - 1) return "single"
		return cover === "forest" && roll > SMALL_GROVE_SHARE ? "grove" : "few"
	}
	return roll < LONE_SHARE ? "single" : "few"
}

function spacingFor({ kind, cover, group }: SpacingParams): number {
	if (cover === "cracks") return uiTerrainIcons.cracksSpacingPx[group]
	if (cover === "marsh") return uiTerrainIcons.marshSpacingPx[group]
	if (PATCH_KINDS.has(kind)) return uiTerrainIcons.patchSpacingPx[group]
	if (cover === "forest" || cover === "woodland")
		return uiTerrainIcons.woodSpacingPx[group]
	return uiTerrainIcons.spacingPx[cover]
}

function distances({
	mesh: { numRegions, adjOffset, adjList },
	isSource,
}: DistancesParams): Uint8Array {
	const distance = new Uint8Array(numRegions).fill(FARTHEST)
	let edge = Array.from(distance.keys()).filter(isSource)
	for (const region of edge) distance[region] = 0
	for (let step = 1; step < FARTHEST; step++) {
		const next: number[] = []
		for (const region of edge)
			for (let k = adjOffset[region]; k < adjOffset[region + 1]; k++)
				if (distance[adjList[k]] === FARTHEST) {
					distance[adjList[k]] = step
					next.push(adjList[k])
				}
		edge = next
	}
	return distance
}

/** Copies out only what the icons need, so the rest of the world is never sent to the worker. */
/** The middle of each drawn river's stretch across a waterfall region. */
function fallsOn({
	landforms,
	riverStrands,
}: FallsParams): TerrainIconWorld["falls"] {
	const wanted = new Set(
		landforms?.region.filter(
			(_, i) =>
				LANDFORM_ICONS[LANDFORMS.types[landforms.type[i]]] === "waterfall",
		),
	)
	const falls = new Map<number, [number, number, number]>()
	for (const { points, regions, opacities } of riverStrands) {
		const inside = new Map<number, number[]>()
		regions.forEach((region, i) => {
			if (!wanted.has(region) || falls.has(region) || opacities[i] < 0.5) return
			inside.set(region, [...(inside.get(region) ?? []), i])
		})
		for (const [region, at] of inside)
			falls.set(region, points[at[Math.floor(at.length / 2)]])
	}
	return falls
}

/** Regions of the farming provinces whose steep land terraces can win, once the world knows how to build them. */
function terracedRegions(world: SerializedGenesisWorld): Uint8Array | null {
	const { farming, provinces } = world
	const field = getWayOfLife({ world, year: world.population?.startYear ?? 0 })
	if (!farming || !provinces || !field) return null
	if (world.params.targetTechLevel < FARMING_GROUND.terraceTech.edge0)
		return null
	return Uint8Array.from(provinces.regionProvince, (province) =>
		province >= 0 &&
		farming.terraceFit[province] > 0 &&
		FARMING_WAY_OF_LIFE.modeOf({ field, province }) === "farm"
			? 1
			: 0,
	)
}

function source({
	world,
	observed,
	riverStrands,
}: SourceParams): TerrainIconSource {
	const { numRegions, r_xyz, adjOffset, adjList } = world.mesh
	const { groundwater } = world
	const landforms = world.landformSites
		? {
				region: world.landformSites.region,
				type: world.landformSites.type,
			}
		: null
	return {
		observed,
		world: {
			mesh: { numRegions, r_xyz, adjOffset, adjList },
			elevation: world.elevation,
			isLand: world.isLand,
			topography: world.topography,
			pastaClimate: world.pastaClimate,
			realPastaClimate: world.realPastaClimate,
			youngKind: world.youngKind,
			eu5Topography: world.eu5Topography,
			volcanism: { volcanoes: world.volcanism.volcanoes },
			oasis: groundwater?.oasis ?? null,
			wetland: groundwater
				? { share: groundwater.wetlandShare, kind: groundwater.wetlandKind }
				: null,
			lakeKind: world.rivers.lakeKind,
			landforms,
			terraced: terracedRegions(world),
			falls: fallsOn({ landforms, riverStrands }),
			caves: world.caveSites
				? {
						region: world.caveSites.region,
						type: world.caveSites.type,
						xyz: world.caveSites.xyz,
					}
				: null,
		},
	}
}

const isLandform = (kind: TerrainIconKind): kind is LandformIconKind =>
	(LANDFORM_KINDS as readonly TerrainIconKind[]).includes(kind)

/** The land regions that show a landform, and which; the first listed wins a shared region. */
function landformRegions({
	world: { landforms, isLand, falls },
}: LandformRegionsParams): Map<number, LandformIconKind> {
	const found = new Map<number, LandformIconKind>()
	landforms?.region.forEach((region, i) => {
		const kind = LANDFORM_ICONS[LANDFORMS.types[landforms.type[i]]]
		if (!kind || !isLand[region] || found.has(region)) return
		if (kind === "waterfall" && !falls.has(region)) return
		found.set(region, kind)
	})
	return found
}

function build({ world, observed }: TerrainIconSource): TerrainIconSites {
	const pasta =
		(observed ? world.realPastaClimate : undefined) ?? world.pastaClimate
	const id: number[] = []
	const copies: number[] = []
	const kind: number[] = []
	const group: number[] = []
	const seaDistance: number[] = []
	const { mesh, isLand } = world
	const toSea = distances({ mesh, isSource: (region) => !isLand[region] })
	const peakHeight = peakHeights(world)
	const volcanoes = new Set(world.volcanism.volcanoes)
	const spacingPx: number[] = []
	const scale: number[] = []
	const xyz: number[] = []
	const closeOnly: number[] = []
	const elevation: number[] = []
	const infill: number[] = []
	const landforms = landformRegions({ world })
	for (const [region, name] of landforms) {
		id.push(region * MOST_PER_REGION)
		copies.push(0)
		scale.push(1)
		group.push(0)
		seaDistance.push(toSea[region] === FARTHEST ? Infinity : toSea[region])
		kind.push(KINDS.indexOf(name))
		spacingPx.push(LANDFORM_SPACING_PX)
		const point = scatter({ world, region, copy: 0 })
		xyz.push(
			...((name === "waterfall" && world.falls.get(region)) || point.xyz),
		)
		elevation.push(point.elevation)
		closeOnly.push(1)
		infill.push(0)
	}
	world.caves?.region.forEach((region, i) => {
		const name = CAVE_ICONS[CAVES.types[world.caves?.type[i] ?? 0]]
		if (!isLand[region]) return
		id.push(world.mesh.numRegions * MOST_PER_REGION + i)
		copies.push(0)
		scale.push(1)
		group.push(0)
		seaDistance.push(toSea[region] === FARTHEST ? Infinity : toSea[region])
		kind.push(KINDS.indexOf(name))
		spacingPx.push(LANDFORM_SPACING_PX)
		xyz.push(...(world.caves?.xyz.subarray(3 * i, 3 * i + 3) ?? []))
		elevation.push(world.elevation[region])
		closeOnly.push(1)
		infill.push(0)
	})
	for (let region = 0; region < world.mesh.numRegions; region++) {
		if (!world.isLand[region] || landforms.has(region)) continue
		const icon = iconAt({ world, volcanoes, pasta, region })
		const wet = wetlandAt({ world, region })
		if (
			wet &&
			icon?.cover !== "marsh" &&
			(world.wetland?.share[region] ?? 0) >= CLOSE_WETLAND_SHARE
		) {
			const wetId = region * MOST_PER_REGION + MOST_PER_REGION - 1
			const point = scatter({ world, region, copy: 0 })
			id.push(wetId)
			copies.push(0)
			scale.push(1)
			group.push(PLANT_GROUPS.indexOf("few"))
			seaDistance.push(toSea[region] === FARTHEST ? Infinity : toSea[region])
			kind.push(KINDS.indexOf(wet))
			spacingPx.push(spacingFor({ kind: wet, cover: "marsh", group: "few" }))
			xyz.push(...point.xyz)
			elevation.push(point.elevation)
			closeOnly.push(1)
			infill.push(0)
		}
		if (!icon) continue
		for (let copy = 0; copy < uiTerrainIcons.perRegion[icon.cover]; copy++) {
			const iconId = region * MOST_PER_REGION + copy
			const relief = RELIEF_KINDS.has(icon.kind)
			const plants = groupAt({ ...icon, copy, id: iconId })
			const loner = WOODED_COVERS.has(icon.cover) && plants === "single"
			if (loner && toSea[region] > SHORE_REGIONS) continue
			const point = scatter({ world, region, copy })
			if (
				icon.cover !== "mountain" &&
				icon.cover !== "volcano" &&
				icon.cover !== "hill" &&
				icon.cover !== "cracks" &&
				icon.cover !== "marsh" &&
				inClearing({ xyz: point.xyz, pattern: CLEARINGS[icon.cover] })
			)
				continue
			const size = sizeScale({
				id: iconId,
				kind: icon.kind,
				peakHeight: peakHeight[region],
			})
			id.push(iconId)
			copies.push(loner ? 0 : copy)
			scale.push(size)
			group.push(relief ? 0 : PLANT_GROUPS.indexOf(plants))
			seaDistance.push(toSea[region] === FARTHEST ? Infinity : toSea[region])
			kind.push(KINDS.indexOf(icon.kind))
			spacingPx.push(spacingFor({ ...icon, group: plants }) * size)
			xyz.push(...point.xyz)
			elevation.push(point.elevation)
			infill.push(0)
			closeOnly.push(0)
		}
		const climate = CLIMATE_PLANTS[PASTA.pastaLabels[pasta[region]]]
		const extras = infillCount({ ...icon, climate })
		for (let copy = 0; climate && copy < extras; copy++) {
			const point = infillPoint({ world, region, copy })
			if (inClearing({ xyz: point.xyz, pattern: GLADES })) continue
			// Numbered after every region's own icons, so those keep their looks.
			const iconId =
				// Past the cave numbers too.
				mesh.numRegions * (MOST_PER_REGION + 1) +
				region * uiTerrainIcons.infillPerRegion.forest +
				copy
			const plant =
				HASH.unit({ seed: 0, channel: PLANT_CHANNEL, salt: iconId }) <
				MIXED_SHARE
					? climate.mixedIn
					: climate.main
			const cover = climate.cover
			const plants = groupAt({ kind: plant, cover, copy: 0, id: iconId })
			const size = sizeScale({ id: iconId, kind: plant, peakHeight: 0 })
			id.push(iconId)
			copies.push(1)
			scale.push(size)
			group.push(PLANT_GROUPS.indexOf(plants))
			seaDistance.push(toSea[region] === FARTHEST ? Infinity : toSea[region])
			kind.push(KINDS.indexOf(plant))
			spacingPx.push(spacingFor({ kind: plant, cover, group: plants }) * size)
			xyz.push(...point.xyz)
			elevation.push(point.elevation)
			infill.push(copy < uiTerrainIcons.infillFirst ? 1 : 2)
			closeOnly.push(0)
		}
	}
	return {
		id: Int32Array.from(id),
		copy: Uint8Array.from(copies),
		infill: Uint8Array.from(infill),
		kind: Uint8Array.from(kind),
		group: Uint8Array.from(group),
		seaDistance: Float32Array.from(seaDistance),
		spacingPx: Float32Array.from(spacingPx),
		scale: Float32Array.from(scale),
		xyz: Float32Array.from(xyz),
		elevation: Float32Array.from(elevation),
		closeOnly: Uint8Array.from(closeOnly),
		numRegions: world.mesh.numRegions,
	}
}

/** What grows in a region, or null where nothing does. */
function plantsAt({ world, region }: CoverAtParams): ClimatePlants | null {
	const pasta = world.realPastaClimate ?? world.pastaClimate
	return CLIMATE_PLANTS[PASTA.pastaLabels[pasta[region]]] ?? null
}

/** How thickly plants grow in a region, or null where none do. */
function coverAt(params: CoverAtParams): IconCover | null {
	return plantsAt(params)?.cover ?? null
}

function isSnowy({ world, region }: CoverAtParams): boolean {
	const pasta = world.realPastaClimate ?? world.pastaClimate
	return SNOWY_CLIMATES.has(PASTA.pastaLabels[pasta[region]])
}

export const TERRAIN_ICONS = {
	coverAt,
	plantsAt,
	isSnowy,
	kinds: KINDS,
	groups: PLANT_GROUPS,
	reliefKinds: RELIEF_KINDS,
	landformKinds: LANDFORM_KINDS,
	isLandform,
	caveKinds: CAVE_KINDS,
	wetlandKinds: WETLAND_KINDS,
	hillKinds: HILL_KINDS,
	source,
	build,
}
