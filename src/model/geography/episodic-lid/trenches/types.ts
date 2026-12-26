import type { Margin } from "@/model/geography/episodic-lid/margins/types"
import type { SphereMesh } from "@/model/mesh/types"

export interface TrenchParams {
	mesh: SphereMesh
	seed: number
	margins: Margin[]
}
