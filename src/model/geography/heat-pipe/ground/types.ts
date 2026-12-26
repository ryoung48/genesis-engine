import type { Vent } from "@/model/geography/heat-pipe/hotspots/types"
import type { Land } from "@/model/geography/heat-pipe/lands/types"
import type {
	LakeField,
	LavaLake,
} from "@/model/geography/heat-pipe/lava-lakes/types"
import type { DomeForm } from "@/model/geography/lid/domes/types"
import type { LandShape } from "@/model/geography/lid/swells/types"
import type { Fold } from "@/model/geography/squishy-lid/folds/types"
import type { Track } from "@/model/geography/squishy-lid/tracks/types"
import type { SphereMesh } from "@/model/mesh/types"

export interface HeatPipeGroundParams extends LandShape {
	mesh: SphereMesh
	seed: number
	roughness: number
	maxElevKm: number
}

export interface HeatPipeGround {
	lands: Land[]
	owner: Int16Array
	inlandKm: Float32Array
	heightKm: Float32Array
	domeKm: Float32Array
	domeOf: Int16Array
	ridgeKm: Float32Array
	foldOf: Int16Array
	belts: Track[]
	domes: DomeForm[]
	folds: Fold[]
	lakes: LavaLake[]
	lava: LakeField
	vents: Vent[]
}
