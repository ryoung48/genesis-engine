import type { Yard } from "@/ui/genesis/renderer/settlement-sprawl/layout/blocks/types"
import type { Hill } from "@/ui/genesis/renderer/settlement-sprawl/layout/hill/types"
import type { TownPoint } from "@/ui/genesis/renderer/settlement-sprawl/layout/plane/types"
import type {
	HouseKind,
	Plan,
} from "@/ui/genesis/renderer/settlement-sprawl/layout/types"

export interface QuarterMarketParams {
	plan: Plan
	yards: readonly Yard[]
}

export interface SeatParams extends QuarterMarketParams {
	/** How far out to look first, from 0 at the market to 1 at the edge. */
	out: number
}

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

export interface GroundsParams {
	foot: TownPoint
	size: number
}

export interface ApproachParams {
	plan: Plan
	foot: TownPoint
}

export interface Seat {
	at: TownPoint
	/** Distance to the nearest street, yard or edge. */
	room: number
}
