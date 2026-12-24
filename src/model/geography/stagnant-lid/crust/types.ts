import type { CrackPoint } from "@/model/geography/stagnant-lid/cracks/types"
import type { Ground } from "@/model/geography/stagnant-lid/ground/types"
import type { CrustRaster } from "@/model/geography/tectonics/crust/types"
import type { SimSpace } from "@/model/geography/tectonics/sim-mesh/types"
import type { WorldSample } from "@/model/geography/tectonics/world-sample/types"

export interface BuildStagnantCrustParams {
	space: SimSpace
	seed: number
	sample: WorldSample
	ground: Ground
	cracks: CrackPoint[]
}

export interface RecordStagnantCrustParams {
	crust: CrustRaster
	land: Uint8Array
}
