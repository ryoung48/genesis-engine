import { CONDITIONS } from "@/model/starreach/conditions"
import { FLAGS } from "@/model/starreach/flags"
import { FLAG_DERIVED } from "@/model/starreach/flags/derived"
import type { CompleteParams, EmpireFocus, FocusRef, RewardRef, UnlockParams } from "@/model/starreach/focus/types"
import { RESEARCH } from "@/model/starreach/research"
import { OFFERS } from "@/model/starreach/research/offers"
import { STATE } from "@/model/starreach/state"
import { TABLES } from "@/model/starreach/tables"
import type { FocusCategoryId } from "@/model/starreach/tables/types"
import type { DomainRegistration, StepParams } from "@/model/starreach/tick/registry/types"

const TABLE = TABLES.focus()
const CONSTANTS = TABLE.constants[0]

function fresh({ state, empire }: FocusRef): EmpireFocus {
	const context = OFFERS.context({ state, empire })
	const choice = STATE.rng({ state }).weightedChoice(TABLE.categories.map((row) => ({ v: row.id, w: Math.max(0, CONDITIONS.weight({ weight: row.startingWeight, context })) })))
	return { category: choice ?? TABLE.categories[0]!.id, progress: { exploration: 0, conquest: 0, development: 0 }, done: [], claimed: [] }
}

function ensure({ state }: StepParams): void {
	while (state.focus.length < state.species.length && state.empireTypes[state.focus.length]) state.focus.push(fresh({ state, empire: state.focus.length }))
}

function unlocked({ focus, card }: UnlockParams): boolean {
	const lower = TABLE.cards.filter((entry) => entry.category === card.category && entry.tier < card.tier)
	if (lower.length === 0) return true
	const tier = Math.max(...lower.map((entry) => entry.tier))
	const row = lower.filter((entry) => entry.tier === tier)
	return row.filter((entry) => focus.done.includes(entry.id)).length / row.length >= CONSTANTS.nextTierCoefficient
}

function complete({ state, empire, context }: CompleteParams): boolean {
	const focus = state.focus[empire]!
	let changed = false
	for (const card of TABLE.cards) {
		if (focus.done.includes(card.id) || (card.category !== "core" && card.category !== focus.category)) continue
		if (!unlocked({ focus, card })) continue
		if (!CONDITIONS.evaluate({ predicate: card.possible, context }) || !CONDITIONS.evaluate({ predicate: card.achievement, context })) continue
		focus.done.push(card.id)
		for (const gain of card.progress) focus.progress[gain.category as FocusCategoryId] += gain.amount
		for (const flag of card.raises) FLAGS.raise({ state, empire, flag })
		changed = true
	}
	return changed
}

function claim({ state, empire, reward }: RewardRef): void {
	const focus = state.focus[empire]!
	focus.claimed.push(reward.id)
	const option = reward.options.find((entry) => CONDITIONS.evaluate({ predicate: entry.when, context: OFFERS.context({ state, empire }) }))
	if (option !== undefined) RESEARCH.addOption({ state, empire, tech: option.tech })
}

function month({ state }: StepParams): void {
	ensure({ state })
	FLAG_DERIVED.month({ state })
	for (let empire = 0; empire < state.focus.length; empire++) {
		const focus = state.focus[empire]!
		const context = { ...OFFERS.context({ state, empire }), focusMetrics: FLAGS.of({ state, empire }) }
		while (complete({ state, empire, context })) continue
		for (const reward of TABLE.rewards) {
			if (reward.category === focus.category && !focus.claimed.includes(reward.id) && focus.progress[reward.category] >= reward.cost) claim({ state, empire, reward })
		}
	}
}

const registration: DomainRegistration = {
	modifierSources: [],
	aiSteps: [],
	monthlySteps: [month],
	generationSteps: [],
}

export const FOCUS = { ensure, month, registration }
