import type { LatticeSpec } from "@/model/geography/terrain/local-terrain/lattice/types"
import type { LocalScenery } from "@/ui/genesis/local-terrain/client/types"

export interface FrameParams {
	spec: LatticeSpec
	scenery: LocalScenery
}

// Two numbers counted in lattice points from the corner of the surroundings, or in km east and north of the middle
export interface Flat {
	x: number
	y: number
}

// Where the scenery lies: how its slanted lattice turns into km east and north
export interface SceneFrame {
	// Lattice points across the surroundings and the area, and from one's corner to the other's
	across: number
	inner: number
	margin: number
	// Columns of the matrix from lattice points to km, then of its inverse
	toKm: [number, number, number, number]
	toPoints: [number, number, number, number]
	kmOf: (points: Flat) => Flat
	pointsOf: (km: Flat) => Flat
	// Height in km of what one would stand on or float on
	heightAt: (km: Flat) => number
	wetAt: (km: Flat) => boolean
}
