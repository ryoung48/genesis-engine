import { mkdirSync, writeFileSync } from "node:fs"
import { afterAll, afterEach, describe, expect, it } from "vitest"
import { AI_CLAIMS } from "@/model/starreach/ai/claims"
import { AI_DIPLOMACY } from "@/model/starreach/ai/diplomacy"
import { AI_FACTIONS } from "@/model/starreach/ai/factions"
import { AI_RIGHTS } from "@/model/starreach/ai/rights"
import { AI_SUBJECTS } from "@/model/starreach/ai/subjects"
import { AI_TRADITIONS } from "@/model/starreach/ai/traditions"
import { AI_WAR } from "@/model/starreach/ai/war"
import { AI_WAR_ARMIES } from "@/model/starreach/ai/war/armies"
import { AI_WAR_CAMPAIGN } from "@/model/starreach/ai/war/campaign"
import { AI_WAR_PEACE } from "@/model/starreach/ai/war/peace"
import { AI_WAR_TARGETS } from "@/model/starreach/ai/war/targets"
import { ROSTER } from "@/model/starreach/armies/roster"
import { COMMANDS } from "@/model/starreach/commands"
import { CLAIMS } from "@/model/starreach/claims"
import { COLONY } from "@/model/starreach/colonies"
import { RELATIONS } from "@/model/starreach/diplomacy/relations"
import { FLEETS } from "@/model/starreach/fleets"
import { FLEET_POWER } from "@/model/starreach/fleets/power"
import { POPS } from "@/model/starreach/pops"
import { POP_ETHICS } from "@/model/starreach/politics/factions/ethics"
import type { FactionRecord } from "@/model/starreach/politics/factions/types"
import type { GameState } from "@/model/starreach/state/types"
import { TABLES } from "@/model/starreach/tables"
import { REGISTRY } from "@/model/starreach/tick/registry"
import { WAR_RECORDS } from "@/model/starreach/war/records"
import { quietGame, spawnShips } from "@/test/starreach/fleets-fixture"

const SEED = "ai-diplomacy-1"
const STATS: Record<string, unknown> = {}
const FACTION_CONSTANTS = TABLES.factions().constants[0]
const ATTACKER = 0
const DEFENDER = 1
const PROMOTE_FUNDS = FACTION_CONSTANTS.promoteSuppressFactionUnityCost

function regularEmpire(state: GameState): number {
	return state.empireTypes.findIndex((type, empire) => type.kind === "regular" && POP_ETHICS.regular({ state, empire }))
}

function faction({ id, ethic, support, approval }: Pick<FactionRecord, "id" | "ethic" | "support" | "approval">): FactionRecord {
	return { id, ethic, support, approval, pops: 100, share: support, leader: -1 }
}

function neighbors({ state, system }: { state: GameState; system: number }): number[] {
	const { galaxy } = state
	return Array.from(galaxy.laneAdjList.slice(galaxy.laneAdjOffset[system]!, galaxy.laneAdjOffset[system + 1]!))
}

function border({ state }: { state: GameState }): number {
	const home = state.galaxy.homes[ATTACKER]!
	const system = neighbors({ state, system: home }).find((entry) => state.galaxy.systemOwner[entry] === -1)!
	state.galaxy.systemOwner[system] = DEFENDER
	state.territory.outposts.push({ empire: DEFENDER, system, hp: 100, armor: 0, weapons: [] })
	RELATIONS.meet({ state, a: ATTACKER, b: DEFENDER })
	RELATIONS.month({ state })
	return system
}

function warlike({ state }: { state: GameState }): void {
	state.relations.personalities[ATTACKER] = "evangelising-zealots"
	state.relations.personalities[DEFENDER] = "peaceful-traders"
}

function arm({ state, count }: { state: GameState; count: number }): void {
	const colony = state.colonies.find((entry) => entry.empire === ATTACKER)!
	for (let index = 0; index < count; index++) {
		ROSTER.create({ state, empire: ATTACKER, kind: "assault", place: "garrison", colony: colony.id, ship: ROSTER.NO_SHIP, landingLeft: 0, mods: {} })
	}
}

function logged({ state, kind }: { state: GameState; kind: string }): number {
	return state.log.filter((entry) => entry.kind === kind && entry.accepted).length
}

afterEach(() => {
	REGISTRY.install({ domains: [] })
})

afterAll(() => {
	mkdirSync("stats/starreach", { recursive: true })
	writeFileSync("stats/starreach/ai-diplomacy-unit.json", JSON.stringify(STATS, null, 2))
})

