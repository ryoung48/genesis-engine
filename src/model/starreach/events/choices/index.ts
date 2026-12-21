import type {
	BestParams,
	ContactRouteParams,
	EthicWeightParams,
	Expected,
	ExpectedParams,
	OptionRef,
	RollOutcomeParams,
	WeightsParams,
} from "@/model/starreach/events/choices/types"
import { EVENT_REWARDS } from "@/model/starreach/events/rewards"
import { EVENT_TEMPLATES } from "@/model/starreach/events/templates"
import { PERSONALITY } from "@/model/starreach/diplomacy/relations/personality"
import { GOVERNMENT } from "@/model/starreach/government"
import { TABLES } from "@/model/starreach/tables"
import type { EventRewardSpec } from "@/model/starreach/tables/types"

const RULES = TABLES.eventRules()
const PATHS = TABLES.natives().contactPaths // M23
const CONSTANTS = RULES.constants[0]
const LEVEL_STEPS = EVENT_TEMPLATES.MAX_LEVEL - 1
const BRAVE = 1

function ethicWeight({ state, empire, option }: EthicWeightParams): number {
	const points = GOVERNMENT.ethicPoints({ government: state.governments[empire]! })
	let affinity = 0
	for (const [ethic, strength] of Object.entries(option.ethics)) affinity += strength * (points[ethic] ?? 0)
	return Math.max(CONSTANTS.ethicFloor, 1 + CONSTANTS.ethicStep * affinity)
}

function outcomeWeights({ option, level }: WeightsParams): number[] {
	return option.outcomes.map((outcome) => outcome.weight * (1 + (CONSTANTS.levelTierBonus * outcome.tier * (level - 1)) / LEVEL_STEPS))
}

function rollOutcome({ rng, option, level }: RollOutcomeParams): EventRewardSpec {
	const weights = outcomeWeights({ option, level })
	return option.outcomes[rng.weightedIndex({ length: weights.length, weightAt: (index) => weights[index]! })]!.reward
}

function expected({ option, level }: ExpectedParams): Expected {
	const weights = outcomeWeights({ option, level })
	const total = weights.reduce((sum, weight) => sum + weight, 0)
	const result: Expected = { gain: 0, loss: 0 }
	option.outcomes.forEach((outcome, index) => {
		const share = weights[index]! / total
		const value = EVENT_REWARDS.value({ spec: outcome.reward, level })
		if (value > 0) result.gain += share * value
		else result.loss -= share * value
	})
	return result
}

function score({ state, chain, option }: OptionRef): number {
	const story = option.outcomes[0]?.reward
	if (story?.kind === "story") return option.outcomes[0]!.weight
	const level = EVENT_TEMPLATES.effectiveLevel({ chain })
	const { gain, loss } = expected({ option, level })
	const careful = PERSONALITY.of({ state, empire: chain.empire }).bravery < BRAVE
	const net = gain - (careful ? CONSTANTS.riskAverseLossMult : 1) * loss
	const weight = ethicWeight({ state, empire: chain.empire, option })
	return net >= 0 ? net * weight : net / weight
}

function best({ state, chain }: BestParams): number {
	const { options } = EVENT_TEMPLATES.stepOf({ chain })
	let top = 0
	let topScore = Number.NEGATIVE_INFINITY
	options.forEach((option, index) => {
		const value = score({ state, chain, option })
		if (value > topScore) {
			top = index
			topScore = value
		}
	})
	return top
}

function contactRoute({ state, chain, stance }: ContactRouteParams): string {
	if (stance === "hostile") return state.species[chain.empire]!.name === state.species[chain.other]!.name ? "hostile-same-species" : "hostile"
	if (state.species[chain.empire]!.name === state.species[chain.other]!.name) return "same-species"
	const kinds = [chain.empire, chain.other].map((empire) => state.empireTypes[empire]!.kind)
	if (kinds.every((kind) => kind === "machine")) return "both-machines"
	if (kinds.every((kind) => kind === "hive")) return "both-hive-minds"
	return stance === "friendly" ? "proactive" : "cautious"
}

function contactPath({ state, chain, stance }: ContactRouteParams): number[] {
	const route = contactRoute({ state, chain, stance })
	return [...PATHS.find((row) => row.id === route)!.difficulties]
}

export const EVENT_CHOICES = { ethicWeight, outcomeWeights, rollOutcome, expected, score, best, contactRoute, contactPath }
