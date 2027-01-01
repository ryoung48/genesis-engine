import type { Hill } from "@/ui/genesis/renderer/settlement-sprawl/layout/hill/types"
import type { TownPoint } from "@/ui/genesis/renderer/settlement-sprawl/layout/plane/types"
import type { SeatParams } from "@/ui/genesis/renderer/settlement-sprawl/layout/seats/types"
import type {
	HouseKind,
	Plan,
} from "@/ui/genesis/renderer/settlement-sprawl/layout/types"

export interface CrownParams {
	plan: Plan
	hill: Hill
}

export interface StandParams extends SeatParams {
	kind: HouseKind
	size: number
	/** Smallest size worth drawing, where room is short. */
	least: number
}

export interface ApproachParams {
	plan: Plan
	foot: TownPoint
}
