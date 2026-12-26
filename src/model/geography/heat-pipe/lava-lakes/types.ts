import type { Vent } from "@/model/geography/heat-pipe/hotspots/types"
import type { Land } from "@/model/geography/heat-pipe/lands/types"
import type { WaveField } from "@/model/geography/lid/swells/types"
import type { Fold } from "@/model/geography/squishy-lid/folds/types"
import type { Track } from "@/model/geography/squishy-lid/tracks/types"
import type { SphereMesh } from "@/model/mesh/types"
import type { Vec3 } from "@/model/shared/math/vec3/types"

export interface LavaLake {
	track: Track
	halfKm: number[]
}

export interface PlanLakesParams {
	mesh: SphereMesh
	seed: number
	inlandKm: Float32Array
	owner: Int16Array
	lands: Land[]
	beltGapKm: Float32Array
	ventsAt: Vec3[]
	lanes: number
}

export interface PlannedLakes {
	lakes: LavaLake[]
	rims: Fold[]
	vents: Vent[]
}

export interface LakeRimsParams {
	rng: () => number
	lake: LavaLake
	lanes: number
	inlandAt: (at: Vec3) => number
}

export interface LakeFieldParams {
	mesh: SphereMesh
	lakes: LavaLake[]
	edge: WaveField
}

export interface LakeField {
	lakeOf: Int8Array
	core: Float32Array
}

export interface PoolParams extends LakeField {
	heightKm: Float32Array
	lakes: LavaLake[]
}
