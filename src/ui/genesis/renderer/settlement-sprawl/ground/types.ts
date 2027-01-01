import type { Vec3 } from "@/model/shared/math/vec3/types"
import type {
	SerializedGenesisWorld,
	SerializedNetwork,
} from "@/model/worker-protocol/types"
import type { TownGround } from "@/ui/genesis/renderer/settlement-sprawl/layout/types"
import type { RiverData } from "@/ui/genesis/renderer/types"

export interface SprawlGround {
	world: SerializedGenesisWorld
	/** Houses keep out of these; null where no rivers are drawn. */
	rivers: RiverData | null
	/** The world's trade routes; null where none are drawn. */
	network: SerializedNetwork | null
}

export interface WaterStretch {
	/** The water runs from here. */
	from: Vec3
	to: Vec3
	/** Half the water's width, in radians. */
	half: number
}

export interface StretchDistanceParams {
	at: Vec3
	stretch: WaterStretch
}

export interface SurroundingsParams {
	at: Vec3
	/** Farthest that the town may ask about, in radians. */
	reach: number
}

export interface WalkParams {
	at: Vec3
	/** Region to walk from. */
	start: number
}

export type RiverFinder = (params: SurroundingsParams) => WaterStretch[]

export type Surveyor = (params: SurroundingsParams) => TownGround

export interface DrawnParams {
	region: number
	at: Vec3
}
