import type { Vent } from "@/model/geography/deformable-lid/vents/types"
import type { SeaLine } from "@/model/geography/sluggish-lid/lines/types"
import type { SphereMesh } from "@/model/mesh/types"
import type { Vec3 } from "@/model/shared/math/vec3/types"

export interface PlanTrailsParams {
	mesh: SphereMesh
	seed: number
	inlandKm: Float32Array
	ridges: SeaLine[]
}

export interface Trails {
	shoals: Vent[]
	vents: Vec3[]
}
