import type { SharedRng } from "@/model/shared/random/rng"
import type { DepositTable } from "@/model/starreach/generation/deposits/types"
import type { SystemContents } from "@/model/starreach/generation/systems/types"

export type FeatureTable = {
	features: string[][]
}

export type RollFeaturesParams = {
	contents: SystemContents
	deposits: DepositTable
	rng: SharedRng
}

export type RollBodyFeaturesParams = {
	contents: SystemContents
	deposits: DepositTable
	body: number
	rng: SharedRng
}

export type CandidatesParams = {
	contents: SystemContents
	body: number
}

export type StartCandidate = {
	classes: readonly string[]
	feature: string
	weight: number
}

export type StartCandidateParams = RollBodyFeaturesParams & {
	held: readonly string[]
}
