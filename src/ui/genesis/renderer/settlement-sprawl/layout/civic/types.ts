import type { Yard } from "@/ui/genesis/renderer/settlement-sprawl/layout/blocks/types"
import type { TownPath } from "@/ui/genesis/renderer/settlement-sprawl/layout/plane/types"
import type {
	CivicKind,
	Plan,
	PlannedHouse,
} from "@/ui/genesis/renderer/settlement-sprawl/layout/types"
import type { SettlementStyle } from "@/ui/genesis/shared/settlement-styles/types"

/** How one kind of public building is shared out among the cities. */
export interface CivicRule {
	kind: Exclude<CivicKind, "shipyard">
	size: number
	/** How far out it stands, from 0 at the market to 1 at the edge. */
	out: number
	/** Radius from which a town may have one, in house widths. */
	from: number
	/** Chance that a town of any style wants one, and of those known for them. */
	usual: number
	known: Partial<Record<SettlementStyle, number>>
}

export type CivicChoice = Pick<CivicRule, "kind" | "size" | "out">

export interface LaunchParams {
	plan: Plan
	yards: readonly Yard[]
}

export interface MakeWayParams {
	plan: Plan
	slip: TownPath
}

export interface Shipyard extends PlannedHouse {
	kind: "shipyard"
}
