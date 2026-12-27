import type {
	HeritageGraph,
	HeritagePair,
} from "@/ui/genesis/shared/settlement-styles/heritage-graph/types"
import type { SettlementStyle } from "@/ui/genesis/shared/settlement-styles/types"

export interface GrowRegionsParams {
	graph: HeritageGraph
	seed: number
}

export interface GroupsParams {
	graph: HeritageGraph
	/** Whether two linked heritages belong together. */
	joins: (link: HeritagePair) => boolean
	/** Heritages to group. */
	members: Iterable<number>
}

export interface NeighbourStylesParams {
	graph: HeritageGraph
	members: readonly number[]
	styles: readonly (SettlementStyle | null)[]
}

/** How much a neighbour with the same, a related or an unrelated style counts for a style. */
export interface NeighbourPull {
	same: number
	related: number
	unrelated: number
}

export interface PickStyleParams extends NeighbourStylesParams {
	pull: NeighbourPull
	/** How often each style is in use; styles in use are less likely to be picked. */
	uses: ReadonlyMap<SettlementStyle, number>
	seed: number
}
