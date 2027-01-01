import type { GenesisCaveSites } from "@/model/geography/terrain/caves/types"
import type { GenesisLandformSites } from "@/model/geography/terrain/landforms/types"
import type { SerializedGenesisWorld } from "@/model/worker-protocol/types"
import type { uiTerrainIcons } from "@/ui/components/tokens"
import type { OpenStrand } from "@/ui/genesis/renderer/river-mouths/types"

type TreeIconKind =
	| "rainforest"
	| "palm"
	| "acacia"
	| "baobab"
	| "laurel"
	| "oak"
	| "redwood"
	| "spruce"
	| "larch"
	| "cypress"
	| "snag"

type GroundIconKind =
	| "grass"
	| "tundra"
	| "scrub"
	| "cactus"
	| "stipple"
	| "cracks"
	| WetlandIconKind

type ReliefIconKind =
	| "mountain"
	| "snowPeak"
	| "volcano"
	| "dune"
	| HillIconKind

/** Hills look alike from afar; up close each shows what covers it. */
export type HillIconKind =
	| "hill"
	| "hillWooded"
	| "hillPine"
	| "hillRocky"
	| "hillTerraced"

export type CaveIconKind =
	| "caveSolution"
	| "caveSinkhole"
	| "caveGrotto"
	| "caveLava"
	| "caveSea"
	| "caveTalus"
	| "caveGlacier"

/** Kinds of wet ground; all but plain marsh look like it from afar. */
export type WetlandIconKind =
	| "marsh"
	| "bog"
	| "fen"
	| "saltMarsh"
	| "floodplain"
	| "mangrove"
	| "swamp"
	| "peatForest"

/** Named landforms of the world that are drawn up close. */
export type LandformIconKind =
	| "canyon"
	| "gorge"
	| "waterfall"
	| "seaCliffs"
	| "towerKarst"
	| "stoneForest"
	| "sinkholes"
	| CaveIconKind
	| "badlands"
	| "geyser"
	| "crater"
	| "caldera"
	| "lavaLake"

export type TerrainIconKind =
	| TreeIconKind
	| GroundIconKind
	| ReliefIconKind
	| LandformIconKind

/** How many plants one icon shows, or how large a patch of ground cover. */
export type PlantGroup = "single" | "few" | "grove"

export type IconCover = keyof typeof uiTerrainIcons.perRegion

export interface ClimatePlants {
	main: TreeIconKind | GroundIconKind
	mixedIn: TreeIconKind | GroundIconKind
	cover: IconCover
}

export interface SiteIcon {
	kind: TerrainIconKind
	cover: IconCover
}

export interface TerrainIconSites {
	/** Stable number of each icon, so its look survives a rebuild. */
	id: Int32Array
	/** Which of its region's icons this is; 0 is the first. */
	copy: Uint8Array
	/** 0 for ordinary icons; 1 and 2 for the first and later extra groves, which show only up close. */
	infill: Uint8Array
	kind: Uint8Array
	/** Index into the plant groups; 0 for relief. */
	group: Uint8Array
	/** Distance to the sea, in region widths. */
	seaDistance: Float32Array
	spacingPx: Float32Array
	/** Size of each icon relative to its kind. */
	scale: Float32Array
	/** Unit vector of each icon. */
	xyz: Float32Array
	elevation: Float32Array
	/** 1 for an icon that has no drawing from afar. */
	closeOnly: Uint8Array
	numRegions: number
}

/** The parts of a world that decide where icons go. */
export type TerrainIconWorld = Pick<
	SerializedGenesisWorld,
	| "elevation"
	| "isLand"
	| "topography"
	| "pastaClimate"
	| "realPastaClimate"
	| "youngKind"
	| "eu5Topography"
> & {
	mesh: Pick<
		SerializedGenesisWorld["mesh"],
		"numRegions" | "r_xyz" | "adjOffset" | "adjList"
	>
	volcanism: Pick<SerializedGenesisWorld["volcanism"], "volcanoes">
	oasis: Uint8Array | null
	lakeKind: Uint8Array
	landforms: Pick<GenesisLandformSites, "region" | "type"> | null
	wetland: { share: Float32Array; kind: Uint8Array } | null
	/** Where a drawn river crosses each waterfall region; a waterfall without one is not drawn. */
	/** 1 for regions whose people farm their slopes in terraces. */
	terraced: Uint8Array | null
	falls: ReadonlyMap<number, ScatteredPoint["xyz"]>
	caves: Pick<GenesisCaveSites, "region" | "type" | "xyz"> | null
}

export interface TerrainIconSource {
	world: TerrainIconWorld
	observed: boolean
}

export interface SourceParams {
	world: SerializedGenesisWorld
	observed: boolean
	riverStrands: readonly Pick<OpenStrand, "points" | "regions" | "opacities">[]
}

export interface CoverAtParams {
	world: Pick<SerializedGenesisWorld, "pastaClimate" | "realPastaClimate">
	region: number
}

export interface ScatterParams {
	world: TerrainIconWorld
	region: number
	copy: number
}

export interface BetweenParams extends Pick<ScatterParams, "world" | "region"> {
	neighbor: number
	/** Share of the way to the neighbour. */
	reach: number
}

export interface ScatteredPoint {
	xyz: [number, number, number]
	elevation: number
}

export interface InfillCountParams extends SiteIcon {
	climate: ClimatePlants | null
}

export interface WetlandAtParams {
	world: TerrainIconWorld
	region: number
}

export interface HillParams {
	world: TerrainIconWorld
	region: number
	plants: ClimatePlants | null
}

export interface FallsParams {
	landforms: TerrainIconWorld["landforms"]
	riverStrands: SourceParams["riverStrands"]
}

export interface LandformRegionsParams {
	world: TerrainIconWorld
}

export interface IconAtParams {
	world: TerrainIconWorld
	volcanoes: ReadonlySet<number>
	pasta: Uint8Array
	region: number
}

export interface SizeScaleParams {
	id: number
	kind: TerrainIconKind
	/** 0 to 1; only mountains use it. */
	peakHeight: number
}

export interface SpacingParams extends SiteIcon {
	group: PlantGroup
}

export interface GroupAtParams extends SiteIcon {
	copy: number
	id: number
}

export interface ClearingPattern {
	waves: readonly (readonly [frequency: number, strength: number])[]
	level: number
}

export interface InClearingParams {
	xyz: ScatteredPoint["xyz"]
	pattern: ClearingPattern
}

export interface DistancesParams {
	mesh: TerrainIconWorld["mesh"]
	isSource: (region: number) => boolean
}

export interface RanksParams {
	regions: readonly number[]
	values: Float32Array
}
