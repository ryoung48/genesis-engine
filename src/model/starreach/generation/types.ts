import type { HyperlaneGraph } from "@/model/starreach/generation/hyperlanes/types"
import type {
	GalaxyShapeId,
	SystemPositions,
} from "@/model/starreach/generation/placement/types"
import type { GameState } from "@/model/starreach/state/types"
import type { SpeciesArchetype } from "@/model/starreach/tables/types"

export type ForcedEmpire = {
	empire: number
	archetype: SpeciesArchetype
	ethicWeights: Record<string, number>
	authority: string
	civic: string
	// [JUSTIFICATION] only the Unplugged harness forces an origin the AI never rolls (its AI weight is 0); every other forced empire rolls its origin.
	origin?: string
}

export type CreateParams = {
	seed: string
	shape: GalaxyShapeId
	// [JUSTIFICATION] only soak and test setups force empires; the game rolls every empire.
	forced?: ForcedEmpire[]
	// [JUSTIFICATION] only tests and the actor run bring the mid-game and end-game start years forward; the game uses the file defaults.
	eras?: { midGameStart: number; endGameStart: number }
	// [JUSTIFICATION] only tests bring the victory year forward; the game uses the file default.
	victoryYears?: number
}

export type GalaxyLayout = Pick<
	GameState["galaxy"],
	| "shape"
	| "systemCount"
	| "radius"
	| "positions"
	| "laneCount"
	| "lanes"
	| "laneAdjOffset"
	| "laneAdjList"
	| "partitionOf"
	| "homes"
>

export type LayoutResult = {
	galaxy: GalaxyLayout
	positions: SystemPositions
	graph: HyperlaneGraph
	fixed: FixedSystem[] // M25
}

import type { FixedSystem } from "@/model/starreach/generation/special/cluster/types" // M25

export type RollEmpiresParams = {
	state: GameState
	count: number
	forced: readonly ForcedEmpire[]
}
