import type { Uplands } from "@/model/geography/drip-plume/uplands/types"
import type { CrustRaster } from "@/model/geography/tectonics/crust/types"
import type { SimSpace } from "@/model/geography/tectonics/sim-mesh/types"
import type { WorldSample } from "@/model/geography/tectonics/world-sample/types"

export interface BuildDripCrustParams {
	space: SimSpace
	seed: number
	sample: WorldSample
	uplands: Uplands
}

export interface RecordDripCrustParams {
	crust: CrustRaster
	land: Uint8Array
}
