import type { DISTRIBUTED_CONFIG } from "@/model/geography/distributed/distributed-config"
import type { DistributedGround } from "@/model/geography/distributed/ground/types"
import type { CrustRaster } from "@/model/geography/tectonics/crust/types"
import type { SimSpace } from "@/model/geography/tectonics/sim-mesh/types"
import type { WorldSample } from "@/model/geography/tectonics/world-sample/types"

type Numbers<Shape> = {
	readonly [Key in keyof Shape]: Shape[Key] extends number
		? number
		: readonly [number, number]
}

export type CrustShape = Numbers<typeof DISTRIBUTED_CONFIG.crust>

export interface BuildDistributedCrustParams {
	space: SimSpace
	seed: number
	sample: WorldSample
	ground: Pick<
		DistributedGround,
		| "inlandKm"
		| "heightKm"
		| "liftKm"
		| "arcKm"
		| "swellKm"
		| "stretched"
		| "ranges"
		| "rangeOf"
	>
	shape: CrustShape
}

export interface RecordDistributedCrustParams {
	crust: CrustRaster
	land: Uint8Array
	shape: CrustShape
}
