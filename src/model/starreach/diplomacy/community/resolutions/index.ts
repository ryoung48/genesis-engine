import { CONDITIONS } from "@/model/starreach/conditions"
import type { EmpireContext } from "@/model/starreach/conditions/types"
import { COMMUNITY_SCOPES } from "@/model/starreach/diplomacy/community/scopes"
import type { EmpireRef } from "@/model/starreach/diplomacy/community/types"
import type { PickRef, AvailableRef, CategoryRef, WeightInRef, InterpolateRef, OpinionFactorRef, OptionRef, ReactionRef, ResolutionRef, ScoreRef, SeatRef, Stance, StanceRef, TargetFactorRef, AvailRef } from "@/model/starreach/diplomacy/community/resolutions/types"
import { TARGETS } from "@/model/starreach/diplomacy/community/targets"
import { OPINION } from "@/model/starreach/diplomacy/relations/opinion"
import { TABLES } from "@/model/starreach/tables"
import type { ResolutionRow } from "@/model/starreach/tables/types"

const TABLE = TABLES.community()
const CONSTANTS = TABLE.constants[0]
const DIPLOMACY = TABLES.diplomacy().constants[0]
const ROWS = new Map<string, ResolutionRow>(TABLE.resolutions.map((row) => [row.id, row]))
const FACTION_REACTION_RATIO = 2
const NEUTRAL_OPINION = 0

function row({ id }: ReactionRef): ResolutionRow | undefined {
	return ROWS.get(id)
}

function all(): ResolutionRow[] {
	return TABLE.resolutions
}

function isActive({ state, id }: ResolutionRef): boolean {
	return state.community.active.some((entry) => entry.id === id)
}

function context({ state, empire }: EmpireRef): EmpireContext {
	return COMMUNITY_SCOPES.own({ state, empire })
}

function contextFor({ state, empire, target }: SeatRef): EmpireContext {
	return target === TARGETS.NO_TARGET ? context({ state, empire }) : COMMUNITY_SCOPES.pair({ state, empire, target })
}

function categoryReady({ state, category }: CategoryRef): boolean {
	const last = state.community.categoryUses.find((use) => use.category === category)
	return last === undefined || state.day - last.day >= CONSTANTS.categoryVoteCooldown
}

function availableIn({ state, row: found, context: ctx }: AvailableRef): boolean {
	if (!found.repeal && isActive({ state, id: found.id })) return false
	return CONDITIONS.evaluate({ predicate: found.potential, context: ctx }) && CONDITIONS.evaluate({ predicate: found.allow, context: ctx })
}

function available({ state, empire, id }: AvailRef): boolean {
	const found = ROWS.get(id)
	return found !== undefined && availableIn({ state, row: found, context: context({ state, empire }) })
}

function weightIn({ row: found, context: ctx }: WeightInRef): number {
	return CONDITIONS.weight({ weight: found.weight, context: ctx })
}

function weightOf({ state, empire, id, target }: SeatRef): number {
	return weightIn({ row: ROWS.get(id)!, context: contextFor({ state, empire, id, target }) })
}

function interpolate({ opinion, low, high, base }: InterpolateRef): number {
	if (opinion >= NEUTRAL_OPINION) return base + (high - base) * Math.min(1, opinion / DIPLOMACY.opinionExcellent)
	return base - (base - low) * Math.min(1, opinion / DIPLOMACY.opinionTerrible)
}

function opinionFactor({ state, holder, target }: OpinionFactorRef): number {
	if (holder === target) return CONSTANTS.resolutionProposerOpinionBaseFactor
	return interpolate({
		opinion: OPINION.of({ state, holder, target }),
		low: CONSTANTS.resolutionProposerOpinionMinFactor,
		high: CONSTANTS.resolutionProposerOpinionMaxFactor,
		base: CONSTANTS.resolutionProposerOpinionBaseFactor,
	})
}

function targetFactor({ state, empire, target, harmful }: TargetFactorRef): number {
	if (target === TARGETS.NO_TARGET || target === empire) return 1
	const opinion = OPINION.of({ state, holder: empire, target })
	return interpolate({ opinion: harmful ? -opinion : opinion, low: CONSTANTS.resolutionTargetOpinionMinFactor, high: CONSTANTS.resolutionTargetOpinionMaxFactor, base: CONSTANTS.resolutionTargetOpinionBaseFactor })
}

function score({ state, empire, proposer, id, target }: ScoreRef): number {
	const found = ROWS.get(id)!
	return weightOf({ state, empire, id, target }) * opinionFactor({ state, holder: empire, target: proposer }) * targetFactor({ state, empire, target, harmful: found.harmful })
}

function stance({ score: value }: StanceRef): Stance {
	if (value >= CONSTANTS.resolutionVoteSupportThreshold) return "support"
	return value >= CONSTANTS.resolutionVoteAbstainThreshold ? "abstain" : "oppose"
}

function pickTarget({ state, empire, row: found }: PickRef): OptionRef | null {
	const options = TARGETS.candidates({ state, proposer: empire, rule: found.targetRule })
		.map((target) => ({ id: found.id, target, weight: score({ state, empire, proposer: empire, id: found.id, target }) }))
		.sort((a, b) => b.weight - a.weight || a.target - b.target)
	return options[0] ?? null
}

function proposable({ state, empire }: EmpireRef): OptionRef[] {
	const ctx = context({ state, empire })
	return TABLE.resolutions
		.filter((entry) => categoryReady({ state, category: entry.category }) && availableIn({ state, row: entry, context: ctx }))
		.map((entry) => pickTarget({ state, empire, row: entry }))
		.filter((option): option is OptionRef => option !== null)
}

function reactionFlags({ id }: ReactionRef): string[] {
	const found = ROWS.get(id)!
	const neutral = CONDITIONS.weight({ weight: found.weight, context: CONDITIONS.empire({}) })
	if (neutral <= 0) return []
	const flags: string[] = []
	for (const faction of TABLES.factions().factions) {
		const ratio = CONDITIONS.weight({ weight: found.weight, context: CONDITIONS.empire({ ethics: [faction.ethic] }) }) / neutral
		if (ratio >= FACTION_REACTION_RATIO) flags.push(`pro-${faction.id}`)
		else if (ratio <= 1 / FACTION_REACTION_RATIO) flags.push(`anti-${faction.id}`)
	}
	return flags
}

const REACTIONS = new Map<string, string[]>(TABLE.resolutions.map((entry) => [entry.id, reactionFlags({ id: entry.id })]))

function reactions({ id }: ReactionRef): string[] {
	return REACTIONS.get(id) ?? []
}

export const RESOLUTIONS = { pickTarget, row, all, isActive, categoryReady, available, weightOf, opinionFactor, score, stance, proposable, reactions }
