import type { SharedRng } from "@/model/shared/random/rng"

export type GalaxyShapeId =
	| "bar"
	| "cartwheel"
	| "elliptical"
	| "ring"
	| "spiral_2"
	| "spiral_3"
	| "spiral_4"
	| "spiral_6"
	| "spoked"
	| "starburst"

export interface ShapeSpacing {
	idealSqDistBetween: number
	minSqDistBetween: number
}

export interface ShapeArms {
	tightnessWinding: number
	width: number
	fuzz: number
	separation: number
}

export interface ShapeRing {
	width: number
	offset: number
}

export interface GalaxyShapeRow {
	id: GalaxyShapeId
	coreRadiusPerc: number
	numStarsCorePerc: number
	starsMinDist: number
	// [JUSTIFICATION] Elliptical and ring rows have no arms; the generated table omits the field there.
	numArms?: number
	countries: ShapeSpacing
	fallenEmpires: ShapeSpacing
	// [JUSTIFICATION] Elliptical and ring rows have no arms; the generated table omits the field there.
	arms?: ShapeArms
	// [JUSTIFICATION] Only ring and cartwheel rows carry a ring; the generated table omits it elsewhere.
	ring?: ShapeRing
}

export interface PlacementConfig {
	shape: GalaxyShapeRow
	radius: number
	systemCount: number
	relaxIterations: number
	dummyPoints: number
	maxHyperlaneDistance: number
}

export interface PlacementParams {
	config: PlacementConfig
	rng: SharedRng
}

export interface SystemPositions {
	x: Float64Array
	y: Float64Array
}

export interface Point {
	x: number
	y: number
}

export interface SampleParams {
	config: PlacementConfig
	rng: SharedRng
}

export interface ArmSampleParams {
	radius: number
	arms: ShapeArms
	numArms: number
	rng: SharedRng
}

export interface RingSampleParams {
	radius: number
	ring: ShapeRing
	rng: SharedRng
}

export interface SpatialGrid {
	cellSize: number
	cells: Map<number, number[]>
}

export interface GridQuery {
	grid: SpatialGrid
	x: number
	y: number
	minDist: number
	xs: ArrayLike<number>
	ys: ArrayLike<number>
	ignore: number
}

export interface GridInsert {
	grid: SpatialGrid
	index: number
	x: number
	y: number
}

export interface EmptyCoreParams {
	config: PlacementConfig
	x: number
	y: number
}

export interface RelaxParams {
	positions: SystemPositions
	config: PlacementConfig
}

export interface ReattachParams {
	positions: SystemPositions
	config: PlacementConfig
	rng: SharedRng
}

export interface LinkedParams {
	xs: ArrayLike<number>
	ys: ArrayLike<number>
	count: number
	x: number
	y: number
	linkDist: number
}

export interface MainComponentParams {
	positions: SystemPositions
	linkDist: number
}
