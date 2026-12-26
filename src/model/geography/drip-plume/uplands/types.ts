import type { DomeForm, RaisedDomes } from "@/model/geography/lid/domes/types"
import type { Island } from "@/model/geography/lid/islands/types"
import type { LandShape } from "@/model/geography/lid/swells/types"
import type { SphereMesh } from "@/model/mesh/types"

export interface UplandsParams extends LandShape {
	mesh: SphereMesh
	seed: number
	roughness: number
	maxElevKm: number
}

export interface Dome extends DomeForm {
	island: boolean
}

export interface PlaceDomesParams {
	mesh: SphereMesh
	seed: number
	inlandKm: Float32Array
	landCoverage: number
	landDistribution: number
	islands: Island[]
}

export interface Uplands extends RaisedDomes {
	inlandKm: Float32Array
	heightKm: Float32Array
	domes: Dome[]
}
