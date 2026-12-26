import type { EarlyGround } from "@/model/geography/early-plates/ground/types"
import type { SimSpace } from "@/model/geography/tectonics/sim-mesh/types"
import type { WorldSample } from "@/model/geography/tectonics/world-sample/types"

export interface BuildEarlyCrustParams {
	space: SimSpace
	seed: number
	sample: WorldSample
	ground: EarlyGround
}

export interface DateBeltsParams {
	seed: number
	ground: Pick<EarlyGround, "ranges" | "collisions">
}

export interface BeltSpan {
	startMyr: number
	lastMyr: number
}
