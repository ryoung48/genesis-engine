import type { Route } from "@/model/society/infrastructure/transport/types"
import type { SerializedGenesisWorld } from "@/model/worker-protocol/types"
export interface RoadDisplayParams {
	world: SerializedGenesisWorld
	routes: Route[]
	urbanPopulation: Float32Array
	visible: boolean
}
