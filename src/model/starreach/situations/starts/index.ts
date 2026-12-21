import { ACTOR_ROSTER } from "@/model/starreach/actors/roster"
import type { EmpireContext } from "@/model/starreach/conditions/types"
import { COLONY_CONTEXT } from "@/model/starreach/sectors/context"
import { CONDITIONS } from "@/model/starreach/conditions"
import { EMPIRE_TYPES } from "@/model/starreach/empire-types"
import { EVENT_ROLLS } from "@/model/starreach/events/rolls"
import { PROGRESSION } from "@/model/starreach/leaders/progression"
import { SECTOR_RECORDS } from "@/model/starreach/sectors/records"
import { SITUATION } from "@/model/starreach/situations"
import type { ActiveQuery, ColonyRowParams, EmpireRef, EnclaveRef, OnceParams, PayoutParams, PolluteParams, PulseParams, RollParams, RowParams, StateRef } from "@/model/starreach/situations/starts/types"
import { STARBASE_CATALOG } from "@/model/starreach/starbases/catalog"
import { STARBASE_RECORDS } from "@/model/starreach/starbases/records"
import { TABLES } from "@/model/starreach/tables"
import type { DomainRegistration } from "@/model/starreach/tick/registry/types"
import { WORLDS } from "@/model/starreach/worlds"

const ROWS = TABLES.situations().starts
const DAYS_PER_YEAR = PROGRESSION.DAYS_PER_YEAR
const FIVE_YEARS = 5 * DAYS_PER_YEAR
const POLLUTION_TRIGGER = 30
const POLLUTION_CENTER_ONE = 1
const POLLUTION_CENTER_TWO = 2
const CENTER_ONE = "coordinated-fulfillment-center-1"
const CENTER_TWO = "coordinated-fulfillment-center-2"
const RELENTLESS_CIVICS = ["relentless-industrialists", "corporate-relentless-industrialists"]
const RELENTLESS_CLEANUP = "relentless-industrialists-cleanup"
const RELENTLESS_EXCLUDED = ["tomb", "relic", "habitat", "ring-segment", "ecumenopolis"]
const TOMB_CLASS = "tomb"
const OBSERVATORY = "black-hole-observatory"
const OBSERVATORY_BASE = "star-fortress"
const DEVOURING_CIVIC = "hive-devouring-swarm"
const DEVOUR_MONTHLY_CHANCE = 1 / 48
const MERCENARY = "mercenary"
const MERC_PAYOUT_TOTAL = 100
const MERC_PAYOUT_WEIGHTS = [32, 32, 32, 2, 2]
const MERC_PAYOUT_EVENTS = ["enclave.2000", "enclave.2005", "enclave.2010", "enclave.2020", "enclave.2025"]
const EVENTS = new Map(TABLES.situations().events.map((entry) => [entry.id, entry]))

function active({ state, type, empire, target }: ActiveQuery): boolean {
	return state.situations.active.some((entry) => entry.type === type && entry.empire === empire && (target < 0 || entry.target === target))
}

function rolled({ state, key, chance }: RollParams): boolean {
	return EVENT_ROLLS.rng({ state, key: `situation-start:${key}:${state.day}` }).random() < chance
}

function once({ state, key }: OnceParams): boolean {
	if (state.situations.fired.includes(key)) return false
	state.situations.fired.push(key)
	return true
}

function due({ state, key, period, since }: PulseParams): boolean {
	const pulse = Math.floor((state.day - since) / period)
	if (pulse < 1 || (state.situations.pulses[key] ?? 0) >= pulse) return false
	state.situations.pulses[key] = pulse
	return true
}

function capitalOf({ state, empire }: EmpireRef): number {
	return SECTOR_RECORDS.coreOf({ state, empire })?.capital ?? -1
}

function playing({ state, empire }: EmpireRef): boolean {
	return !ACTOR_ROSTER.isActor({ state, empire })
}

function ledger({ state }: StateRef): void {
	for (const colony of state.colonies) state.situations.seen[colony.id] ??= state.day
}

