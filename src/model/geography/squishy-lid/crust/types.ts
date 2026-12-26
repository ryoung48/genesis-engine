import type { SquishyGround } from "@/model/geography/squishy-lid/ground/types"
import type { CrustRaster } from "@/model/geography/tectonics/crust/types"
import type { SimSpace } from "@/model/geography/tectonics/sim-mesh/types"
import type { WorldSample } from "@/model/geography/tectonics/world-sample/types"

export interface BuildSquishyCrustParams {
	space: SimSpace
	seed: number
	sample: WorldSample
	ground: SquishyGround
}

export interface RecordSquishyCrustParams {
	crust: CrustRaster
	land: Uint8Array
}
