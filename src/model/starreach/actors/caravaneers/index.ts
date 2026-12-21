import { ACTOR_EMPIRES } from "@/model/starreach/actors/empire"
import { CARAVAN_CASINO } from "@/model/starreach/actors/caravaneers/casino"
import { CARAVAN_DEALS } from "@/model/starreach/actors/caravaneers/deals"
import { CARAVAN_TOUR } from "@/model/starreach/actors/caravaneers/tour"
import type { CaravanIndex, CaravanOp, CaravanParams, CaravanRejection, CaravanResult, CaravaneersState, EmpireRef, StateRef, VisitRef } from "@/model/starreach/actors/caravaneers/types"
import { ENCLAVE_PLACEMENT } from "@/model/starreach/actors/enclaves/placement"
import { ACTOR_ROSTER } from "@/model/starreach/actors/roster"
import { RELATIONS } from "@/model/starreach/diplomacy/relations"
import { MODIFIERS } from "@/model/starreach/modifiers"
import type { ModifierQuery, ModifierSet } from "@/model/starreach/modifiers/types"
import { STATE } from "@/model/starreach/state"
import { TABLES } from "@/model/starreach/tables"
import type { EnclaveSystemRow } from "@/model/starreach/tables/types"

const TABLE = TABLES.caravaneers()
const C = TABLE.constants[0]
const EFFECTS = new Map(TABLE.modifiers.map((row) => [row.id, TABLES.sumModifiers(row.modifiers)]))
const DECISIONS = new Map(TABLE.decisions.map((row) => [row.id, row]))
const GALATRON = "galatron"
const GALATRON_MODIFIER = "galatron_modifier"
const NO_HOME = -1
const NO_OWNER = -1
const HOME_ETHIC = "egalitarian"
const HOME_ROW: EnclaveSystemRow = { id: "caravaneer-home", country: "artisan", star: { kind: "randomizer", id: "standard" }, maxInstances: 1 }
const PAIRS: readonly [CaravanIndex, CaravanIndex][] = [[1, 2], [1, 3], [2, 3]]

function empty(): CaravaneersState {
	return { home: NO_HOME, fleets: [], contacted: [], visits: [], offers: [], timed: [], flags: [], wallets: [], galatronOwner: NO_OWNER, stats: { visits: 0, contacts: 0, deals: 0, boxes: 0, spins: 0 } }
}

function place({ state }: StateRef): void {
	state.actors.caravaneers = empty()
	const taken = [...state.galaxy.homes, ...state.actors.records.map((record) => state.galaxy.homes[record.empire]!)]
	const open = ENCLAVE_PLACEMENT.pick({ state, taken, row: HOME_ROW })
	if (open.length === 0) return
	const rng = STATE.rng({ state })
	const system = rng.choice(open)
	const home = ACTOR_EMPIRES.create({ state, kind: "caravaneer", type: "home", system, archetype: "biological", ethicWeights: { [HOME_ETHIC]: 1 }, authority: "corporate", civics: [], techTier: 1, resources: {}, pops: 0, cluster: -1, personality: "" })
	const [first, second] = rng.choice(PAIRS)
	const order = rng.random() < 0.5 ? [first, second] : [second, first]
	state.actors.caravaneers.home = home
	state.actors.caravaneers.fleets = order.map((index, slot) => CARAVAN_TOUR.launch({ index, launchDay: C.launchDays[slot]! }))
}

function contact({ state, empire, fleet }: VisitRef): void {
	const { caravaneers } = state.actors
	RELATIONS.meet({ state, a: caravaneers.home, b: empire })
	if (caravaneers.contacted.some((entry) => entry.empire === empire && entry.fleet === fleet)) return
	caravaneers.contacted.push({ empire, fleet })
	caravaneers.stats.contacts += 1
}

function visit({ state, empire, fleet }: VisitRef): void {
	const { caravaneers } = state.actors
	contact({ state, empire, fleet })
	caravaneers.visits = caravaneers.visits.filter((entry) => state.day - entry.day < C.recentVisitDays)
	caravaneers.visits.push({ empire, fleet, day: state.day })
	caravaneers.stats.visits += 1
	const open = CARAVAN_DEALS.offerOf({ state, empire, fleet })
	if (open !== undefined) open.handled = false
	else CARAVAN_DEALS.generate({ state, empire, fleet })
}

function recent({ state, empire }: EmpireRef): boolean {
	return state.actors.caravaneers.visits.some((entry) => entry.empire === empire && state.day - entry.day < C.recentVisitDays)
}

function month({ state }: StateRef): void {
	const { caravaneers } = state.actors
	if (caravaneers.home === NO_HOME) return
	galatron({ state })
	CARAVAN_DEALS.expire({ state })
	CARAVAN_CASINO.payouts({ state })
	for (const caravan of caravaneers.fleets) {
		const reached = CARAVAN_TOUR.step({ state, caravan })
		if (reached >= 0) visit({ state, empire: reached, fleet: caravan.index })
	}
}

