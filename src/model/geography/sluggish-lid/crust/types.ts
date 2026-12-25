import type { SluggishGround } from "@/model/geography/sluggish-lid/ground/types"
import type { CrustRaster } from "@/model/geography/tectonics/crust/types"
import type { SimSpace } from "@/model/geography/tectonics/sim-mesh/types"
import type { WorldSample } from "@/model/geography/tectonics/world-sample/types"

export interface BuildSluggishCrustParams {
	space: SimSpace
	seed: number
	sample: WorldSample
	ground: SluggishGround
}

export interface RecordSluggishCrustParams {
	crust: CrustRaster
	land: Uint8Array
}
