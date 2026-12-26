import type { EpisodicGround } from "@/model/geography/episodic-lid/ground/types"
import type { CrustRaster } from "@/model/geography/tectonics/crust/types"
import type { SimSpace } from "@/model/geography/tectonics/sim-mesh/types"
import type { WorldSample } from "@/model/geography/tectonics/world-sample/types"

export interface BuildEpisodicCrustParams {
	space: SimSpace
	seed: number
	sample: WorldSample
	ground: EpisodicGround
}

export interface RecordEpisodicCrustParams {
	crust: CrustRaster
	land: Uint8Array
}
