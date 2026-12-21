import { ATTITUDES } from "@/model/starreach/diplomacy/attitudes"
import { RELATIONS } from "@/model/starreach/diplomacy/relations"
import { OPINION } from "@/model/starreach/diplomacy/relations/opinion"
import { PERSONALITY } from "@/model/starreach/diplomacy/relations/personality"
import type { AlliedRef, Chances, ChancesRef, PairRef, PeacefulRef, Priority, PriorityRef, RollRef } from "@/model/starreach/ai/diplomacy/priority/types"
import { STATE } from "@/model/starreach/state"
import { TABLES } from "@/model/starreach/tables"

const C = TABLES.diplomacy().constants[0]
const CODES: readonly Priority[] = ["none", "friend", "rival", "neutral"]
const EXPANDERS = ["conqueror", "subjugator", "liberator"]
const DAYS_PER_MONTH = 30
const MONTHS_PER_YEAR = 12

function of({ state, holder, target }: PairRef): Priority {
	return CODES[state.relations.priority[RELATIONS.index({ state, holder, target })]!]!
}

function set({ state, holder, target, priority }: PriorityRef): void {
	const slot = RELATIONS.index({ state, holder, target })
	state.relations.priority[slot] = CODES.indexOf(priority)
	state.relations.priorityDay[slot] = state.day
}

function rivaledBy({ state, holder, target }: PairRef): boolean {
	return RELATIONS.holds({ state, kind: "rival", from: target, to: holder })
}

function allied({ state, a, b }: AlliedRef): boolean {
	return (["defensive-pact", "federation"] as const).some((kind) => RELATIONS.holds({ state, kind, from: a, to: b }))
}

function politicalFactors({ state, holder, target }: PairRef): number {
	const mine = RELATIONS.rivalsOf({ state, empire: holder })
	const theirs = RELATIONS.rivalsOf({ state, empire: target })
	const shared = mine.filter((rival) => rival !== target && theirs.includes(rival)).length
	const alliedRivals = mine.filter((rival) => allied({ state, a: rival, b: target })).length + theirs.filter((rival) => allied({ state, a: rival, b: holder })).length
	return shared - alliedRivals
}

function relativePower({ state, holder, target }: PairRef): number {
	const mine = state.relations.strength[holder]!
	const theirs = state.relations.strength[target]!
	return (mine + 1) / (mine + theirs + 2)
}

function braveryMult({ state, holder, target }: PairRef): number {
	const ratio = (state.relations.strength[target]! + 1) / (state.relations.strength[holder]! + 1)
	const bravery = PERSONALITY.of({ state, empire: holder }).bravery
	return Math.min(C.aiPriorityBraveryMultMax, Math.max(C.aiPriorityBraveryMultMin, 1 + (bravery - 1) * (ratio - 1)))
}

function rivalFactor({ state, holder, target, opinion }: ChancesRef): number {
	let factor = braveryMult({ state, holder, target })
	if (ATTITUDES.behaves({ state, holder, target, behaviour: "coexist" })) factor *= C.aiPriorityCoexistRivalMult
	if (opinion >= C.aiPriorityPositiveOpinionMin) factor *= C.aiPriorityPositiveOpinionRivalMult
	return factor
}

function peaceful({ state, holder }: PeacefulRef): boolean {
	return !PERSONALITY.of({ state, empire: holder }).behaviours.some((behaviour) => EXPANDERS.includes(behaviour))
}

