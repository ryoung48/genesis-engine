import { RNG } from "@/model/shared/random/rng"
import type { SharedRng } from "@/model/shared/random/rng"
import { ACTOR_ROSTER } from "@/model/starreach/actors/roster"
import { CONDITIONS } from "@/model/starreach/conditions"
import type { ModifierQuery, ModifierSet } from "@/model/starreach/modifiers/types"
import { OFFERS } from "@/model/starreach/research/offers"
import { PRECURSORS } from "@/model/starreach/relics/precursors"
import { RELIC_HOLDINGS } from "@/model/starreach/relics/holdings"
import type {
	CaptureParams,
	ChanceParams,
	EmpireRef,
	EmpireRelics,
	GrantParams,
	IntegrateParams,
	PassiveEntry,
	RelicParams,
	RelicResult,
	RngParams,
	RowParams,
	SlainParams,
} from "@/model/starreach/relics/types"
import { SECTOR_RECORDS } from "@/model/starreach/sectors/records"
import { SHROUD_OBJECTIVES } from "@/model/starreach/shroud/objectives"
import { STORY_EFFECTS } from "@/model/starreach/story-effects"
import { TABLES } from "@/model/starreach/tables"
import type { RelicRow } from "@/model/starreach/tables/types"
import type { DomainRegistration, StepParams } from "@/model/starreach/tick/registry/types"

const TABLE = TABLES.relics()
const CONSTANTS = TABLE.constants[0]
const ROWS = new Map(TABLE.relics.map((row) => [row.id, row]))
const PASSIVE = new Map<string, PassiveEntry[]>(TABLE.relics.map((row) => [row.id, row.passive.map((entry) => ({ when: entry.when, set: TABLES.sumModifiers(entry.modifiers) }))]))
const ACTIVE = new Map(TABLE.relics.map((row) => [row.id, TABLES.sumModifiers(row.active)]))
const BARBARIC_CIVIC = "barbaric-despoilers"
const NO_BODY = -1

function emptyHolding(): EmpireRelics {
	return { held: [], active: null, cooldownUntil: 0 }
}

function seed({ state }: StepParams): void {
	state.relics.holdings = state.species.map(() => emptyHolding())
	PRECURSORS.choose({ state })
	PRECURSORS.originSites({ state })
}

function addEmpire({ state }: StepParams): void {
	state.relics.holdings.push(emptyHolding())
}

function rng({ state, key }: RngParams): SharedRng {
	return RNG.createStringRng({ seed: `${state.seed}:relics:${key}` })
}

function grant({ state, empire, relic }: GrantParams): boolean {
	return RELIC_HOLDINGS.give({ state, empire, relic })
}

function guardianSlain({ state, empire, template }: SlainParams): void {
	const taken = RELIC_HOLDINGS.owned({ state })
	const options = TABLE.relics.filter((row) => row.source === template && !taken.has(row.id))
	if (options.length > 0) grant({ state, empire, relic: options[0]!.id })
}

function captureChance({ state, occupier }: ChanceParams): number {
	const despoiler = state.governments[occupier]?.civics.includes(BARBARIC_CIVIC) === true
	const steal = CONSTANTS.stealBase * (despoiler ? CONSTANTS.stealDespoilerFactor : 1)
	return steal / (steal + CONSTANTS.stealNothing)
}

function capture({ state, colony, occupier }: CaptureParams): void {
	const owner = state.colonies[colony]!.empire
	if (SECTOR_RECORDS.coreOf({ state, empire: owner })?.capital !== colony || ACTOR_ROSTER.kindOf({ state, empire: owner }) !== "regular") return
	const options = RELIC_HOLDINGS.held({ state, empire: owner }).filter((row) => row.stealable)
	if (options.length === 0) return
	const random = rng({ state, key: `capture:${state.day}:${colony}` })
	if (random.random() >= captureChance({ state, occupier })) return
	RELIC_HOLDINGS.move({ state, relic: random.choice(options).id, from: owner, to: occupier })
}

function integrate({ state, from, to }: IntegrateParams): void {
	for (const row of RELIC_HOLDINGS.held({ state, empire: from })) RELIC_HOLDINGS.move({ state, relic: row.id, from, to })
}

function inert({ row }: RowParams): boolean {
	return row.active.length === 0 && row.ops.length === 0
}

