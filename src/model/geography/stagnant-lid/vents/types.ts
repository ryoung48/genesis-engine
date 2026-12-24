import type { Bulge } from "@/model/geography/stagnant-lid/bulges/types"
import type { SimSpace } from "@/model/geography/tectonics/sim-mesh/types"

export interface StagnantVentsParams {
	space: SimSpace
	seed: number
	bulges: Bulge[]
}
