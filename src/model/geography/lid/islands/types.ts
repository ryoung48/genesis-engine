import type { WaveField } from "@/model/geography/lid/swells/types"
import type { SphereMesh } from "@/model/mesh/types"
import type { Vec3 } from "@/model/shared/math/vec3/types"

type Range = readonly [number, number]

export interface IslandShape {
	count: Range
	radiusKm: Range
	smallPower: number
	landShare: number
	clearKm: number
	gapKm: number
	tries: number
	shelfReach: number
	edgeShare: number
}

export interface Island {
	at: Vec3
	radiusKm: number
}

export interface PlaceIslandsParams {
	mesh: SphereMesh
	seed: number
	inlandKm: Float32Array
	landCoverage: number
	shape: Omit<IslandShape, "shelfReach" | "edgeShare">
}

export interface IslandShoreParams {
	mesh: SphereMesh
	islands: Island[]
	edge: WaveField
	shape: IslandShape
	shelfReachKm: number
}
