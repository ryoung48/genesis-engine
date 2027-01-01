import type { Run } from "@/ui/genesis/renderer/settlement-sprawl/layout/circuit/types"
import type {
	TownPath,
	TownPoint,
} from "@/ui/genesis/renderer/settlement-sprawl/layout/plane/types"
import type { Plan } from "@/ui/genesis/renderer/settlement-sprawl/layout/types"

export interface FrontParams {
	plan: Plan
	run: Run
}

export interface WaterfrontParams extends FrontParams {
	/** Where a road comes in over the water, if one does. */
	toward: TownPoint | null
}

/** The water's edge along one side of a town. */
export interface Bank {
	path: TownPath
	/** Way out over the water from each place of the path. */
	out: TownPoint[]
}

export interface BankParams {
	plan: Plan
	bank: Bank
}

export interface CrossingParams extends BankParams {
	toward: TownPoint
}

export interface Crossing {
	from: TownPoint
	to: TownPoint
}

/** A place at the end of a jetty for a boat to lie. */
export interface Berth {
	end: TownPoint
	heading: TownPoint
	side: 1 | -1
}

export interface MooringParams {
	plan: Plan
	kind: "ship" | "skiff"
	foot: TownPoint
	size: number
}
