import type {
	Corona,
	RingField,
} from "@/model/geography/deformable-lid/coronae/types"
import type { SimSpace } from "@/model/geography/tectonics/sim-mesh/types"
import type { VolcanoKind } from "@/model/geography/terrain/volcano-edifices/types"
import type { SphereMesh } from "@/model/mesh/types"
import type { Vec3 } from "@/model/shared/math/vec3/types"

export interface Shoal {
	along: Vec3
	longKm: number
	wideKm: number
	topKm: number
	curve: number
}

export interface Vent {
	at: Vec3
	region: number
	kind: VolcanoKind
	shoal: Shoal | null
}

export interface PlanVentsParams {
	mesh: SphereMesh
	seed: number
	inlandKm: Float32Array
	crest: Float32Array
	heading: Float32Array
	rings: RingField
	coronae: Corona[]
}

export interface RaiseShoalsParams {
	mesh: SphereMesh
	vents: Vent[]
	streak: Float32Array
	heightKm: Float32Array
}

export interface VentSitesParams {
	space: SimSpace
	seed: number
	vents: Vent[]
}

export interface ScatterParams {
	wanted: number
	apartKm: number
	allowed: (region: number) => boolean
	merit: (region: number) => number
}

export interface AddVentParams {
	at: Vec3
	size: number
}
