import type { GridSpec } from "@/model/geography/terrain/local-terrain/lattice/types"
import type { SerializedGenesisWorld } from "@/model/worker-protocol/types"

export interface CoverParams {
	world: SerializedGenesisWorld
	grid: GridSpec
}

// What covers the ground, blended between the globe's cells. Four numbers a point, ready for a texture
export interface GroundCover {
	side: number
	// Lattice steps between two points
	stride: number
	// Colour of the ground from space, and the share of it under trees
	plants: Float32Array
	// Colour of the bare rock, and how sandy it is
	rock: Float32Array
	// Warmest and coldest month in degrees Celsius at sea level, yearly rain in mm, and 1
	climate: Float32Array
}
