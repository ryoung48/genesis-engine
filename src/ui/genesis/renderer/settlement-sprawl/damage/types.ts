import type { WarDamage } from "@/model/history/record/war-damage/types"
import type { Vec3 } from "@/model/shared/math/vec3/types"
import type {
	House,
	Spot,
	Way,
} from "@/ui/genesis/renderer/settlement-sprawl/layout/types"

export interface WreckParams {
	damage: WarDamage
	houses: readonly House[]
	ways: readonly Way[]
	/** Tells which of one place's buildings burn. */
	seed: number
}

export interface Wreckage {
	houses: House[]
	ways: Way[]
}

export interface BetweenParams {
	from: Spot
	to: Spot
	share: number
}

export interface BreachParams {
	ways: readonly Way[]
	/** How many places the wall falls in, rounded up. */
	count: number
	roll: (salt: number) => number
}

export interface Breached {
	ways: Way[]
	rubble: House[]
	/** Where the fallen stretches were. */
	holes: Vec3[]
}
