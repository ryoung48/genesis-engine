import type { Landmark } from "@/model/geography/terrain/local-terrain/landmarks/types"
import type {
	GridSpec,
	LatticeSpec,
} from "@/model/geography/terrain/local-terrain/lattice/types"
import type { SpatialBins } from "@/model/geography/terrain/local-terrain/spatial-bins/types"
import type { LocalTerrainWorld } from "@/model/geography/terrain/local-terrain/types"
import type { SimplexNoise } from "@/model/shared/math/simplex-noise"
import type { Vec3 } from "@/model/shared/math/vec3/types"

export interface GroundCells {
	xyz: Float32Array
	// 0 land, 1 sea, 2 lake
	water: Uint8Array
	// Distance between neighbouring cells, in globe radii
	spacing: number
	landKm: Float32Array
	seaKm: Float32Array
	lakeKm: Float32Array
	// Height of the hills a cell should hold, from valley floor to ridge
	reliefKm: Float32Array
	// Rain that runs off, in m3/s per km2
	runoff: Float32Array
	marks: Landmark[]
	bins: SpatialBins
}

export interface GroundNoise {
	shape: SimplexNoise
	coast: SimplexNoise
}

export interface GroundParams {
	cells: GroundCells
	noise: GroundNoise
	lattice: LatticeSpec
	// The window that will read the ground; its points need not lie on the coarser grid used here
	window: GridSpec
}

export interface Ground {
	grid: GridSpec
	// Lattice points between two points of this grid
	step: number
	targetKm: Float32Array
	// Slope of a stream that drains 1 km2
	steepness: Float32Array
	// 1 well inland, 0 on the shore, -1 out at sea
	inland: Float32Array
	// Above 0 on a lake
	lake: Float32Array
	lakeKm: Float32Array
	runoff: Float32Array
}

export interface CellsOfParams {
	world: LocalTerrainWorld
}

export interface GroundPoint {
	targetKm: number
	steepness: number
	inland: number
	lake: number
	lakeKm: number
	runoff: number
}

export interface ReadParams {
	cells: GroundCells
	noise: GroundNoise
	near: number[]
	x: number
	y: number
	z: number
	// Written over, so that a window's worth of points makes no garbage
	out: GroundPoint
}

export interface SpotAtParams {
	cells: GroundCells
	noise: GroundNoise
	point: Vec3
}

export interface GroundSpot extends GroundPoint {
	floorKm: number
}
