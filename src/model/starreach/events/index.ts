import { DISTANT_STARS } from "@/model/starreach/distant-stars" // M25
import { FRONTIER_OUTCOME } from "@/model/starreach/frontiers/outcome" // M45
import { ORIGIN_CHAINS } from "@/model/starreach/origin-chains" // ORIGINS24
import { OPINION } from "@/model/starreach/diplomacy/relations/opinion"
import { EVENT_CHOICES } from "@/model/starreach/events/choices"
import { EVENT_MODIFIERS } from "@/model/starreach/events/modifiers"
import { EVENT_PROJECTS } from "@/model/starreach/events/projects"
import { EVENT_RECORDS } from "@/model/starreach/events/records"
import { EVENT_REWARDS } from "@/model/starreach/events/rewards"
import { EVENT_ROLLS } from "@/model/starreach/events/rolls"
import { SPAWN } from "@/model/starreach/events/spawn"
import { EVENT_TEMPLATES } from "@/model/starreach/events/templates"
import { EVENT_TEXT } from "@/model/starreach/events/text"
import type { Chain, ChainOptionParams, ChainRef, EventParams, EventResult, FindParams, StateRef, SurveyedParams } from "@/model/starreach/events/types"
import { EVENT_WORK } from "@/model/starreach/events/work"
import { UNPLUGGED_LEGACY } from "@/model/starreach/unplugged/legacy"
import { PRECURSORS } from "@/model/starreach/relics/precursors"
import { TABLES } from "@/model/starreach/tables"
import type { DomainRegistration } from "@/model/starreach/tick/registry/types"

const CONSTANTS = TABLES.eventRules().constants[0]
const NO_LEADER = -1
const CONTACT_OPINION: Record<string, string | undefined> = { friendly: "first-contact-warm", hostile: "first-contact-hostile" }

function find({ state, id }: FindParams): Chain | undefined {
	return state.events.chains.find((chain) => chain.id === id)
}

function validate({ state, command }: EventParams): EventResult {
	const chain = find({ state, id: command.chain })
	if (chain === undefined) return { accepted: false, reason: "unknown-chain" }
	if (chain.empire !== command.empire) return { accepted: false, reason: "not-owner" }
	if (chain.phase !== "awaiting") return { accepted: false, reason: "not-awaiting" }
	const options = EVENT_TEMPLATES.stepOf({ chain }).options
	return Number.isInteger(command.option) && command.option >= 0 && command.option < options.length ? { accepted: true } : { accepted: false, reason: "bad-option" }
}

function openContact({ state, chain, option }: ChainOptionParams): void {
	const modifier = CONTACT_OPINION[option.stance]
	if (modifier !== undefined) OPINION.add({ state, holder: chain.other, target: chain.empire, modifier })
	chain.lines.push(EVENT_TEXT.opinion({ state, chain, stance: option.stance }))
	chain.stance = option.stance
	chain.difficulties = EVENT_CHOICES.contactPath({ state, chain, stance: option.stance })
	chain.progress = 0
	chain.clues = 0
	chain.timer = CONSTANTS.contactDays
	chain.phase = "contact"
	chain.step = 1
}

function advance({ state, chain }: ChainRef): void {
	if (EVENT_TEMPLATES.lastStep({ chain })) {
		EVENT_RECORDS.finish({ state, chain, outcome: "completed" })
		return
	}
	chain.step += 1
	if (chain.kind === "archaeology") {
		chain.phase = "found"
		chain.clues = 0
		chain.leader = NO_LEADER
		return
	}
	chain.lines.push(...EVENT_TEXT.presentation({ state, chain }))
}

function resolve({ state, chain, option }: ChainOptionParams): void {
	const level = EVENT_TEMPLATES.effectiveLevel({ chain })
	const rng = EVENT_ROLLS.rng({ state, key: `choice:${chain.id}:${chain.step}` })
	const spec = EVENT_CHOICES.rollOutcome({ rng, option, level })
	const applied = EVENT_REWARDS.apply({ state, chain, spec, level, rng })
	chain.rewards.push(applied.result)
	chain.lines.push(EVENT_TEXT.outcome({ state, chain, applied }))
	EVENT_PROJECTS.follow({ state, chain })
	DISTANT_STARS.resolved({ state, chain }) // M25
	FRONTIER_OUTCOME.resolved({ state, chain }) // M45
	ORIGIN_CHAINS.resolved({ state, chain }) // ORIGINS24
	advance({ state, chain })
}

function apply({ state, command }: EventParams): void {
	const chain = find({ state, id: command.chain })!
	const option = EVENT_TEMPLATES.stepOf({ chain }).options[command.option]!
	chain.lines.push(EVENT_TEXT.optionLabel({ state, chain, stance: option.stance }))
	if (chain.kind === "first-contact" && chain.step === 0) openContact({ state, chain, option })
	else resolve({ state, chain, option })
}

function day({ state, surveyed }: SurveyedParams): void {
	UNPLUGGED_LEGACY.surveying({ state, surveyed }) // M45b
	SPAWN.surveyed({ state, surveyed })
	PRECURSORS.introduce({ state, surveyed }) // M29b
	EVENT_WORK.day({ state })
}

function month({ state }: StateRef): void {
	EVENT_MODIFIERS.expire({ state })
	SPAWN.firstContacts({ state })
}

const registration: DomainRegistration = {
	modifierSources: [{ label: "Events", source: EVENT_MODIFIERS.source }],
	aiSteps: [],
	monthlySteps: [month],
	generationSteps: [],
}

export const EVENT_CHAINS = { registration, validate, apply, day, month }
