import type { SerializedGenesisWorld } from "@/model/worker-protocol/types"
import type { uiTerrainIcons } from "@/ui/components/tokens"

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
	| "marsh"

type ReliefIconKind = "mountain" | "snowPeak" | "volcano" | "hill" | "dune"

export type TerrainIconKind = TreeIconKind | GroundIconKind | ReliefIconKind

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
	wetland: { share: Float32Array; kind: Uint8Array } | null
}

export interface TerrainIconSource {
	world: TerrainIconWorld
	observed: boolean
}

export interface SourceParams {
	world: SerializedGenesisWorld
	observed: boolean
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
