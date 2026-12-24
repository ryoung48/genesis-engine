import type { DeformableGround } from "@/model/geography/deformable-lid/ground/types"
import type { CrustRaster } from "@/model/geography/tectonics/crust/types"
import type { SimSpace } from "@/model/geography/tectonics/sim-mesh/types"
import type { WorldSample } from "@/model/geography/tectonics/world-sample/types"

export interface BuildDeformableCrustParams {
	space: SimSpace
	seed: number
	sample: WorldSample
	ground: DeformableGround
}

export interface RecordDeformableCrustParams {
	crust: CrustRaster
	land: Uint8Array
}
