import { mkdirSync, writeFileSync } from "node:fs"
import { afterAll, afterEach, describe, expect, it } from "vitest"
import { AI_WAR } from "@/model/starreach/ai/war"
import { AI_WAR_TARGETS } from "@/model/starreach/ai/war/targets"
import { AI_WAR_CAMPAIGN } from "@/model/starreach/ai/war/campaign"
import { ARMIES } from "@/model/starreach/armies"
import { ROSTER } from "@/model/starreach/armies/roster"
import { COLONY } from "@/model/starreach/colonies"
import { COMBAT } from "@/model/starreach/combat"
import { COMMANDS } from "@/model/starreach/commands"
import { RELATIONS } from "@/model/starreach/diplomacy/relations"
import { SUBJECTS } from "@/model/starreach/diplomacy/subjects"
import { SUBJECT_RECORDS } from "@/model/starreach/diplomacy/subjects/records"
import { FLEETS } from "@/model/starreach/fleets"
import { SHIPS } from "@/model/starreach/fleets/ships"
import { MODIFIERS } from "@/model/starreach/modifiers"
import { STARBASE_RECORDS } from "@/model/starreach/starbases/records"
import { NAVAL } from "@/model/starreach/starbases/naval"
import type { GameState } from "@/model/starreach/state/types"
import { TABLES } from "@/model/starreach/tables"
import { REGISTRY } from "@/model/starreach/tick/registry"
import { OCCUPATION } from "@/model/starreach/territory/occupation"
import { OUTPOSTS } from "@/model/starreach/territory/outposts"
import { WAR } from "@/model/starreach/war"
import { FLEET_POWER } from "@/model/starreach/fleets/power"
import { WAR_EXHAUSTION } from "@/model/starreach/war/exhaustion"
import { WAR_OCCUPATION_VALUE } from "@/model/starreach/war/occupation/value"
import { WAR_PEACE } from "@/model/starreach/war/peace"
import { WAR_RECORDS } from "@/model/starreach/war/records"
import { quietGame, spawnShips } from "@/test/starreach/fleets-fixture"

const SEED = "war-1"
const ATTACKER = 0
const DEFENDER = 1
const BYSTANDER = 2
const CONSTANTS = TABLES.war().constants[0]
const CONSTANTS_SUBJECTS = TABLES.subjects().constants[0]
const STATS: Record<string, unknown> = {}

type Arena = {
	state: GameState
	home: number
	spare: number
}

function systemsOf({ state, empire }: { state: GameState; empire: number }): number[] {
	const found: number[] = []
	state.galaxy.systemOwner.forEach((owner, system) => {
		if (owner === empire) found.push(system)
	})
	return found
}

function claim({ state, system }: { state: GameState; system: number }): void {
	state.claims.push({ claimant: ATTACKER, system, owner: state.galaxy.systemOwner[system]!, day: state.day, cost: 0 })
}

function declare({ state }: { state: GameState }): ReturnType<typeof COMMANDS.apply> {
	return COMMANDS.apply({ state, command: { kind: "declare-war", empire: ATTACKER, target: DEFENDER, goal: "conquest" } })
}

function arena(): Arena {
	const state = quietGame({ seed: SEED, sources: [] })
	RELATIONS.meet({ state, a: ATTACKER, b: DEFENDER })
	const homeColony = state.colonies.find((colony) => colony.empire === DEFENDER)!
	const spare = state.galaxy.systemOwner.findIndex((owner) => owner === -1)
	state.galaxy.systemOwner[spare] = DEFENDER
	state.territory.outposts.push({ empire: DEFENDER, system: spare, hp: OUTPOSTS.OUTPOST_HP, armor: OUTPOSTS.outpostArmor(), weapons: [] })
	state.stockpiles[DEFENDER]!.outposts += 1
	return { state, home: homeColony.system, spare }
}

function warOf({ state }: { state: GameState }) {
	return state.wars.active[0]!
}

function breakOutposts({ state, system }: { state: GameState; system: number }): void {
	for (const outpost of state.territory.outposts) if (outpost.system === system) outpost.hp = 0
}

