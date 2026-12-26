import type { SimSpace } from "@/model/geography/tectonics/sim-mesh/types"
import type { VolcanoKind } from "@/model/geography/terrain/volcano-edifices/types"
import type { Vec3 } from "@/model/shared/math/vec3/types"

export interface EpisodicVent {
	at: Vec3
	strike: Vec3 | null
	kind: VolcanoKind
}

export interface EpisodicSitesParams {
	space: SimSpace
	seed: number
	vents: EpisodicVent[]
}