function colonyAge({ state, row, colony }: ColonyRowParams): void {
	const target = colony.id
	const holder = colony.empire
	if (!playing({ state, empire: holder }) || capitalOf({ state, empire: holder }) === target || state.situations.seen[target] === undefined) return
	if (state.day - state.situations.seen[target]! < row.years * DAYS_PER_YEAR || !once({ state, key: `age:${row.id}:${target}` })) return
	if (state.situations.fired.includes(`won:${row.type}:${target}`) || active({ state, type: row.type, empire: holder, target })) return
	const scope = COLONY_CONTEXT.of({ state, colony })
	if (!CONDITIONS.evaluate({ predicate: row.when, context: scope })) return
	const chance = (row.weight * CONDITIONS.weight({ weight: row.multiplier, context: scope })) / row.total
	if (!rolled({ state, key: `${row.id}:${target}`, chance })) return
	state.situations.fired.push(`won:${row.type}:${target}`)
	SITUATION.start({ state, type: row.type, empire: holder, target })
}

function startsOfColonies({ state }: StateRef): void {
	for (const row of ROWS) {
		if (row.source !== "colony-age") continue
		for (const colony of state.colonies) colonyAge({ state, row, colony })
	}
}

function observatory({ state, empire }: EmpireRef): number {
	const rank = STARBASE_CATALOG.rankOf({ id: OBSERVATORY_BASE })
	for (let system = 0; system < state.galaxy.systemOwner.length; system++) {
		if (state.galaxy.systemOwner[system] !== empire || state.worlds.systems.starClass[system] !== "black-hole") continue
		const base = STARBASE_RECORDS.baseAt({ state, system })
		if (base !== undefined && base.level >= rank && base.buildings.includes(OBSERVATORY)) return system
	}
	return -1
}

function gravityWell({ state, row }: RowParams): void {
	for (let empire = 0; empire < state.galaxy.homes.length; empire++) {
		if (!playing({ state, empire }) || !due({ state, key: `${row.id}:${empire}`, period: FIVE_YEARS, since: 0 })) continue
		if (state.situations.fired.includes(`gravity-well:${empire}`) || !rolled({ state, key: `${row.id}:${empire}`, chance: row.weight / row.total })) continue
		const system = observatory({ state, empire })
		if (system < 0) continue
		state.situations.fired.push(`gravity-well:${empire}`)
		SITUATION.start({ state, type: row.type, empire, target: system })
	}
}

function pulses({ state }: StateRef): void {
	for (const row of ROWS) if (row.source === "country-five-year") gravityWell({ state, row })
}

function polluted({ state, colony, empire }: PolluteParams): void {
	const context = COLONY_CONTEXT.of({ state, colony })
	const cleanup = context.empire.policyFlags.includes(RELENTLESS_CLEANUP)
	const stock = state.situations.counters
	const count = stock[colony.id] ?? 0
	if (cleanup && count > 0) stock[colony.id] = count - 1
	else if (!cleanup) stock[colony.id] = count + (colony.buildings.some((building) => building.id === CENTER_TWO) ? POLLUTION_CENTER_TWO : POLLUTION_CENTER_ONE)
	if ((stock[colony.id] ?? 0) < POLLUTION_TRIGGER || cleanup || active({ state, type: "relentless-industrialists-situation", empire, target: -1 })) return
	if (once({ state, key: `relentless-happened:${empire}` })) SITUATION.start({ state, type: "relentless-industrialists-situation", empire, target: colony.id })
	else {
		WORLDS.changeClass({ state, body: colony.body, to: TOMB_CLASS, clearBlockers: false, rerollDeposits: false })
		stock[colony.id] = 0
	}
}

function relentless({ state }: StateRef): void {
	for (const colony of state.colonies) {
		const holder = colony.empire
		if (!playing({ state, empire: holder }) || state.situations.seen[colony.id] === undefined) continue
		if (!colony.buildings.some((building) => building.id === CENTER_ONE || building.id === CENTER_TWO)) continue
		const context = COLONY_CONTEXT.of({ state, colony })
		if (RELENTLESS_EXCLUDED.includes(context.planetClass) || !context.empire.civics.some((civic) => RELENTLESS_CIVICS.includes(civic))) continue
		if (due({ state, key: `relentless:${colony.id}`, period: DAYS_PER_YEAR, since: state.situations.seen[colony.id]! })) polluted({ state, colony, empire: holder })
	}
}