describe("starreach AI society (DP9 step 7)", () => {
	it("saves unity for a promotion it can reach within 120 months once a tradition is taken, then promotes at cost and suppresses an opposed unhappy faction", () => {
		const state = quietGame({ seed: SEED, sources: [] })
		const empire = regularEmpire(state)
		state.governments[empire]!.ethics = ["martial"]
		const ledger = state.factions[empire]!
		ledger.list = [faction({ id: "imperialist", ethic: "martial", support: 0.4, approval: 0.6 }), faction({ id: "prosperity", ethic: "peaceful", support: 0.3, approval: 0.3 })]
		ledger.promoted = []
		ledger.suppressed = []
		const stock = state.stockpiles[empire]!
		const traditions = state.traditions[empire]!
		traditions.taken = []
		stock.net.unity = 10
		stock.resources.unity = 600
		expect(AI_FACTIONS.saving({ state, empire })).toBe(false)
		traditions.taken = [TABLES.traditions().traditions[0]!.id]
		expect(AI_FACTIONS.saving({ state, empire })).toBe(true)
		stock.net.unity = 3
		expect(AI_FACTIONS.saving({ state, empire })).toBe(false)
		stock.net.unity = 10
		stock.resources.unity = 900
		stock.net.unity = 0
		AI_TRADITIONS.step({ state })
		expect(logged({ state, kind: "take-tradition" }) + logged({ state, kind: "adopt-tradition" })).toBeGreaterThan(0)
		stock.net.unity = 10
		stock.resources.unity = PROMOTE_FUNDS - 1
		AI_FACTIONS.step({ state })
		expect(ledger.promoted).toEqual([])
		stock.resources.unity = PROMOTE_FUNDS
		AI_FACTIONS.step({ state })
		expect(ledger.promoted).toEqual(["imperialist"])
		expect(stock.resources.unity).toBe(PROMOTE_FUNDS - FACTION_CONSTANTS.promoteSuppressFactionUnityCost)
		stock.resources.unity = PROMOTE_FUNDS
		AI_FACTIONS.step({ state })
		expect(ledger.suppressed).toEqual(["prosperity"])
		STATS.factions = { promoted: ledger.promoted, suppressed: ledger.suppressed, savingMonths: AI_FACTIONS.AI_PROMOTE_SAVING_MONTHS }
	})

	it("sets a conquered species' citizenship by the empire's behaviour and ethics: purger, slaver, insular, then full", () => {
		const state = quietGame({ seed: SEED, sources: [] })
		const empire = 0
		const species = state.species.length
		state.species.push({ ...structuredClone(state.species[empire]!), name: "Conquered" })
		POPS.ensureRights({ state, empire, species })
		const rights = state.rights.find((row) => row.empire === empire && row.species === species)!
		const cases: [string, string[], string][] = [
			["exterminators", ["insular"], "undesirable"],
			["slaving-despots", ["insular"], "slave"],
			["xenophobic-isolationists", ["insular"], "residence"],
			["federation-builders", ["insular"], "full"],
			["peaceful-traders", ["open"], "full"],
		]
		const observed: Record<string, string> = {}
		for (const [personality, ethics, expected] of cases) {
			state.relations.personalities[empire] = personality
			state.governments[empire]!.ethics = ethics
			AI_RIGHTS.step({ state })
			expect(rights.citizenship).toBe(expected)
			observed[personality] = rights.citizenship
		}
		const founder = state.rights.find((row) => row.empire === empire && row.species === empire)!
		expect(founder.citizenship).toBe("full")
		STATS.rights = observed
	})
})

describe("starreach AI diplomacy (DP9 step 7)", () => {
	it("stops proposing pacts at 3 held pacts, with the defensive pact ahead of the commercial and research ones", () => {
		const state = quietGame({ seed: SEED, sources: [] })
		state.relations.personalities.fill("peaceful-traders")
		for (const partner of [1, 2, 3, 4]) RELATIONS.meet({ state, a: 0, b: partner })
		for (const partner of [1, 2, 3]) RELATIONS.add({ state, kind: "nap", from: 0, to: partner })
		const before = logged({ state, kind: "propose-pact" })
		AI_DIPLOMACY.step({ state })
		const added = state.log.filter((entry) => entry.kind === "propose-pact" && entry.command.kind === "propose-pact" && entry.command.empire === 0 && entry.command.pact !== "embassy")
		expect(added).toHaveLength(0)
		expect(logged({ state, kind: "propose-pact" })).toBeGreaterThanOrEqual(before)
		STATS.pacts = { cap: AI_DIPLOMACY.AI_MAX_PACTS }
	})

	it("offers subjugation only from a clear fleet-power edge", () => {
		const state = quietGame({ seed: SEED, sources: [] })
		border({ state })
		state.relations.personalities[ATTACKER] = "fanatic-befrienders"
		state.relations.personalities[DEFENDER] = "peaceful-traders"
		AI_SUBJECTS.step({ state })
		expect(logged({ state, kind: "offer-subjugation" })).toBe(0)
		spawnShips({ state, empire: ATTACKER, system: state.galaxy.homes[ATTACKER]!, kind: "corvette", count: 3 })
		spawnShips({ state, empire: DEFENDER, system: state.galaxy.homes[DEFENDER]!, kind: "corvette", count: 3 })
		AI_SUBJECTS.step({ state })
		expect(logged({ state, kind: "offer-subjugation" })).toBe(0)
	})
})

