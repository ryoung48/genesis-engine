import type { WarDamage } from "@/model/history/record/war-damage/types"
import type {
	House,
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