function allowed({ state, empire, row }: RowParams & EmpireRef): boolean {
	return CONDITIONS.evaluate({ predicate: row.activation, context: OFFERS.context({ state, empire }) })
}

function affordable({ state, empire, row }: RowParams & EmpireRef): boolean {
	const stock = state.stockpiles[empire]!.resources as Record<string, number>
	return Object.entries(row.costs).every(([resource, amount]) => (stock[resource] ?? 0) >= amount)
}

function activatable({ state, empire }: EmpireRef): RelicRow[] {
	const holding = state.relics.holdings[empire]
	if (holding === undefined || state.day < holding.cooldownUntil) return []
	return RELIC_HOLDINGS.held({ state, empire }).filter((row) => !inert({ row }) && allowed({ state, empire, row }))
}

function validate({ state, command }: RelicParams): RelicResult {
	const holding = state.relics.holdings[command.empire]
	if (holding === undefined) return { accepted: false, reason: "invalid-empire" }
	const row = ROWS.get(command.relic)
	if (row === undefined) return { accepted: false, reason: "unknown-relic" }
	if (!holding.held.some((entry) => entry.relic === row.id)) return { accepted: false, reason: "relic-not-held" }
	if (state.day < holding.cooldownUntil) return { accepted: false, reason: "relic-cooldown" }
	if (inert({ row }) || !allowed({ state, empire: command.empire, row })) return { accepted: false, reason: "relic-inert" }
	return affordable({ state, empire: command.empire, row }) ? { accepted: true } : { accepted: false, reason: "relic-unaffordable" }
}

function apply({ state, command }: RelicParams): void {
	const row = ROWS.get(command.relic)!
	const holding = state.relics.holdings[command.empire]!
	const stock = state.stockpiles[command.empire]!.resources as Record<string, number>
	for (const [resource, amount] of Object.entries(row.costs)) stock[resource] = (stock[resource] ?? 0) - amount
	holding.active = { relic: row.id, endDay: state.day + row.durationDays }
	holding.cooldownUntil = state.day + row.cooldownDays
	const home = state.galaxy.homes[command.empire]!
	STORY_EFFECTS.apply({ state, empire: command.empire, ops: row.ops, where: { system: home, body: NO_BODY }, rng: rng({ state, key: `activate:${state.day}:${command.empire}:${row.id}` }) })
	RELIC_HOLDINGS.record({ state, kind: "activated", empire: command.empire, other: -1, relic: row.id })
	SHROUD_OBJECTIVES.count({ state, empire: command.empire, objective: "activate-relic", amount: 1 })
}

function score({ state, empire }: EmpireRef): number {
	return RELIC_HOLDINGS.held({ state, empire }).reduce((sum, row) => sum + row.score, 0)
}

function month({ state }: StepParams): void {
	for (const holding of state.relics.holdings) {
		if (holding.active !== null && holding.active.endDay <= state.day) holding.active = null
	}
}

function modifierSource({ state, scope }: ModifierQuery): ModifierSet {
	if (scope.kind !== "empire" && scope.kind !== "area") return {}
	const holding = state.relics.holdings[scope.empire]
	if (holding === undefined || (holding.held.length === 0 && holding.active === null)) return {}
	const sum: Record<string, number> = {}
	const add = (effects: Record<string, number> | undefined): void => {
		for (const [key, value] of Object.entries(effects ?? {})) sum[key] = (sum[key] ?? 0) + value
	}
	let context: ReturnType<typeof OFFERS.context> | undefined
	for (const entry of holding.held) {
		for (const passive of PASSIVE.get(entry.relic) ?? []) {
			if (passive.when.op !== "const") context ??= OFFERS.context({ state, empire: scope.empire })
			if (passive.when.op === "const" ? passive.when.value : CONDITIONS.evaluate({ predicate: passive.when, context: context! })) add(passive.set)
		}
	}
	if (holding.active !== null && holding.active.endDay > state.day) add(ACTIVE.get(holding.active.relic))
	return sum as ModifierSet
}

const registration: DomainRegistration = {
	modifierSources: [{ label: "Relics", source: modifierSource }],
	aiSteps: [],
	monthlySteps: [month],
	generationSteps: [seed],
}

export const RELIC = { addEmpire, registration, validate, apply, grant, guardianSlain, capture, captureChance, integrate, activatable, affordable, score }
