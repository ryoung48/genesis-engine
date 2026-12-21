import { CONDITIONS } from "@/model/starreach/conditions"
import { COLONY } from "@/model/starreach/colonies"
import { EVENT_ROLLS } from "@/model/starreach/events/rolls"
import { EVENT_TEMPLATES } from "@/model/starreach/events/templates"
import type { Chain } from "@/model/starreach/events/types"
import { FLAGS } from "@/model/starreach/flags"
import { CHAIN_START } from "@/model/starreach/origin-chains/start"
import { CHAIN_OPS } from "@/model/starreach/origin-chains/ops"
import type { ChainHolding, EmpireRef, FireParams, StateRef } from "@/model/starreach/origin-chains/types"
import { OFFERS } from "@/model/starreach/research/offers"
import { TABLES } from "@/model/starreach/tables"
import type { ChainOption } from "@/model/starreach/tables/types"
import type { DomainRegistration, StepParams } from "@/model/starreach/tick/registry/types"

const TABLE = TABLES.originChains()
const PARAGONS_TABLE = TABLES.paragons() // M42b: the Paragons chains run on this engine
const EVENTS = new Map([...TABLE.events, ...PARAGONS_TABLE.events].map((row) => [row.id, row]))
const PROJECTS = new Map([...TABLE.projects, ...PARAGONS_TABLE.projects].map((row) => [row.id, row]))
const ONCE_PREFIX = "once:"
const GATE_RESTORED_STAGE = "gate-restored"
const REACTIVATED_EVENT = "origin.1050"
const REACTIVATED_FLAG = "gateway_reactivated"
const PULSE_EVENT = "origin.6000"
const START_EVENT = "origin.1001"
const DECADE_DAYS = 3600
const MAX_DECADES = 5
const MAX_DEPTH = 8
let depth = 0

function holdingOf({ state, empire }: EmpireRef): ChainHolding | undefined {
	return state.originChains.holdings.find((holding) => holding.empire === empire)
}

function decades({ state }: StateRef): number {
	return Math.min(MAX_DECADES, Math.max(1, Math.floor(state.day / DECADE_DAYS)))
}

function open({ state, empire, option }: EmpireRef & { option: ChainOption }): boolean {
	if (!CONDITIONS.evaluate({ predicate: option.when, context: OFFERS.context({ state, empire }) })) return false
	const stock = state.stockpiles[empire]!.resources as Record<string, number>
	for (const need of option.needs) {
		if ((stock[need.resource] ?? 0) < need.amount * (need.perDecade ? decades({ state }) : 1)) return false
	}
	return !option.needsSupport || CHAIN_OPS.supportAffordable({ state, empire })
}

function fire({ state, empire, event }: FireParams): void {
	const row = EVENTS.get(event)
	if (row === undefined || depth >= MAX_DEPTH || state.stockpiles[empire] === undefined) return
	if (!CONDITIONS.evaluate({ predicate: row.when, context: OFFERS.context({ state, empire }) })) return
	if (row.once) {
		if (FLAGS.value({ state, empire, flag: `${ONCE_PREFIX}${event}` }) > 0) return // M42b
		FLAGS.raise({ state, empire, flag: `${ONCE_PREFIX}${event}` })
	}
	const { fired } = state.originChains
	fired[event] = (fired[event] ?? 0) + 1
	const rng = EVENT_ROLLS.rng({ state, key: `origin-chain:${empire}:${event}:${state.day}:${fired[event]}` })
	depth += 1
	try {
		CHAIN_OPS.run({ state, empire, ops: row.immediate, rng, fire })
		const choices = row.options.filter((option) => open({ state, empire, option }))
		if (choices.length > 0) CHAIN_OPS.run({ state, empire, ops: choices[rng.weightedIndex({ length: choices.length, weightAt: (index) => choices[index]!.weight })]!.ops, rng, fire })
		CHAIN_OPS.run({ state, empire, ops: row.after, rng, fire })
	} finally {
		depth -= 1
	}
}

function expire({ state }: StateRef): void {
	const { expiries } = state.originChains
	for (const entry of expiries.filter((candidate) => candidate.day <= state.day)) FLAGS.of({ state, empire: entry.empire })[entry.flag] = 0
	state.originChains.expiries = expiries.filter((candidate) => candidate.day > state.day)
}

function due({ state }: StateRef): void {
	const { timers } = state.originChains
	const ready = timers.filter((timer) => timer.day <= state.day).sort((a, b) => a.day - b.day)
	state.originChains.timers = timers.filter((timer) => timer.day > state.day)
	for (const timer of ready) fire({ state, empire: timer.empire, event: timer.event })
}

function pulse({ state }: StateRef): void {
	for (const holding of state.originChains.holdings) {
		if (holding.origin !== CHAIN_START.FEAR_OF_THE_DARK || state.day < holding.nextPulse) continue
		holding.nextPulse += TABLE.constants[0].yearDays
		fire({ state, empire: holding.empire, event: PULSE_EVENT })
	}
}

function reactivated({ state }: StateRef): void {
	for (const holding of state.originChains.holdings) {
		if (holding.origin !== CHAIN_START.DOORSTEP || FLAGS.value({ state, empire: holding.empire, flag: REACTIVATED_FLAG }) > 0) continue
		if (state.megastructures.sites.some((site) => site.system === holding.system && site.stage === GATE_RESTORED_STAGE && site.empire === holding.empire)) fire({ state, empire: holding.empire, event: REACTIVATED_EVENT })
	}
}

function colonize({ state }: StateRef): void {
	const { ringColonies } = state.originChains
	for (const entry of ringColonies.filter((candidate) => candidate.day <= state.day)) {
		if (!state.colonies.some((colony) => colony.body === entry.body)) COLONY.found({ state, empire: entry.empire, body: entry.body, pops: TABLE.constants[0].ringColonyPops })
	}
	state.originChains.ringColonies = ringColonies.filter((candidate) => candidate.day > state.day)
}

function month({ state }: StepParams): void {
	begin({ state })
	expire({ state })
	due({ state })
	pulse({ state })
	reactivated({ state })
	colonize({ state })
}

function begin({ state }: StateRef): void {
	for (const holding of state.originChains.holdings) {
		if (holding.started || state.stockpiles[holding.empire] === undefined) continue
		holding.started = true
		if (holding.origin === CHAIN_START.DOORSTEP) fire({ state, empire: holding.empire, event: START_EVENT })
	}
}

function start({ state }: StateRef): void {
	CHAIN_START.apply({ state })
}

function resolved({ state, chain }: { state: StateRef["state"]; chain: Chain }): void {
	if (chain.empire < 0 || chain.kind !== "project" || !EVENT_TEMPLATES.lastStep({ chain })) return
	for (const success of PROJECTS.get(chain.template)?.success ?? []) CHAIN_OPS.schedule({ state, empire: chain.empire, event: success.event, days: success.days })
}

const registration: DomainRegistration = {
	modifierSources: [],
	aiSteps: [],
	monthlySteps: [month],
	generationSteps: [start],
}

export const ORIGIN_CHAINS = { registration, resolved, fire, holdingOf }
