import type { FramedBody } from "@/model/geography/distributed/outline/types"
import type { Continent } from "@/model/geography/early-plates/continents/types"
import type { SphereMesh } from "@/model/mesh/types"

export interface FrameContinentsParams {
	mesh: SphereMesh
	seed: number
	continents: Continent[]
}

export interface FramedContinent extends FramedBody {
	body: Continent
}
