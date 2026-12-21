import type { AuthorityKind } from "@/model/starreach/tables/types"
import type { ExplainLine } from "@/model/starreach/modifiers/types"
import type { FillResult } from "@/model/starreach/economy/types"
import type { Colony, PopGroup } from "@/model/starreach/colonies/types"
import type { GameState } from "@/model/starreach/state/types"

export type StabilityReport = {
	amenities: number
	use: number
	ratio: number
	happiness: number
	value: number
	groupHappiness: number[]
	crime: number
	enforcerCut: number
}

export type ColonyStabilityParams = {
	state: GameState
	colony: Colony
}

export type AmenityLinesParams = {
	groupMods: GroupMods[]
	state: GameState
	colony: Colony
	filled: Record<string, number[]>
	unemployed: number
	flat: ExplainLine[]
	kind: AuthorityKind
}

export type AmenityUsersParams = {
	group: PopGroup
	unemployed: number
}

export type AmenityTermParams = {
	ratio: number
}

export type HappinessTermParams = {
	happiness: number
}

export type OutputParams = {
	stability: number
}

export type PowerCategory = "ruler" | "specialist" | "worker" | "civilian"

export type GroupMods = Record<string, number | undefined>

export type PowerOfParams = {
	mods: GroupMods
	category: PowerCategory
}

export type GroupWeightsParams = {
	filled: Record<string, number[]>
	unemployed: number[]
	group: number
	mods: GroupMods
}

export type CategoryHappinessParams = {
	shared: number
	mods: GroupMods
	category: PowerCategory
}

export type CategoryShareParams = {
	filled: Record<string, number[]>
	unemployed: number[]
	group: number
	count: number
	category: PowerCategory
}

export type HousingTermParams = {
	housing: number
	used: number
}

export type Evaluation = {
	filled: Record<string, number[]>
	lines: ExplainLine[]
	supply: number
	use: number
	ratio: number
	unityDeficit: boolean
	gestalt: boolean
	housing: number
	moodTerm: number
	happiness: number
	groupHappiness: number[]
	groupMods: GroupMods[]
	unemployed: number[]
	pops: number
	power: number
	value: number
}

export type AccumulateLineParams = {
	totals: Map<string, number>
	source: string
	value: number
}

export type EvaluateParams = ColonyStabilityParams & {
	fill: FillResult
}
