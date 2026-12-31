import type { GenesisLandformSites } from "@/model/geography/terrain/landforms/types"
import type { GroundCells } from "@/model/geography/terrain/local-terrain/ground/types"
import type {
	GridSpec,
	LatticeSpec,
} from "@/model/geography/terrain/local-terrain/lattice/types"
import type { Waterways } from "@/model/geography/terrain/local-terrain/waterways/types"
import type { GenesisRivers } from "@/model/geography/terrain/rivers/types"
import type { SphereMesh } from "@/model/mesh/types"
import type { GenesisParams } from "@/model/pipelines/types"
import type { Vec3 } from "@/model/shared/math/vec3/types"

export interface LocalTerrainWorld {
	mesh: Pick<
		SphereMesh,
		"numRegions" | "r_xyz" | "adjOffset" | "adjList" | "neighborDist"
	>
	params: Pick<GenesisParams, "seed" | "planetRadiusKm" | "maxElevation">
	elevation_km: Float32Array
	isLand: Uint8Array
	topography: Uint8Array
	// [JUSTIFICATION] Imported Earth has no rock layer.
	rock?: Uint8Array
	// [JUSTIFICATION] Imported Earth has no landform markers.
	landformSites?: GenesisLandformSites
	rivers: Pick<
		GenesisRivers,
		"flow" | "drawn" | "drainTarget" | "lakeKind" | "waterLevel"
	>
}

// A river exactly as the globe draws it
export interface DrawnRiver {
	points: Vec3[]
	// Mean discharge at each point, in m3/s
	flows: number[]
	// The region each point belongs to
	regions: number[]
}

export interface SurveyParams {
	world: LocalTerrainWorld
	rivers: DrawnRiver[]
}

// Everything the local ground is made from, as plain arrays that any worker can be handed
export interface LocalSurvey {
	seed: number
	lattice: LatticeSpec
	topKm: number
	cells: GroundCells
	waterways: Waterways
}

export type WindowStage = "wide" | "close"

export interface WindowId {
	stage: WindowStage
	face: number
	column: number
	row: number
}

export interface TerrainWindow {
	id: WindowId
	grid: GridSpec
	heights: Float32Array
	// Natural logarithm of the ground that drains through each point, in km2
	drainage: Float32Array
	// Lift in km a round that holds the ground to the globe's height; empty in a close window
	push: Float32Array
}

export interface AreaRequest {
	center: Vec3
	// Lattice steps across, a multiple of 8
	size: number
}

export interface AreaPlan {
	wide: WindowId[]
	close: WindowId[]
}

export interface LocalStream {
	// Pairs of area coordinates
	points: Float32Array
	// Width in km at each point
	widths: Float32Array
}

export interface LocalArea {
	grid: GridSpec
	spacingKm: number
	heights: Float32Array
	// Every eighth point: above 0 on a lake, and the level of the lake there
	lake: Float32Array
	lakeLevel: Float32Array
	rivers: LocalStream[]
	streams: LocalStream[]
}

// The ground around an area, four times coarser and without its small streams
export interface LocalSurroundings {
	grid: GridSpec
	heights: Float32Array
	// Every other point: above 0 on a lake, and the level of the lake there
	lake: Float32Array
	lakeLevel: Float32Array
	// Above 0 on land, below 0 out at sea, at the same points as the lakes
	inland: Float32Array
	rivers: LocalStream[]
}

export interface LocalTerrainMaker {
	place: (request: AreaRequest) => GridSpec
	plan: (grid: GridSpec) => AreaPlan
	window: (id: WindowId) => TerrainWindow
	keep: (window: TerrainWindow) => void
	area: (grid: GridSpec) => LocalArea
	surroundings: (grid: GridSpec) => LocalSurroundings
}
