import type { LandShape } from "@/model/geography/lid/swells/types"
import type { Corona } from "@/model/geography/squishy-lid/coronae/types"
import type { Fold } from "@/model/geography/squishy-lid/folds/types"
import type { Rift, RiftVent } from "@/model/geography/squishy-lid/rifts/types"
import type { Grain } from "@/model/geography/squishy-lid/tracks/types"
import type { SphereMesh } from "@/model/mesh/types"

export interface SquishyGroundParams extends LandShape {
	mesh: SphereMesh
	seed: number
	roughness: number
	maxElevKm: number
}

export interface SquishyGround {
	inlandKm: Float32Array
	heightKm: Float32Array
	liftKm: Float32Array
	foldOf: Int16Array
	folds: Fold[]
	rifts: Rift[]
	riftVents: RiftVent[]
	coronae: Corona[]
	gulfKm: Float32Array
}

export interface SwellVentsParams {
	mesh: SphereMesh
	inlandKm: Float32Array
	heightKm: Float32Array
	liftKm: Float32Array
	vents: RiftVent[]
	grain: Grain
	tall: number
}

export interface SettleParams {
	field: Float32Array
	coverage: number
}