function empireOf({ state, empire }: EmpireRef): EmpireContext {
	return EMPIRE_TYPES.context({ species: state.species[empire]!, government: state.governments[empire]!, origin: state.empireTypes[empire]!.origin })
}

function origins({ state }: StateRef): void {
	for (let empire = 0; empire < state.galaxy.homes.length; empire++) {
		if (!playing({ state, empire }) || empireOf({ state, empire }).origin !== "toxic-knights") continue
		if (once({ state, key: `origin:situation-toxic-knights:${empire}` })) SITUATION.start({ state, type: "situation-toxic-knights", empire, target: -1 })
	}
}

function devour({ state }: StateRef): void {
	for (let empire = 0; empire < state.galaxy.homes.length; empire++) {
		if (!playing({ state, empire }) || active({ state, type: "situation-terravore-consume-planet", empire, target: -1 })) continue
		const context = empireOf({ state, empire })
		if (!context.civics.includes(DEVOURING_CIVIC) || !rolled({ state, key: `terravore:${empire}`, chance: DEVOUR_MONTHLY_CHANCE })) continue
		const world = state.colonies.find((colony) => colony.empire === empire && capitalOf({ state, empire }) !== colony.id && !state.situations.fired.includes(`devoured:${colony.id}`) && state.worlds.bodies.classId[colony.body] !== context.idealClass)
		if (world === undefined) continue
		state.situations.fired.push(`devoured:${world.id}`)
		SITUATION.start({ state, type: "situation-terravore-consume-planet", empire, target: world.id })
	}
}

function patron({ state, enclave }: EnclaveRef): number {
	return state.galaxy.systemOwner[state.galaxy.homes[enclave]!]!
}

function mercenaries({ state }: StateRef): void {
	for (const founded of state.actors.enclaves.founded) {
		if (ACTOR_ROSTER.recordOf({ state, empire: founded.enclave })?.type !== MERCENARY || state.stockpiles[founded.enclave] === undefined) continue
		if (once({ state, key: `merc:${founded.enclave}` })) SITUATION.start({ state, type: "mercenary-dividends", empire: founded.enclave, target: founded.founder })
	}
}

function payoutIndex({ state, id }: PayoutParams): number {
	let roll = EVENT_ROLLS.rng({ state, key: `mercenary-payout:${id}` }).random() * MERC_PAYOUT_TOTAL
	for (let index = 0; index < MERC_PAYOUT_WEIGHTS.length; index++) {
		roll -= MERC_PAYOUT_WEIGHTS[index]!
		if (roll < 0) return index
	}
	return 0
}

function payout({ state }: StateRef): void {
	for (const record of state.situations.records) {
		if (record.type !== "mercenary-dividends" || record.outcome !== "complete" || record.end !== state.day) continue
		const holder = patron({ state, enclave: record.empire })
		if (holder < 0 || ACTOR_ROSTER.isActor({ state, empire: holder })) continue
		const reward = EVENTS.get(MERC_PAYOUT_EVENTS[payoutIndex({ state, id: record.id })]!)!
		SITUATION.run({ state, ops: reward.options[0]!.ops, empire: holder, scale: 1, handlers: SITUATION.handlers({}) })
	}
}

function fallen({ state }: StateRef): void {
	for (const record of ACTOR_ROSTER.ofKind({ state, kind: "fallen" })) {
		if (once({ state, key: `game-start:fallen-empires-situation:${record.empire}` })) SITUATION.start({ state, type: "fallen-empires-situation", empire: record.empire, target: -1 })
	}
}

function month({ state }: StateRef): void {
	ledger({ state })
	startsOfColonies({ state })
	pulses({ state })
	relentless({ state })
	origins({ state })
	devour({ state })
	mercenaries({ state })
	payout({ state })
	fallen({ state })
}

const registration: DomainRegistration = { modifierSources: [], aiSteps: [], monthlySteps: [month], generationSteps: [] }

export const SITUATION_STARTS = { registration, month, observatory, polluted, active, rolled, once, playing } // M40
