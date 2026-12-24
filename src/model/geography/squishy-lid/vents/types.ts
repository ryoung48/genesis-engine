import type { SquishyGround } from "@/model/geography/squishy-lid/ground/types"
import type { SimSpace } from "@/model/geography/tectonics/sim-mesh/types"
import type { VolcanoKind } from "@/model/geography/terrain/volcano-edifices/types"
import type { Vec3 } from "@/model/shared/math/vec3/types"

export interface SquishyVentsParams {
	space: SimSpace
	seed: number
	ground: SquishyGround
}

export interface AddVentParams {
	at: Vec3
	kind: VolcanoKind
	strike: Vec3 | null
	sea: boolean
}
