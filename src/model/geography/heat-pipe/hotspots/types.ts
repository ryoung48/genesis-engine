import type { Extra } from "@/model/geography/distributed/outline/types"
import type { Land } from "@/model/geography/heat-pipe/lands/types"
import type { DomeForm } from "@/model/geography/lid/domes/types"
import type { WaveField } from "@/model/geography/lid/swells/types"
import type { SphereMesh } from "@/model/mesh/types"
import type { Vec3 } from "@/model/shared/math/vec3/types"

export type VentKind = "landHotspot" | "hotspot" | "drowned" | "lake"

export interface Vent {
	at: Vec3
	kind: VentKind
}

export interface Isle {
	at: Vec3
	axis: Vec3
	stretch: number
	radiusKm: number
	drowned: boolean
	peakKm: number
	vent: boolean
}

export interface PlaceIslesParams {
	mesh: SphereMesh
	seed: number
	inlandKm: Float32Array
	landCoverage: number
	capes: Vec3[]
}

export interface IsleFieldParams {
	mesh: SphereMesh
	isles: Isle[]
	edge: WaveField
}

export type IsleField = Extra

export interface PlaceDomesParams {
	mesh: SphereMesh
	seed: number
	inlandKm: Float32Array
	owner: Int16Array
	lands: Land[]
	beltGapKm: Float32Array
	taken: Vec3[]
}

export interface GroupSizeParams {
	range: readonly [number, number]
	share: number
}

export interface PlacedDomes {
	domes: DomeForm[]
	vents: Vent[]
}