function rollChances({ state, holder, target, opinion }: ChancesRef): Chances {
	const current = of({ state, holder, target })
	const aggressiveness = PERSONALITY.of({ state, empire: holder }).aggressiveness
	const neutral = current === "neutral"
	const baseMult = neutral ? C.aiPriorityNeutralBaseChanceMult : 1
	const opinionStep = C.aiPriorityBaseOpinionMult * (neutral ? C.aiPriorityNeutralOpinionMult : 1)
	const politicalStep = current === "none" ? C.aiPriorityBasePoliticalFactorsMult : C.aiPriorityPoliticalFactorsMult
	const shift = opinion * opinionStep + politicalFactors({ state, holder, target }) * politicalStep
	const theirs = of({ state, holder: target, target: holder })
	const rivaled = rivaledBy({ state, holder, target })
	let rival = (C.aiPriorityBaseRivalChance * aggressiveness * baseMult - shift) * rivalFactor({ state, holder, target, opinion })
	let friend = C.aiPriorityBaseFriendChance * Math.max(0, 2 - aggressiveness) * baseMult + shift
	if (theirs === "friend" && !rivaled) rival -= C.aiPriorityReconcileRivalMalus
	if (theirs === "rival" || rivaled) friend -= C.aiPriorityHostilityFriendMalus
	if (neutral && rivaled) rival += C.aiPriorityNeutralRivaledBonus
	const power = relativePower({ state, holder, target })
	const weaker = power < C.aiPriorityNeutralMinPower || 1 - power < C.aiPriorityNeutralMinOtherPower
	if (neutral && weaker && !rivaled) rival = 0
	if (peaceful({ state, holder }) && opinion >= C.aiPriorityPeacefulMinOpinion && !rivaled) rival = 0
	if (RELATIONS.genocidal({ state, empire: holder }) || RELATIONS.genocidal({ state, empire: target })) friend = 0
	return { rival: Math.max(0, rival), friend: Math.max(0, friend) }
}

function roll({ state, chance }: RollRef): boolean {
	return STATE.rng({ state }).randint(0, C.aiPriorityMaxChance - 1) < chance
}

function pick({ state, holder, target }: PairRef): Priority {
	const chances = rollChances({ state, holder, target, opinion: OPINION.of({ state, holder, target }) })
	if (roll({ state, chance: chances.rival })) return "rival"
	return roll({ state, chance: chances.friend }) ? "friend" : "neutral"
}

function rerollMonth({ state, holder, target }: PairRef): boolean {
	return Math.floor((state.day % (DAYS_PER_MONTH * MONTHS_PER_YEAR)) / DAYS_PER_MONTH) === (holder + target) % MONTHS_PER_YEAR
}

function keepChance({ state, holder, target, priority }: PriorityRef): number {
	const opinion = OPINION.of({ state, holder, target })
	const shift = opinion * C.aiPriorityBaseOpinionMult + politicalFactors({ state, holder, target }) * C.aiPriorityPoliticalFactorsMult
	if (priority === "rival") return C.aiPriorityKeepRivalChance - shift
	const theirs = of({ state, holder: target, target: holder })
	const hostile = theirs === "rival" || rivaledBy({ state, holder, target }) ? C.aiPriorityHostilityFriendMalus : 0
	return C.aiPriorityKeepFriendChance + shift - hostile
}

function stable({ state, holder, target, priority }: PriorityRef): boolean {
	const opinion = OPINION.of({ state, holder, target })
	return priority === "rival" ? opinion < C.aiPriorityKeepRivalMaxOpinion : opinion >= C.aiPriorityKeepFriendMinOpinion
}

function reroll({ state, holder, target }: PairRef): Priority {
	const current = of({ state, holder, target })
	if (current === "none" || current === "neutral") return pick({ state, holder, target })
	if (stable({ state, holder, target, priority: current }) && !rerollMonth({ state, holder, target })) return current
	if (roll({ state, chance: keepChance({ state, holder, target, priority: current }) })) return current
	if (current === "friend" && roll({ state, chance: C.aiPriorityFriendToRivalChance })) return "rival"
	return "neutral"
}

function review({ state, holder, target }: PairRef): void {
	const slot = RELATIONS.index({ state, holder, target })
	const current = of({ state, holder, target })
	if (current !== "none" && state.day - state.relations.priorityDay[slot]! < C.aiPriorityChangeCooldown) return
	const next = reroll({ state, holder, target })
	if (next !== current) set({ state, holder, target, priority: next })
}

export const AI_PRIORITY = { of, set, review, rollChances, politicalFactors }