function rebelArena(): GameState {
	const { state } = arena()
	SUBJECTS.create({ state, overlord: DEFENDER, subject: ATTACKER, preset: "vassal" })
	const record = SUBJECT_RECORDS.of({ state, subject: ATTACKER })!
	record.loyalty = -10
	state.relations.strength[DEFENDER] = 100
	state.relations.strength[ATTACKER] = (100 + 1) * CONSTANTS_SUBJECTS.independencePowerRatio
	return state
}

function declareIndependence({ state }: { state: GameState }): ReturnType<typeof COMMANDS.apply> {
	return COMMANDS.apply({ state, command: { kind: "declare-war", empire: ATTACKER, target: DEFENDER, goal: "independence" } })
}

function exhaust({ state, empire, units }: { state: GameState; empire: number; units: number }): void {
	const scale = 1 + (MODIFIERS.of({ state, scope: { kind: "empire", empire } })["war-exhaustion"] ?? 0)
	WAR_RECORDS.participant({ war: warOf({ state }), empire })!.passiveUnits = units / scale
}

describe("starreach war", () => {
	afterEach(() => {
		REGISTRY.install({ domains: [] })
	})

	afterAll(() => {
		mkdirSync("stats/starreach", { recursive: true })
		writeFileSync("stats/starreach/war-smoke.json", JSON.stringify(STATS, null, 2))
	})

	it("rejects a declaration without a claim and accepts one with a claim, hostile from that moment", () => {
		const { state, home } = arena()
		expect(COMMANDS.validate({ state, command: { kind: "declare-war", empire: ATTACKER, target: DEFENDER, goal: "conquest" } })).toEqual({
			accepted: false,
			reason: "no-casus-belli",
		})
		claim({ state, system: home })
		expect(declare({ state })).toEqual({ accepted: true })
		expect(COMBAT.hostile({ state, a: ATTACKER, b: DEFENDER })).toBe(true)
		expect(RELATIONS.atWar({ state, a: ATTACKER, b: DEFENDER })).toBe(true)
		expect(WAR.offensiveRule({ state, attacker: ATTACKER, defender: DEFENDER })).toBe(true)
		expect(WAR.offensiveRule({ state, attacker: DEFENDER, defender: ATTACKER })).toBe(false)
		expect(COMMANDS.validate({ state, command: { kind: "declare-war", empire: ATTACKER, target: DEFENDER, goal: "conquest" } })).toEqual({
			accepted: false,
			reason: "already-at-war",
		})
	})

	it("calls defensive pacts in and brings a subject with its overlord", () => {
		const { state, home } = arena()
		RELATIONS.add({ state, kind: "defensive-pact", from: DEFENDER, to: BYSTANDER })
		claim({ state, system: home })
		declare({ state })
		expect(WAR_RECORDS.members({ war: warOf({ state }), side: "defenders" })).toEqual([DEFENDER, BYSTANDER])
		expect(COMBAT.hostile({ state, a: ATTACKER, b: BYSTANDER })).toBe(true)
	})

	it("occupies a system once its outposts are destroyed and an enemy fleet is in orbit, and frees it when the owner's fleet takes the orbit", () => {
		const { state, spare } = arena()
		claim({ state, system: spare })
		declare({ state })
		state.fleets.fleets = []
		breakOutposts({ state, system: spare })
		WAR.day({ state, destroyed: [] })
		expect(OCCUPATION.of({ state, system: spare })).toBeUndefined()
		spawnShips({ state, empire: ATTACKER, system: spare, kind: "corvette", count: 2 })
		WAR.day({ state, destroyed: [] })
		expect(OCCUPATION.of({ state, system: spare })).toEqual({ system: spare, owner: DEFENDER, occupier: ATTACKER })
		state.fleets.fleets = []
		spawnShips({ state, empire: DEFENDER, system: spare, kind: "corvette", count: 2 })
		WAR.day({ state, destroyed: [] })
		expect(OCCUPATION.of({ state, system: spare })).toBeUndefined()
		expect(state.territory.outposts.filter((outpost) => outpost.system === spare).every((outpost) => outpost.hp >= OUTPOSTS.OUTPOST_HP / 2)).toBe(true)
	})

	it("occupies a colony once an invasion wins and counts it in the occupied value", () => {
		const { state, home } = arena()
		claim({ state, system: home })
		declare({ state })
		const colony = state.colonies.find((entry) => entry.system === home)!
		state.fleets.fleets = []
		ROSTER.destroy({ state, armies: state.armies.armies.filter((army) => army.colony === colony.id && army.kind === "defense") })
		breakOutposts({ state, system: home })
		spawnShips({ state, empire: ATTACKER, system: home, kind: "corvette", count: 1 })
		WAR.day({ state, destroyed: [] })
		const ship = SHIPS.create({ state, empire: ATTACKER, kind: "transport", design: SHIPS.NO_DESIGN })
		const fleet = FLEETS.spawn({ state, empire: ATTACKER, system: home, role: "transport", ships: [ship] })
		const mods = MODIFIERS.of({ state, scope: { kind: "empire", empire: ATTACKER } })
		ROSTER.create({ state, empire: ATTACKER, kind: "assault", place: "transport", colony: ROSTER.NO_COLONY, ship: ship.id, landingLeft: 0, mods })
		expect(COMMANDS.apply({ state, command: { kind: "invade", empire: ATTACKER, fleet: fleet.id, colony: colony.id } })).toEqual({ accepted: true })
		for (let day = 0; day < 20; day++) ARMIES.day({ state })
		expect(colony.occupier).toBe(ATTACKER)
		expect(WAR_OCCUPATION_VALUE.share({ state, empire: DEFENDER, by: [ATTACKER] })).toBeGreaterThan(0)
		expect(WAR_OCCUPATION_VALUE.share({ state, empire: ATTACKER, by: [DEFENDER] })).toBe(0)
	})

	it("adds exhaustion for destroyed assault armies at a quarter and for lost ships at twice the lost share of naval capacity, none for destroyed defense armies", () => {
		const { state, home } = arena()
		claim({ state, system: home })
		declare({ state })
		const war = warOf({ state })
		const base = WAR_EXHAUSTION.of({ state, war, empire: ATTACKER })
		const mods = MODIFIERS.of({ state, scope: { kind: "empire", empire: ATTACKER } })
		const ships = Array.from({ length: 8 }, () => SHIPS.create({ state, empire: ATTACKER, kind: "transport", design: SHIPS.NO_DESIGN }))
		FLEETS.spawn({ state, empire: ATTACKER, system: systemsOf({ state, empire: ATTACKER })[0]!, role: "transport", ships })
		const created = ships.map((ship) => ROSTER.create({ state, empire: ATTACKER, kind: "assault", place: "transport", colony: ROSTER.NO_COLONY, ship: ship.id, landingLeft: 0, mods }))
		ROSTER.destroy({ state, armies: created.slice(0, 4) })
		const used = NAVAL.used({ state, empire: ATTACKER }) + 4
		WAR_EXHAUSTION.shipLost({ state, war, empire: ATTACKER, navalSize: 4 })
		const armyTerm = (CONSTANTS.warExhaustionArmyKilledMult * 100 * 4) / 8
		const shipTerm = (100 * CONSTANTS.warExhaustionShipKilledMult * 4) / (used + CONSTANTS.warExhaustionNavalCapAdd)
		const scale = 1 + (MODIFIERS.of({ state, scope: { kind: "empire", empire: ATTACKER } })["war-exhaustion"] ?? 0)
		expect(WAR_EXHAUSTION.of({ state, war, empire: ATTACKER })).toBeCloseTo(base + (armyTerm + shipTerm) * scale, 6)
		const defenderBase = WAR_EXHAUSTION.of({ state, war, empire: DEFENDER })
		ROSTER.destroy({ state, armies: state.armies.armies.filter((army) => army.empire === DEFENDER && army.kind === "defense") })
		expect(WAR_EXHAUSTION.of({ state, war, empire: DEFENDER })).toBe(defenderBase)
		STATS.exhaustion = { armyTerm, shipTerm }
	})

	it("returns an unclaimed occupied system, transfers the claimed one with its colony, clears claims and blocks a new declaration for 3600 days", () => {
		const { state, home, spare } = arena()
		claim({ state, system: home })
		declare({ state })
		const colony = state.colonies.find((entry) => entry.system === home)!
		colony.occupier = ATTACKER
		breakOutposts({ state, system: home })
		breakOutposts({ state, system: spare })
		OCCUPATION.set({ state, system: home, occupier: ATTACKER })
		OCCUPATION.set({ state, system: spare, occupier: ATTACKER })
		exhaust({ state, empire: DEFENDER, units: 100 })
		for (const base of state.starbases.bases) base.level = 0
		state.fleets.fleets = state.fleets.fleets.filter((fleet) => fleet.empire !== DEFENDER)
		spawnShips({ state, empire: ATTACKER, system: state.colonies.find((entry) => entry.empire === ATTACKER)!.system, kind: "corvette", count: 5 })
		const start = state.day
		expect(COMMANDS.apply({ state, command: { kind: "offer-peace", empire: ATTACKER, target: DEFENDER, terms: "demand" } })).toEqual({ accepted: true })
		expect(state.wars.active).toHaveLength(0)
		expect(state.galaxy.systemOwner[home]).toBe(ATTACKER)
		expect(colony.empire).toBe(ATTACKER)
		expect(colony.occupier).toBe(COLONY.NO_OCCUPIER)
		expect(state.galaxy.systemOwner[spare]).toBe(DEFENDER)
		expect(OCCUPATION.of({ state, system: spare })).toBeUndefined()
		expect(state.territory.occupied).toHaveLength(0)
		expect(state.claims.filter((entry) => [entry.claimant, entry.owner].includes(DEFENDER) && [entry.claimant, entry.owner].includes(ATTACKER))).toHaveLength(0)
		expect(COMBAT.hostile({ state, a: ATTACKER, b: DEFENDER })).toBe(false)
		expect(RELATIONS.atWar({ state, a: ATTACKER, b: DEFENDER })).toBe(false)
		expect(state.wars.records[0]).toMatchObject({ outcome: "attackers-won", how: "agreed", systemsTransferred: 1, systemsReturned: 1, coloniesTransferred: 1 })
		const target = systemsOf({ state, empire: DEFENDER })[0]!
		claim({ state, system: target })
		state.day = start + CONSTANTS.truceDays - 1
		expect(COMMANDS.validate({ state, command: { kind: "declare-war", empire: ATTACKER, target: DEFENDER, goal: "conquest" } })).toEqual({ accepted: false, reason: "truce" })
		state.day = start + CONSTANTS.truceDays
		expect(COMMANDS.validate({ state, command: { kind: "declare-war", empire: ATTACKER, target: DEFENDER, goal: "conquest" } })).toEqual({ accepted: true })
		STATS.peace = state.wars.records[0]
	})

	it("refuses a demand while the loser is fresh and a status quo while the recipient is ahead, enforces a status quo after 24 months at 100 exhaustion", () => {
		const { state, home } = arena()
		claim({ state, system: home })
		declare({ state })
		expect(COMMANDS.validate({ state, command: { kind: "offer-peace", empire: ATTACKER, target: DEFENDER, terms: "demand" } })).toEqual({ accepted: false, reason: "refused" })
		const colony = state.colonies.find((entry) => entry.empire === ATTACKER)!
		colony.occupier = DEFENDER
		expect(COMMANDS.validate({ state, command: { kind: "offer-peace", empire: ATTACKER, target: DEFENDER, terms: "status-quo" } })).toEqual({ accepted: false, reason: "refused" })
		colony.occupier = COLONY.NO_OCCUPIER
		exhaust({ state, empire: DEFENDER, units: 100 })
		const war = warOf({ state })
		for (let month = 0; month < CONSTANTS.enforceStatusQuoMonths - 1; month++) WAR.registration.monthlySteps[0]!({ state })
		expect(state.wars.active).toHaveLength(1)
		WAR.registration.monthlySteps[0]!({ state })
		expect(state.wars.active).toHaveLength(0)
		expect(state.wars.records[0]).toMatchObject({ id: war.id, outcome: "status-quo", how: "forced" })
	})

	it("humiliation gives the winner influence and marks the loser for 3600 days", () => {
		const { state } = arena()
		RELATIONS.add({ state, kind: "rival", from: ATTACKER, to: DEFENDER })
		expect(COMMANDS.apply({ state, command: { kind: "declare-war", empire: ATTACKER, target: DEFENDER, goal: "humiliation" } })).toEqual({ accepted: true })
		const before = state.stockpiles[ATTACKER]!.resources.influence
		const clean = MODIFIERS.of({ state, scope: { kind: "empire", empire: DEFENDER } })["diplomatic-weight"] ?? 0
		const cleanInfluence = MODIFIERS.of({ state, scope: { kind: "empire", empire: DEFENDER } })["influence-mult"] ?? 0
		WAR_PEACE.settle({ state, war: warOf({ state }), winner: "attackers", how: "agreed" })
		MODIFIERS.invalidate()
		expect(state.stockpiles[ATTACKER]!.resources.influence).toBeCloseTo(before + CONSTANTS.humiliationInfluence, 6)
		expect(state.wars.humiliations).toEqual([{ empire: DEFENDER, until: state.day + CONSTANTS.humiliatedDays }])
		expect(MODIFIERS.of({ state, scope: { kind: "empire", empire: DEFENDER } })["diplomatic-weight"]).toBeCloseTo(clean + TABLES.war().humiliatedModifiers.find((entry) => entry.key === "diplomatic-weight")!.value, 9)
		expect(MODIFIERS.of({ state, scope: { kind: "empire", empire: DEFENDER } })["influence-mult"]).toBeCloseTo(cleanInfluence - 0.33, 9)
	})

	it("subjugation makes the loser a subject of the winner", () => {
		const { state } = arena()
		state.wars.active.push({
			id: 99,
			attacker: ATTACKER,
			defender: DEFENDER,
			casusBelli: "subjugation",
			attackerGoal: "subjugation",
			defenderGoal: "humiliation",
			start: state.day,
			participants: [],
			battles: [],
			samples: [],
		})
		const war = warOf({ state })
		WAR_RECORDS.enroll({ state, war, empire: ATTACKER, side: "attackers" })
		WAR_RECORDS.enroll({ state, war, empire: DEFENDER, side: "defenders" })
		WAR_RECORDS.link({ state, war })
		WAR_PEACE.settle({ state, war, winner: "attackers", how: "agreed" })
		expect(SUBJECT_RECORDS.overlordOf({ state, subject: DEFENDER })).toBe(ATTACKER)
		expect(SUBJECTS.canDeclareWar({ state, empire: DEFENDER })).toBe(false)
		expect(state.wars.records[0]).toMatchObject({ subjugated: true })
	})

	it("the war AI holds transports back until a system with an enemy colony is occupied, then sends and lands them only with the defenders' power (ENEMY_ARMY_POWER_MULT)", () => {
		const { state, home } = arena()
		claim({ state, system: home })
		declare({ state })
		const origin = state.colonies.find((colony) => colony.empire === ATTACKER)!.system
		const colony = state.colonies.find((entry) => entry.system === home && entry.empire === DEFENDER)!
		const defenders = ARMIES.power({ state, armies: ARMIES.at({ state, colony: colony.id }) })
		const ships = Array.from({ length: 40 }, () => SHIPS.create({ state, empire: ATTACKER, kind: "transport", design: SHIPS.NO_DESIGN }))
		const fleet = FLEETS.spawn({ state, empire: ATTACKER, system: origin, role: "transport", ships })
		for (const ship of ships) {
			ROSTER.create({ state, empire: ATTACKER, kind: "assault", place: "transport", colony: ROSTER.NO_COLONY, ship: ship.id, landingLeft: 0, mods: MODIFIERS.of({ state, scope: { kind: "empire", empire: ATTACKER } }) })
		}
		expect(ARMIES.power({ state, armies: ARMIES.carried({ state, fleet: fleet.id }) })).toBeGreaterThan(AI_WAR_CAMPAIGN.AI_INVASION_POWER_RATIO * defenders)
		AI_WAR.step({ state })
		expect(fleet.travelLeft === 0 && fleet.route.length === 0).toBe(true)
		OCCUPATION.set({ state, system: home, occupier: ATTACKER })
		AI_WAR.step({ state })
		expect(fleet.travelLeft > 0 || fleet.route.length > 0).toBe(true)
		fleet.system = home
		fleet.route = []
		fleet.travelLeft = 0
		AI_WAR.step({ state })
		expect(ARMIES.carried({ state, fleet: fleet.id })).toHaveLength(0)
		expect(state.armies.armies.some((army) => army.empire === ATTACKER && army.place === "landing" && army.colony === colony.id)).toBe(true)
	})

	it("the war AI keeps transports home when their power is below the defenders'", () => {
		const { state, home } = arena()
		claim({ state, system: home })
		declare({ state })
		OCCUPATION.set({ state, system: home, occupier: ATTACKER })
		const origin = state.colonies.find((colony) => colony.empire === ATTACKER)!.system
		const ships = [SHIPS.create({ state, empire: ATTACKER, kind: "transport", design: SHIPS.NO_DESIGN })]
		const fleet = FLEETS.spawn({ state, empire: ATTACKER, system: origin, role: "transport", ships })
		ROSTER.create({ state, empire: ATTACKER, kind: "assault", place: "transport", colony: ROSTER.NO_COLONY, ship: ships[0]!.id, landingLeft: 0, mods: MODIFIERS.of({ state, scope: { kind: "empire", empire: ATTACKER } }) })
		AI_WAR.step({ state })
		expect(fleet.travelLeft === 0 && fleet.route.length === 0).toBe(true)
	})

	it("a subject at negative loyalty with enough power becomes independence-ready and may declare the independence goal", () => {
		const state = rebelArena()
		expect(SUBJECTS.independenceReady({ state, subject: ATTACKER })).toBe(true)
		SUBJECT_RECORDS.of({ state, subject: ATTACKER })!.loyalty = 0
		expect(SUBJECTS.independenceReady({ state, subject: ATTACKER })).toBe(false)
		expect(declareIndependence({ state })).toEqual({ accepted: false, reason: "no-casus-belli" })
		SUBJECT_RECORDS.of({ state, subject: ATTACKER })!.loyalty = -10
		state.relations.strength[ATTACKER] = (100 + 1) * CONSTANTS_SUBJECTS.independencePowerRatio * 0.9
		expect(SUBJECTS.independenceReady({ state, subject: ATTACKER })).toBe(false)
		state.relations.strength[ATTACKER] = (100 + 1) * CONSTANTS_SUBJECTS.independencePowerRatio
		expect(declareIndependence({ state })).toEqual({ accepted: true })
		expect(warOf({ state })).toMatchObject({ attacker: ATTACKER, defender: DEFENDER, attackerGoal: "independence" })
	})

	it("a won independence war releases the subject and sets a truce, a lost one leaves it a subject", () => {
		const won = rebelArena()
		declareIndependence({ state: won })
		WAR_PEACE.settle({ state: won, war: warOf({ state: won }), winner: "attackers", how: "agreed" })
		expect(SUBJECT_RECORDS.of({ state: won, subject: ATTACKER })).toBeUndefined()
		expect(RELATIONS.holds({ state: won, kind: "subject", from: DEFENDER, to: ATTACKER })).toBe(false)
		expect(SUBJECTS.canDeclareWar({ state: won, empire: ATTACKER })).toBe(true)
		expect(WAR_RECORDS.truceBetween({ state: won, a: ATTACKER, b: DEFENDER })).toBe(true)
		expect(won.wars.records[0]).toMatchObject({ released: true, outcome: "attackers-won" })
		const lost = rebelArena()
		declareIndependence({ state: lost })
		WAR_PEACE.settle({ state: lost, war: warOf({ state: lost }), winner: "defenders", how: "agreed" })
		expect(SUBJECT_RECORDS.overlordOf({ state: lost, subject: ATTACKER })).toBe(DEFENDER)
		expect(RELATIONS.holds({ state: lost, kind: "subject", from: DEFENDER, to: ATTACKER })).toBe(true)
		expect(SUBJECTS.canDeclareWar({ state: lost, empire: ATTACKER })).toBe(false)
		expect(WAR_RECORDS.truceBetween({ state: lost, a: ATTACKER, b: DEFENDER })).toBe(true)
		expect(lost.wars.records[0]).toMatchObject({ released: false, outcome: "defenders-won" })
	})

	it("values a system at base + planets + pops + an upgraded starbase and takes the occupied share of the owner's total", () => {
		const { state, home, spare } = arena()
		claim({ state, system: home })
		declare({ state })
		STARBASE_RECORDS.ensure({ state, system: spare, empire: DEFENDER }).level = 1
		let total = 0
		for (const system of systemsOf({ state, empire: DEFENDER })) {
			const colonies = state.colonies.filter((entry) => entry.system === system && entry.empire === DEFENDER)
			const pops = colonies.reduce((sum, entry) => sum + COLONY.totalPops({ groups: entry.groups }), 0)
			const upgraded = state.starbases.bases.some((base) => base.system === system && base.empire === DEFENDER && base.level > 0)
			total += CONSTANTS.occupationBaseValue + CONSTANTS.occupationPlanetValue * colonies.length + CONSTANTS.occupationPopValue * pops + (upgraded ? CONSTANTS.occupationStarbaseValue : 0)
		}
		breakOutposts({ state, system: spare })
		OCCUPATION.set({ state, system: spare, occupier: ATTACKER })
		const spareValue = CONSTANTS.occupationBaseValue + CONSTANTS.occupationStarbaseValue
		expect(WAR_OCCUPATION_VALUE.share({ state, empire: DEFENDER, by: [ATTACKER] })).toBeCloseTo(spareValue / total, 9)
		expect(WAR_EXHAUSTION.parts({ state, war: warOf({ state }), empire: DEFENDER }).occupation).toBeCloseTo((100 * spareValue) / total, 9)
	})

	it("accrues passive exhaustion monthly from both sides' naval use, stops at the cutoff, and adds attrition and hopeless-war scaling while all colonies are occupied", () => {
		const { state, home } = arena()
		claim({ state, system: home })
		declare({ state })
		const war = warOf({ state })
		const entry = WAR_RECORDS.participant({ war, empire: ATTACKER })!
		const size = NAVAL.used({ state, empire: ATTACKER }) + NAVAL.used({ state, empire: DEFENDER })
		const monthly = (100 * CONSTANTS.passiveYearlyFit) / (CONSTANTS.warExhaustionNavalCapAdd + CONSTANTS.warExhaustionPassiveWarSizeDiv * size) / 12
		WAR_EXHAUSTION.month({ state, war })
		expect(entry.passiveUnits).toBeCloseTo(monthly, 9)
		expect(entry.attritionUnits).toBe(0)
		for (const colony of state.colonies) if (colony.empire === ATTACKER) colony.occupier = DEFENDER
		WAR_EXHAUSTION.month({ state, war })
		WAR_EXHAUSTION.month({ state, war })
		expect(entry.attritionUnits).toBeCloseTo(2 * 100 * CONSTANTS.warExhaustionFullOccupationAttrition, 9)
		expect(entry.hopelessMonths).toBe(2)
		for (const colony of state.colonies) if (colony.empire === ATTACKER) colony.occupier = COLONY.NO_OCCUPIER
		WAR_EXHAUSTION.month({ state, war })
		expect(entry.hopelessMonths).toBe(0)
		exhaust({ state, empire: ATTACKER, units: 100 })
		const capped = entry.passiveUnits
		WAR_EXHAUSTION.month({ state, war })
		expect(entry.passiveUnits).toBe(capped)
		STATS.passiveMonthly = monthly
	})

	it("scores peace acceptance from exhaustion, occupation, navy, the status quo, high exhaustion, stale wars, surrender and claims", () => {
		const { state, home } = arena()
		claim({ state, system: home })
		declare({ state })
		const war = warOf({ state })
		const quo = () => WAR_PEACE.acceptance({ state, war, side: "defenders", terms: "status-quo" })
		const demand = () => WAR_PEACE.acceptance({ state, war, side: "defenders", terms: "demand" })
		exhaust({ state, empire: DEFENDER, units: 0 })
		const fresh = quo()
		exhaust({ state, empire: DEFENDER, units: 60 })
		expect(quo() - fresh).toBeCloseTo(CONSTANTS.peaceWarExhaustionFactor * 0.6, 9)
		exhaust({ state, empire: DEFENDER, units: 100 })
		expect(quo() - fresh).toBeCloseTo(CONSTANTS.peaceWarExhaustionFactor + CONSTANTS.peaceHighWeStatusQuoFactor, 9)
		exhaust({ state, empire: DEFENDER, units: 0 })
		WAR_RECORDS.participant({ war, empire: DEFENDER })!.staleCount = CONSTANTS.staleWarTimer
		expect(quo() - fresh).toBeCloseTo(CONSTANTS.peaceStaleWarStatusQuoFactor, 9)
		WAR_RECORDS.participant({ war, empire: DEFENDER })!.staleCount = 0
		const upgraded = state.starbases.bases.some((base) => base.system === home && base.level > 0)
		const claims = CONSTANTS.peaceDefendingClaimSystemFactor + CONSTANTS.peaceDefendingClaimPlanetFactor + (upgraded ? CONSTANTS.peaceDefendingClaimStarbaseFactor : 0)
		expect(demand() - fresh).toBeCloseTo(CONSTANTS.peaceDemandSurrenderFactor - CONSTANTS.peaceStatusQuoFactor + claims, 9)
		expect(fresh).toBeLessThan(0)
	})

	it("a status quo in a subjugation war turns the occupied systems into a new subject of the attacker (release_occupied_systems_on_status_quo)", () => {
		const { state, home, spare } = arena()
		claim({ state, system: home })
		declare({ state })
		state.claims = []
		const war = warOf({ state })
		war.attackerGoal = "subjugation"
		state.colonies.find((colony) => colony.system === home)!.occupier = ATTACKER
		OCCUPATION.set({ state, system: home, occupier: ATTACKER })
		const before = state.galaxy.homes.length
		WAR_PEACE.settle({ state, war, winner: null, how: "agreed" })
		expect(state.galaxy.homes.length).toBe(before + 1)
		expect(state.galaxy.systemOwner[home]).toBe(before)
		expect(state.galaxy.systemOwner[spare]).toBe(DEFENDER)
		expect(SUBJECT_RECORDS.overlordOf({ state, subject: before })).toBe(ATTACKER)
		expect(state.wars.active).toHaveLength(0)
		expect(state.wars.records[0]).toMatchObject({ outcome: "status-quo", systemsTransferred: 1, coloniesTransferred: 1 })
	})

	it("an attacker goes on the offensive only with ENEMY_FLEET_POWER_MULT times the enemy fleet power", () => {
		const { state, home } = arena()
		claim({ state, system: home })
		declare({ state })
		const war = warOf({ state })
		const base = state.colonies.find((colony) => colony.empire === ATTACKER)!.system
		state.fleets.fleets = []
		spawnShips({ state, empire: DEFENDER, system: home, kind: "corvette", count: 10 })
		const needed = CONSTANTS.enemyFleetPowerMult * FLEET_POWER.ofEmpire({ state, empire: DEFENDER })
		spawnShips({ state, empire: ATTACKER, system: base, kind: "corvette", count: 1 })
		while (FLEET_POWER.ofEmpire({ state, empire: ATTACKER }) < needed) {
			expect(AI_WAR_TARGETS.objective({ state, empire: ATTACKER, war })).toBeUndefined()
			spawnShips({ state, empire: ATTACKER, system: base, kind: "corvette", count: 1 })
		}
		expect(AI_WAR_TARGETS.objective({ state, empire: ATTACKER, war })).toBeDefined()
	})

	it("an empire left with no systems is eliminated and its wars end", () => {
		const { state, home } = arena()
		claim({ state, system: home })
		declare({ state })
		for (const system of systemsOf({ state, empire: DEFENDER })) {
			state.galaxy.systemOwner[system] = ATTACKER
		}
		WAR.registration.monthlySteps[0]!({ state })
		expect(state.wars.eliminated).toEqual([DEFENDER])
		expect(state.wars.active).toHaveLength(0)
		expect(state.wars.records[0]).toMatchObject({ outcome: "attackers-won", how: "eliminated" })
		expect(state.fleets.fleets.some((fleet) => fleet.empire === DEFENDER)).toBe(false)
	})

})
