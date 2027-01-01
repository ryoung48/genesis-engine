import type { Vec3 } from "@/model/shared/math/vec3/types"
import type { SerializedGenesisWorld } from "@/model/worker-protocol/types"
import type { FrontierRealms } from "@/ui/genesis/shared/frontier-realms/types"

export interface RouteParams {
	world: SerializedGenesisWorld
	realms: FrontierRealms
}

export interface GreatWall {
	realm: number
	points: Vec3[]
	seed: number
}

export interface BorderEdge {
	ends: readonly [string, string]
	from: Vec3
	to: Vec3
	length: number
	threat: number
}

export interface Stretch {
	edges: readonly BorderEdge[]
	worth: number
}
