import type {
	HeritageGraph,
	PeopledWorld,
} from "@/ui/genesis/shared/settlement-styles/heritage-graph/types"
import type { SettlementStyle } from "@/ui/genesis/shared/settlement-styles/types"

/** A way of living or of being ruled that sways how a people builds. */
export type Custom = "herding" | "tribal" | "theocracy" | "republic"

export interface LeanRule {
	custom: Custom
	/** What such a people turns to, where the climate is at home for it. */
	styles: readonly SettlementStyle[]
	/** Chance that a heritage which wholly shares the custom turns to them. */
	chance: number
}

/** The people of one heritage, and how many of them share each custom. */
export type HeritageCustoms = Record<Custom, number> & { people: number }

export interface CustomsParams {
	world: PeopledWorld
}

export interface LeanParams {
	world: PeopledWorld
	graph: HeritageGraph
	styles: readonly SettlementStyle[]
	/** Region of neighbouring heritages that each heritage belongs to. */
	regions: readonly number[]
}

export interface ShareParams {
	custom: Custom
	tally: HeritageCustoms
}
