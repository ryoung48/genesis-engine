import type { RidgeOnlyGround } from "@/model/geography/ridge-only/ground/types"
import type { CrustRaster } from "@/model/geography/tectonics/crust/types"
import type { SimSpace } from "@/model/geography/tectonics/sim-mesh/types"
import type { WorldSample } from "@/model/geography/tectonics/world-sample/types"

export interface BuildRidgeOnlyCrustParams {
	space: SimSpace
	sample: WorldSample
	ground: RidgeOnlyGround
}

export interface RecordRidgeOnlyCrustParams {
	crust: CrustRaster
	land: Uint8Array
}