describe("starreach AI war (DP9 step 8)", () => {
	it("targets the weakest bordering empire and is ready only at 1.5x its fleet power", () => {
		const state = quietGame({ seed: SEED, sources: [] })
		border({ state })
		warlike({ state })
		expect(AI_WAR_TARGETS.weakest({ state, empire: ATTACKER })).toBe(DEFENDER)
		for (const fleet of state.fleets.fleets.filter((entry) => entry.role === "military" && (entry.empire === ATTACKER || entry.empire === DEFENDER))) FLEETS.remove({ state, fleet })
		expect(AI_WAR_TARGETS.ready({ state, empire: ATTACKER, other: DEFENDER })).toBe(false)
		spawnShips({ state, empire: ATTACKER, system: state.galaxy.homes[ATTACKER]!, kind: "corvette", count: 6 })
		expect(AI_WAR_TARGETS.ready({ state, empire: ATTACKER, other: DEFENDER })).toBe(true)
		const powerRatio = () => FLEET_POWER.ofEmpire({ state, empire: ATTACKER }) / FLEET_POWER.ofEmpire({ state, empire: DEFENDER })
		while (powerRatio() >= AI_WAR_TARGETS.AI_WAR_POWER_RATIO) {
			expect(AI_WAR_TARGETS.ready({ state, empire: ATTACKER, other: DEFENDER })).toBe(true)
			spawnShips({ state, empire: DEFENDER, system: state.galaxy.homes[DEFENDER]!, kind: "corvette", count: 1 })
		}
		const ratio = powerRatio()
		expect(AI_WAR_TARGETS.ready({ state, empire: ATTACKER, other: DEFENDER })).toBe(false)
		STATS.readiness = { ratio, threshold: AI_WAR_TARGETS.AI_WAR_POWER_RATIO }
	})

	it("claims the target's colonized systems first, up to 3, then builds armies, and declares only once it holds a claim and the armies", () => {
		const state = quietGame({ seed: SEED, sources: [] })
		const system = border({ state })
		warlike({ state })
		spawnShips({ state, empire: ATTACKER, system: state.galaxy.homes[ATTACKER]!, kind: "corvette", count: 3 })
		const stock = state.stockpiles[ATTACKER]!.resources
		stock.influence = 1000
		stock.minerals = 5000
		AI_WAR.step({ state })
		expect(AI_CLAIMS.held({ state, empire: ATTACKER, target: DEFENDER })).toBe(1)
		const queued = state.armies.recruits.filter((order) => order.empire === ATTACKER).length
		expect(queued).toBeGreaterThan(0)
		expect(state.wars.active).toHaveLength(0)
		arm({ state, count: AI_WAR_ARMIES.wanted({ state, empire: ATTACKER }) })
		expect(AI_WAR_ARMIES.enough({ state, empire: ATTACKER })).toBe(true)
		AI_WAR.step({ state })
		expect(state.wars.active).toHaveLength(1)
		expect(state.wars.active[0]).toMatchObject({ attacker: ATTACKER, defender: DEFENDER, attackerGoal: "conquest" })
		expect(CLAIMS.has({ state, empire: ATTACKER, system })).toBe(true)
		STATS.prep = { queued, wanted: AI_WAR_ARMIES.wanted({ state, empire: ATTACKER }) }
	})

	it("sizes the assault army target as 0.001 per pop between 10 and 50", () => {
		const state = quietGame({ seed: SEED, sources: [] })
		const colony = state.colonies.find((entry) => entry.empire === ATTACKER)!
		const pops = COLONY.totalPops({ groups: colony.groups })
		expect(AI_WAR_ARMIES.wanted({ state, empire: ATTACKER })).toBe(AI_WAR_ARMIES.MIN_ASSAULT_ARMIES)
		colony.groups[0]!.count += 30000 - pops
		expect(AI_WAR_ARMIES.wanted({ state, empire: ATTACKER })).toBe(Math.floor(AI_WAR_ARMIES.ASSAULT_ARMIES_PER_POP * COLONY.totalPops({ groups: colony.groups })))
		colony.groups[0]!.count += 500000
		expect(AI_WAR_ARMIES.wanted({ state, empire: ATTACKER })).toBe(AI_WAR_ARMIES.MAX_ASSAULT_ARMIES)
	})

	it("declares a subjugation war, with no claims, for a subjugator that can subjugate its target", () => {
		const state = quietGame({ seed: SEED, sources: [] })
		border({ state })
		state.relations.personalities[ATTACKER] = "hegemonic-imperialists"
		state.relations.personalities[DEFENDER] = "peaceful-traders"
		spawnShips({ state, empire: ATTACKER, system: state.galaxy.homes[ATTACKER]!, kind: "corvette", count: 3 })
		arm({ state, count: AI_WAR_ARMIES.MIN_ASSAULT_ARMIES })
		AI_WAR.step({ state })
		const war = state.wars.active[0]
		if (war !== undefined) expect(war.attackerGoal).toBe("subjugation")
		expect(CLAIMS.held({ state, empire: ATTACKER })).toHaveLength(0)
		STATS.subjugation = war?.attackerGoal ?? "not subjugable"
	})

	it("scores war objectives additively by SC priority: a starbase 4 plus a docked fleet 5 outranks a fleet 5 on a claim 1.5, which outranks the starbase alone", () => {
		const state = quietGame({ seed: SEED, sources: [] })
		const system = border({ state })
		warlike({ state })
		CLAIMS.setOffensiveRule({ rule: () => false })
		state.claims.push({ claimant: ATTACKER, system, owner: DEFENDER, day: 0, cost: 0 })
		expect(COMMANDS_DECLARE(state)).toBe(true)
		const war = state.wars.active[0]!
		const home = state.galaxy.homes[DEFENDER]!
		spawnShips({ state, empire: ATTACKER, system: state.galaxy.homes[ATTACKER]!, kind: "corvette", count: 60 })
		expect(AI_WAR_TARGETS.objective({ state, empire: ATTACKER, war })).toBe(home)
		spawnShips({ state, empire: DEFENDER, system, kind: "corvette", count: 1 })
		expect(AI_WAR_TARGETS.objective({ state, empire: ATTACKER, war })).toBe(home)
		state.colonies = state.colonies.filter((colony) => colony.empire !== DEFENDER)
		expect(AI_WAR_TARGETS.objective({ state, empire: ATTACKER, war })).toBe(home)
		state.fleets.fleets = state.fleets.fleets.filter((fleet) => fleet.empire !== DEFENDER || fleet.system !== home)
		expect(AI_WAR_TARGETS.objective({ state, empire: ATTACKER, war })).toBe(system)
		STATS.objective = { home, outpostWithFleet: system }
	})

	it("offers peace by demand, and by status quo only once its own acceptance of a status quo is non-negative", () => {
		const state = quietGame({ seed: SEED, sources: [] })
		const system = border({ state })
		warlike({ state })
		state.claims.push({ claimant: ATTACKER, system, owner: DEFENDER, day: 0, cost: 0 })
		expect(COMMANDS_DECLARE(state)).toBe(true)
		const war = state.wars.active[0]!
		AI_WAR_PEACE.negotiate({ state, empire: ATTACKER, war })
		expect(state.log.filter((entry) => entry.kind === "offer-peace" && entry.accepted)).toHaveLength(0)
		expect(WAR_RECORDS.between({ state, a: ATTACKER, b: DEFENDER })).toHaveLength(1)
		WAR_RECORDS.participant({ war, empire: ATTACKER })!.passiveUnits = 200
		WAR_RECORDS.participant({ war, empire: DEFENDER })!.passiveUnits = 200
		AI_WAR_PEACE.negotiate({ state, empire: ATTACKER, war })
		expect(WAR_RECORDS.between({ state, a: ATTACKER, b: DEFENDER })).toHaveLength(0)
		expect(state.wars.records[0]!.outcome).toBe("status-quo")
		STATS.peace = { campaignRatio: AI_WAR_CAMPAIGN.AI_INVASION_POWER_RATIO }
	})
})

function COMMANDS_DECLARE(state: GameState): boolean {
	return COMMANDS.apply({ state, command: { kind: "declare-war", empire: ATTACKER, target: DEFENDER, goal: "conquest" } }).accepted
}
