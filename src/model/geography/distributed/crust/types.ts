import type { DistributedGround } from "@/model/geography/distributed/ground/types"
import type { CrustRaster } from "@/model/geography/tectonics/crust/types"
import type { SimSpace } from "@/model/geography/tectonics/sim-mesh/types"
import type { WorldSample } from "@/model/geography/tectonics/world-sample/types"

export interface BuildDistributedCrustParams {
	space: SimSpace
	seed: number
	sample: WorldSample
	ground: DistributedGround
}

export interface RecordDistributedCrustParams {
	crust: CrustRaster
	land: Uint8Array
}
