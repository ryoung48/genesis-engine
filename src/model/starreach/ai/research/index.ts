import { CONDITIONS } from "@/model/starreach/conditions"
import { ACTOR_ROSTER } from "@/model/starreach/actors/roster"
import { COMMANDS } from "@/model/starreach/commands"
import { PERSONALITY } from "@/model/starreach/diplomacy/relations/personality"
import type { BiasedParams, EmpireParams, PickParams, ResearchFocus } from "@/model/starreach/ai/research/types"
import { RESEARCH } from "@/model/starreach/research"
import { OFFERS } from "@/model/starreach/research/offers"
import { TREE } from "@/model/starreach/research/tree"
import type { StepParams } from "@/model/starreach/tick/registry/types"

const AI_PERSONALITY_BIAS = 2
const AI_TIER_PUSH = 3
const FOCUS_CATEGORIES: Record<ResearchFocus, readonly string[]> = {
	economy: ["industry", "materials", "biology", "statecraft", "computing"],
	expansion: ["propulsion", "voidcraft", "new_worlds"],
	military: ["military_theory", "particles", "field_manipulation"],
}

function focus({ state, empire }: EmpireParams): ResearchFocus {
	const { militarySpending, colonySpending } = PERSONALITY.of({ state, empire })
	if (Math.max(militarySpending, colonySpending) <= 1) return "economy"
	return colonySpending >= militarySpending ? "expansion" : "military"
}

function fileWeight({ state, empire, id }: BiasedParams): number {
	const tech = TREE.tech({ id })
	const row = tech ?? TREE.repeatable({ id })
	if (row === undefined) return 0
	const base = Math.max(0, CONDITIONS.weight({ weight: row.aiWeight, context: OFFERS.context({ state, empire }) }))
	if (tech === undefined) return base * TREE.constants.aiTechnologyInfinitelyRepeatableWeightMult
	return base * (tech.rare ? TREE.constants.aiTechnologyRareWeightMult : 1)
}

function biased({ state, empire, id }: BiasedParams): number {
	const row = TREE.tech({ id }) ?? TREE.repeatable({ id })
	const bias = FOCUS_CATEGORIES[focus({ state, empire })].includes(row?.category ?? "") ? AI_PERSONALITY_BIAS : 1
	const push = AI_TIER_PUSH ** Math.max(0, (row?.tier ?? 1) - 1)
	return fileWeight({ state, empire, id }) * bias * push
}

function pick({ state, empire, area }: PickParams): string {
	let best = ""
	let bestWeight = -1
	for (const id of state.research[empire]!.areas[area].offers) {
		const weight = biased({ state, empire, id })
		if (weight > bestWeight) {
			best = id
			bestWeight = weight
		}
	}
	return best
}

function step({ state }: StepParams): void {
	for (let empire = 0; empire < state.research.length; empire++) {
		if (!ACTOR_ROSTER.runsAi({ state, empire })) continue
		for (const area of RESEARCH.AREAS) {
			const progress = state.research[empire]!.areas[area]
			if (progress.current !== "" || progress.offers.length === 0) continue
			COMMANDS.apply({ state, command: { kind: "choose-research", empire, area, tech: pick({ state, empire, area }) } })
		}
	}
}

export const AI_RESEARCH = { AI_PERSONALITY_BIAS, AI_TIER_PUSH, focus, biased, step }