function homeContact({ state, empire }: EmpireRef): CaravanRejection | null {
	const { home } = state.actors.caravaneers
	if (home === NO_HOME) return "no-home"
	return RELATIONS.hasContact({ state, a: empire, b: home }) ? null : "no-contact"
}

function check({ state, empire, op }: EmpireRef & { op: CaravanOp }): CaravanRejection | null {
	if (op.op === "take" || op.op === "decline") {
		const offer = CARAVAN_DEALS.offerOf({ state, empire, fleet: op.fleet })
		if (offer === undefined) return "no-offer"
		return op.op === "take" && !CARAVAN_DEALS.allowed({ state, offer }) ? "unaffordable" : null
	}
	if (op.op === "deploy") {
		const decision = DECISIONS.get(op.decision)
		if (decision === undefined) return "unknown-decision"
		return CARAVAN_DEALS.flagged({ state, empire, flag: decision.flag }) && !CARAVAN_DEALS.timed({ state, empire, modifier: decision.modifier }) ? null : "not-ready"
	}
	const refused = homeContact({ state, empire })
	if (refused !== null) return refused
	const wallet = CARAVAN_CASINO.walletOf({ state, empire })
	if (op.op === "coinz") return state.stockpiles[empire]!.resources.energy >= (C.coinzPackages[op.package]?.energy ?? Number.POSITIVE_INFINITY) ? null : "unaffordable"
	if (op.op === "slots") return wallet.coinz >= C.slotCost ? null : "unaffordable"
	if (wallet.buying) return state.stockpiles[empire]!.resources.energy >= wallet.boxCost ? null : "unaffordable"
	if (state.day < wallet.boxReadyDay) return "box-cooldown"
	return wallet.coinz >= C.boxCost ? null : "unaffordable"
}

function validate({ state, command }: CaravanParams): CaravanResult {
	const { empire, op } = command
	if (state.stockpiles[empire] === undefined || !ACTOR_ROSTER.runsAi({ state, empire }) || state.wars.eliminated.includes(empire)) return { accepted: false, reason: "invalid-empire" }
	const reason = check({ state, empire, op })
	return reason === null ? { accepted: true } : { accepted: false, reason }
}

function apply({ state, command }: CaravanParams): void {
	const { empire, op } = command
	const { caravaneers } = state.actors
	if (op.op === "take" || op.op === "decline") {
		const offer = CARAVAN_DEALS.offerOf({ state, empire, fleet: op.fleet })!
		if (op.op === "take") CARAVAN_DEALS.execute({ state, offer })
		caravaneers.offers = caravaneers.offers.filter((entry) => entry !== offer)
	} else if (op.op === "deploy") {
		const decision = DECISIONS.get(op.decision)!
		CARAVAN_DEALS.addTimed({ state, empire, modifier: decision.modifier, days: decision.days })
	} else if (op.op === "coinz") CARAVAN_CASINO.buyPackage({ state, empire, package: op.package })
	else if (op.op === "slots") CARAVAN_CASINO.spin({ state, empire })
	else CARAVAN_CASINO.lootbox({ state, empire })
}

function modifierSource({ state, scope }: ModifierQuery): ModifierSet {
	if (scope.kind !== "empire" && scope.kind !== "area" && scope.kind !== "colony") return {}
	const { caravaneers } = state.actors
	if (caravaneers.home === NO_HOME) return {}
	const empire = scope.kind === "colony" ? state.colonies[scope.colony]!.empire : scope.empire
	const sum: Record<string, number> = {}
	const add = (effects: Record<string, number> | undefined): void => {
		for (const [key, value] of Object.entries(effects ?? {})) sum[key] = (sum[key] ?? 0) + value
	}
	for (const entry of caravaneers.timed) if (entry.empire === empire && entry.until > state.day) add(EFFECTS.get(entry.modifier))
	if (caravaneers.galatronOwner === empire && state.relics.holdings[empire]?.held.some((held) => held.relic === GALATRON)) {
		add(EFFECTS.get(GALATRON_MODIFIER))
		sum["influence-income"] = (sum["influence-income"] ?? 0) + C.galatronRelicInfluence
	}
	return sum as ModifierSet
}

function galatron({ state }: StateRef): void {
	const { caravaneers } = state.actors
	const owner = state.relics.holdings.findIndex((holding) => holding.held.some((held) => held.relic === GALATRON))
	if (owner !== caravaneers.galatronOwner) {
		caravaneers.galatronOwner = owner
		MODIFIERS.invalidate()
	}
}

export const CARAVANEERS = { place, month, galatron, validate, apply, modifierSource, recent, visit }
