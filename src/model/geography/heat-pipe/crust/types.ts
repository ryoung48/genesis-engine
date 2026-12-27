import type { HeatPipeGround } from "@/model/geography/heat-pipe/ground/types"
import type { SimSpace } from "@/model/geography/tectonics/sim-mesh/types"
import type { WorldSample } from "@/model/geography/tectonics/world-sample/types"

export interface BuildHeatPipeCrustParams {
	space: SimSpace
	seed: number
	sample: WorldSample
	ground: HeatPipeGround
}
