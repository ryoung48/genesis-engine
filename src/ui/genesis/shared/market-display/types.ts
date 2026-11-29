import type { SerializedGenesisWorld } from "@/model/worker-protocol/types"

export interface MarketNameParams {
	world: SerializedGenesisWorld
	provinceName: (province: number) => string
}
