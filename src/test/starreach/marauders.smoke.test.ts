import { beforeAll, describe, expect, it } from "vitest"
import { CRISIS } from "@/model/starreach/actors/crisis"
import { ACTOR_FLEETS } from "@/model/starreach/actors/fleet"
import { CLANS } from "@/model/starreach/actors/marauders/clans"
import { MARAUDER_FLAGS } from "@/model/starreach/actors/marauders/flags"
import { HIRING } from "@/model/starreach/actors/marauders/hiring"
import { KHAN } from "@/model/starreach/actors/marauders/khan"
import { ARMIES } from "@/model/starreach/armies"
import { BOMBARDED } from "@/model/starreach/bombarded"
import { DEVASTATION } from "@/model/starreach/armies/devastation"
import { RAIDS } from "@/model/starreach/actors/marauders/raids"
import { ACTOR_ROSTER } from "@/model/starreach/actors/roster"
import { AI_CRISIS } from "@/model/starreach/ai/crisis"
import { COLONY } from "@/model/starreach/colonies"
import { RELATIONS } from "@/model/starreach/diplomacy/relations"
import { FLEETS } from "@/model/starreach/fleets"
import { STARREACH_GENERATION } from "@/model/starreach/generation"
import type { GameState } from "@/model/starreach/state/types"
import { TABLES } from "@/model/starreach/tables"
import { REGISTRY } from "@/model/starreach/tick/registry"
import { WAR } from "@/model/starreach/war"
import { WAR_RECORDS } from "@/model/starreach/war/records"

const DAYS_PER_YEAR = 360
const C = TABLES.actors().constants[0]
const MARAUDERS = TABLES.actors().marauders
let base: GameState

function fresh(): GameState {
	return structuredClone(base)
}

function clansOf(state: GameState): number[] {
	return CLANS.dormant({ state })
}

function target(state: GameState): number {
	return CLANS.regulars({ state }).find((empire) => !state.governments[empire]!.ethics.includes("collective") && state.colonies.some((colony) => colony.empire === empire))!
}

function meet(state: GameState, clan: number, empire: number): void {
	RELATIONS.meet({ state, a: clan, b: empire })
}

function shipsOf(state: GameState, id: number): number {
	return ACTOR_FLEETS.find({ state, id })!.ships.length
}

function startRaid(state: GameState, minerals: number) {
	const [clan] = clansOf(state)
	const victim = target(state)
	state.stockpiles[victim]!.net.minerals = minerals
	meet(state, clan!, victim)
	expect(RAIDS.start({ state, clan: clan!, target: victim, hirer: -1 })).toBe(true)
	return state.actors.raids[0]!
}

beforeAll(() => {
	REGISTRY.installAll()
	base = STARREACH_GENERATION.create({ seed: "actors-a", shape: "spiral_2", eras: { midGameStart: 3, endGameStart: 60 } })
}, 120_000)

describe("marauder contact", () => {
	it("spreads from a contacted empire to its contacted neighbours", () => {
		const state = fresh()
		const [clan] = clansOf(state)
		const [a, b] = CLANS.regulars({ state })
		meet(state, clan!, a!)
		meet(state, a!, b!)
		expect(RELATIONS.hasContact({ state, a: clan!, b: b! })).toBe(false)
		for (let month = 0; month < 5000 && !RELATIONS.hasContact({ state, a: clan!, b: b! }); month++) CLANS.spread({ state })
		expect(RELATIONS.hasContact({ state, a: clan!, b: b! })).toBe(true)
	})
})

describe("marauder raids", () => {
	function pulseYear(state: GameState, year: number): void {
		state.day = year * DAYS_PER_YEAR
		for (let roll = 0; roll < 60; roll++) RAIDS.pulse({ state })
	}

	it("start only from year 25 and only with contact", () => {
		const state = fresh()
		const [clan] = clansOf(state)
		meet(state, clan!, target(state))
		pulseYear(state, C.raidStartYears - 1)
		expect(state.actors.raids).toHaveLength(0)
		const blind = fresh()
		pulseYear(blind, C.raidStartYears)
		expect(blind.actors.raids).toHaveLength(0)
		pulseYear(state, C.raidStartYears)
		expect(state.actors.raids).toHaveLength(1)
		expect(state.actors.raids[0]!.clan).toBe(clan)
	})

	it("sizes the tribute by the target's monthly mineral income", () => {
		const tiers = [[30, 0], [50, 0], [51, 1], [120, 2], [200, 3], [250, 4], [400, 5]] as const
		for (const [income, tier] of tiers) {
			const raid = startRaid(fresh(), income)
			expect(raid.tier, `${income}`).toBe(tier)
		}
		expect(MARAUDERS.tributes.map((row) => row.cost)).toEqual([250, 500, 1000, 1500, 2000, 2500])
		expect(MARAUDERS.tributes.map((row) => row.raidedCost)).toEqual([500, 1000, 2000, 3000, 4000, 5000])
	})

	it("builds the raid fleet by game age", () => {
		const sizes = [[10, 11], [39, 11], [40, 20], [60, 31], [80, 42]] as const
		for (const [year, ships] of sizes) {
			const state = fresh()
			state.day = year * DAYS_PER_YEAR
			const raid = startRaid(state, 100)
			expect(shipsOf(state, raid.fleet), `year ${year}`).toBe(ships)
		}
	})

	it("ends on payment, then rests the clan for 600 days", () => {
		const state = fresh()
		const raid = startRaid(state, 100)
		const victim = raid.target
		state.stockpiles[victim]!.resources.energy = 5000
		const options = RAIDS.options({ state, raid })
		expect(options).toContain("energy")
		RAIDS.pay({ state, raid, resource: "energy" })
		expect(state.stockpiles[victim]!.resources.energy).toBe(5000 - MARAUDERS.tributes[raid.tier]!.cost)
		expect(state.actors.raids).toHaveLength(0)
		expect(ACTOR_FLEETS.find({ state, id: raid.fleet })).toBeUndefined()
		expect(CLANS.ready({ state, clan: raid.clan })).toBe(false)
		state.day += C.raidCooldownDays - 1
		expect(CLANS.ready({ state, clan: raid.clan })).toBe(false)
		state.day += 1
		expect(CLANS.ready({ state, clan: raid.clan })).toBe(true)
		expect(MARAUDER_FLAGS.has({ state, holder: victim, kind: "recently-raided" })).toBe(true)
		expect(RAIDS.targets({ state })).not.toContain(victim)
	})

	it("is paid, or refused, by the AI through the shared decision", () => {
		const state = fresh()
		const raid = startRaid(state, 100)
		const stock = state.stockpiles[raid.target]!.resources
		stock.energy = 100_000
		stock.minerals = 100_000
		stock.food = 100_000
		const cost = MARAUDERS.tributes[raid.tier]!.cost
		AI_CRISIS.step({ state })
		if (state.actors.raids.length === 0) expect(300_000 - stock.energy - stock.minerals - stock.food).toBe(cost)
		else expect(raid.offer).toBe("second")
	})

	it("takes resources or pops when the fleet reaches an undefended planet, then withdraws", () => {
		const state = fresh()
		const raid = startRaid(state, 100)
		const victim = raid.target
		const row = MARAUDERS.tributes[raid.tier]!
		for (const fleet of state.fleets.fleets.filter((entry) => entry.empire === victim && entry.system === raid.system)) FLEETS.remove({ state, fleet })
		const fleet = ACTOR_FLEETS.find({ state, id: raid.fleet })!
		fleet.system = raid.system
		fleet.route = []
		fleet.travelLeft = 0
		raid.phase = "raiding"
		raid.offer = "closed"
		const stock = state.stockpiles[victim]!.resources
		stock.energy = 5000
		stock.minerals = 5000
		stock.food = 5000
		const colony = state.colonies.find((entry) => entry.system === raid.system && entry.empire === victim)!
		const pops = COLONY.totalPops({ groups: colony.groups })
		RAIDS.month({ state })
		DEVASTATION.add({ state, colony: colony.id, amount: 14 })
		RAIDS.bombarded({ state, colony: colony.id, bomber: raid.clan })
		expect(raid.phase).toBe("raiding")
		DEVASTATION.add({ state, colony: colony.id, amount: 1 })
		RAIDS.bombarded({ state, colony: colony.id, bomber: raid.clan })
		const lostResources = stock.energy === 5000 - row.hitEnergy && stock.minerals === 5000 - row.hitMinerals && stock.food === 5000 - row.hitFood
		const lostPops = COLONY.totalPops({ groups: colony.groups }) === Math.max(0, pops - C.raidPopsKilled)
		expect(lostResources || lostPops).toBe(true)
		expect(raid.phase).toBe("withdrawing")
		expect(MARAUDER_FLAGS.has({ state, holder: colony.id, kind: "planet-raided" })).toBe(true)
		state.day += C.raidWithdrawDays
		RAIDS.month({ state })
		expect(state.actors.raids).toHaveLength(0)
		expect(CLANS.resting({ state, clan: raid.clan })).toBe(true)
	})

	it("hits a colony the day its raiding fleet's bombardment brings it to 15 devastation", () => {
		const state = fresh()
		const raid = startRaid(state, 100)
		const victim = raid.target
		for (const fleet of state.fleets.fleets.filter((entry) => entry.empire === victim && entry.system === raid.system)) FLEETS.remove({ state, fleet })
		const fleet = ACTOR_FLEETS.find({ state, id: raid.fleet })!
		fleet.system = raid.system
		fleet.route = []
		fleet.travelLeft = 0
		raid.phase = "raiding"
		raid.offer = "closed"
		const colony = state.colonies.find((entry) => entry.system === raid.system && entry.empire === victim)!
		let days = 0
		while (raid.phase === "raiding" && days < 360) {
			BOMBARDED.run({ state, hits: ARMIES.day({ state }) })
			days += 1
		}
		expect(raid.phase).toBe("withdrawing")
		expect(DEVASTATION.of({ state, colony: colony.id })).toBeGreaterThanOrEqual(15)
		expect(days).toBeGreaterThan(1)
	})

	it("retreats when the fleet is driven off", () => {
		const state = fresh()
		const raid = startRaid(state, 100)
		const fleet = ACTOR_FLEETS.find({ state, id: raid.fleet })!
		fleet.system = raid.system
		fleet.route = []
		fleet.travelLeft = 0
		raid.phase = "raiding"
		const defender = state.fleets.fleets.find((entry) => entry.empire === raid.target) ?? ACTOR_FLEETS.spawnCounts({ state, empire: raid.target, system: raid.system, counts: [{ ship: "marauder-corvette", count: 1 }] })
		defender.system = raid.system
		fleet.ships.splice(1)
		RAIDS.month({ state })
		expect(state.actors.raids).toHaveLength(0)
	})
})

describe("raid and mercenary hiring", () => {
	it("lets an AI empire with 5000 energy hire a raid on a rival after year 50, for 3000 energy", () => {
		const state = fresh()
		const [clan] = clansOf(state)
		const [hirer, rival] = CLANS.regulars({ state })
		meet(state, clan!, hirer!)
		meet(state, clan!, rival!)
		RELATIONS.add({ state, kind: "rival", from: hirer!, to: rival! })
		state.stockpiles[hirer!]!.resources.energy = C.hireRaidMinEnergy
		state.governments[hirer!]!.civics = []
		state.relations.personalities[hirer!] = "aggressive"
		state.day = (C.hireRaidMinYears - 1) * DAYS_PER_YEAR
		for (let roll = 0; roll < 600; roll++) HIRING.month({ state })
		expect(state.actors.raids).toHaveLength(0)
		state.day = C.hireRaidMinYears * DAYS_PER_YEAR
		for (let roll = 0; roll < 2000 && state.actors.raids.length === 0; roll++) HIRING.month({ state })
		const raid = state.actors.raids[0]!
		expect(raid).toBeDefined()
		expect(raid.hirer).toBe(hirer)
		expect(raid.target).toBe(rival)
		expect(state.stockpiles[hirer!]!.resources.energy).toBe(C.hireRaidMinEnergy - C.raidCost)
		expect(MARAUDER_FLAGS.has({ state, holder: rival!, kind: "hired-raid-target" })).toBe(true)
	})

	function warred(state: GameState): { hirer: number; clan: number } {
		const [clan] = clansOf(state)
		const [hirer, enemy] = CLANS.regulars({ state })
		meet(state, clan!, hirer!)
		meet(state, hirer!, enemy!)
		WAR.apply({ state, command: { kind: "declare-war", empire: hirer!, target: enemy!, goal: "humiliation" } })
		for (const fleet of state.fleets.fleets.filter((entry) => entry.empire === hirer)) FLEETS.remove({ state, fleet })
		state.stockpiles[hirer!]!.resources.energy = C.mercMinEnergy
		CLANS.of({ state, clan: clan! }).slots.forEach((slot) => {
			slot.status = "available"
		})
		return { hirer: hirer!, clan: clan! }
	}

	it("lets an AI at war with a stronger empire hire a mercenary fleet for 1800 days", () => {
		const state = fresh()
		const { hirer, clan } = warred(state)
		for (let roll = 0; roll < 400 && state.actors.mercenaries.length === 0; roll++) HIRING.month({ state })
		const merc = state.actors.mercenaries[0]
		expect(merc).toBeDefined()
		expect(merc!.hirer).toBe(hirer)
		const row = MARAUDERS.mercenaries[merc!.slot]!
		expect(shipsOf(state, merc!.fleet)).toBe(row.fleet.reduce((total, entry) => total + entry.count, 0))
		expect(MARAUDER_FLAGS.has({ state, holder: hirer, kind: "hired-mercs" })).toBe(true)
		expect(CLANS.of({ state, clan }).slots[merc!.slot]!.status).toBe("hired")
		state.stockpiles[hirer]!.resources.energy = 0
		state.day += C.mercContractDays
		HIRING.month({ state })
		expect(state.actors.mercenaries).toHaveLength(0)
		expect(CLANS.of({ state, clan }).slots[merc!.slot]!.status).toBe("available")
	})

	it("rebuilds a destroyed mercenary fleet after 300 to 400 days", () => {
		const state = fresh()
		const { clan } = warred(state)
		for (let roll = 0; roll < 400 && state.actors.mercenaries.length === 0; roll++) HIRING.month({ state })
		const merc = state.actors.mercenaries[0]!
		FLEETS.remove({ state, fleet: ACTOR_FLEETS.find({ state, id: merc.fleet })! })
		const day = state.day
		HIRING.month({ state })
		const slot = CLANS.of({ state, clan }).slots[merc.slot]!
		expect(slot.status).toBe("rebuilding")
		expect(slot.until - day).toBeGreaterThanOrEqual(C.mercRebuildDays)
		expect(slot.until - day).toBeLessThan(C.mercRebuildDays + C.mercRebuildRandomDays)
	})
})

describe("the Great Khan", () => {
	function stirred(): GameState {
		const state = fresh()
		state.actors.midGameStart = 0
		state.actors.endGameStart = 80
		state.day = (C.khanMidYears + 1) * DAYS_PER_YEAR
		for (let month = 0; month < 20_000 && state.actors.khan.status === "none"; month++) KHAN.month({ state })
		return state
	}

	it("rises more often per clan year with fewer dormant clans", () => {
		const state = fresh()
		state.actors.midGameStart = 0
		const monthly = (count: number): number => KHAN.monthlyOdds({ state, count })
		const rate = (count: number): number => count * monthly(count)
		expect(monthly(1)).toBeCloseTo(1 - 0.5 ** (1 / (C.khanMeanYears * 12)), 9)
		expect(monthly(2)).toBeCloseTo(1 - 0.5 ** (1 / (C.khanMeanYears * C.khanPairFactor * 12)), 9)
		expect(monthly(3)).toBeCloseTo(1 - 0.5 ** (1 / (C.khanMeanYears * C.khanTrioFactor * 12)), 9)
		expect(monthly(1)).toBeGreaterThan(monthly(2))
		expect(monthly(2)).toBeGreaterThan(monthly(3))
		expect(rate(3)).toBeGreaterThan(rate(1))
		state.day = C.khanLateYears * DAYS_PER_YEAR
		expect(KHAN.monthlyOdds({ state, count: 1 })).toBeCloseTo(1 - 0.5 ** (1 / (C.khanMeanYears * C.khanLateFactor * 12)), 9)
	})

	it("stays asleep before three mid-game years and after the end-game start", () => {
		const early = fresh()
		early.actors.midGameStart = 0
		early.actors.endGameStart = 80
		early.day = (C.khanMidYears - 1) * DAYS_PER_YEAR
		for (let month = 0; month < 6000; month++) KHAN.month({ state: early })
		expect(early.actors.khan.status).toBe("none")
		const late = fresh()
		late.actors.midGameStart = 0
		late.actors.endGameStart = C.khanMidYears
		late.day = (C.khanMidYears + 1) * DAYS_PER_YEAR
		for (let month = 0; month < 6000; month++) KHAN.month({ state: late })
		expect(late.actors.khan.status).toBe("none")
	})

	it("turns a clan into the horde with the first Khan fleet and three marauder fleets", () => {
		const state = stirred()
		const { khan } = state.actors
		expect(khan.status).toBe("alive")
		expect(ACTOR_ROSTER.kindOf({ state, empire: khan.record.empire })).toBe("horde")
		expect(shipsOf(state, khan.fleet)).toBe(MARAUDERS.khanFleets.first.reduce((total, entry) => total + entry.count, 0))
		expect(khan.diesDay - state.day).toBeGreaterThanOrEqual(C.khanOldAgeDays)
		expect(khan.noDieUntil - state.day).toBe(C.khanNoDieDays)
		KHAN.month({ state })
		expect(WAR_RECORDS.warsOf({ state, empire: khan.record.empire }).length).toBeGreaterThan(0)
		expect(CRISIS.records({ state })).toHaveLength(0)
	}, 60_000)

	it("returns once after the first defeat, then splinters on the second", () => {
		const state = stirred()
		const { khan } = state.actors
		const horde = khan.record.empire
		FLEETS.remove({ state, fleet: ACTOR_FLEETS.find({ state, id: khan.fleet })! })
		let day = state.day
		KHAN.month({ state })
		expect(khan.status).toBe("exiled")
		expect(khan.returnDay - day).toBeGreaterThanOrEqual(C.khanReturnDays)
		expect(khan.returnDay - day).toBeLessThan(C.khanReturnDays + C.khanReturnRandomDays)
		state.day = khan.returnDay
		KHAN.month({ state })
		expect(khan.status).toBe("alive")
		expect(shipsOf(state, khan.fleet)).toBe(MARAUDERS.khanFleets.second.reduce((total, entry) => total + entry.count, 0))
		FLEETS.remove({ state, fleet: ACTOR_FLEETS.find({ state, id: khan.fleet })! })
		day = state.day
		KHAN.month({ state })
		expect(khan.status).toBe("dead")
		expect(khan.splinterDay - day).toBeGreaterThanOrEqual(C.khanSplinterDays)
		expect(khan.splinterDay - day).toBeLessThan(C.khanSplinterDays + C.khanSplinterRandomDays)
		state.day = khan.splinterDay
		KHAN.month({ state })
		expect(["over", "none"]).toContain(khan.status)
		if (khan.status === "over") expect(ACTOR_ROSTER.kindOf({ state, empire: horde }) === "regular" || ACTOR_FLEETS.ofEmpire({ state, empire: horde }).length === 0).toBe(true)
		if (khan.status === "none") expect(ACTOR_ROSTER.kindOf({ state, empire: horde })).toBe("marauder")
	}, 60_000)

	it("dies of old age past the guaranteed years", () => {
		const state = stirred()
		const { khan } = state.actors
		state.day = khan.diesDay
		KHAN.month({ state })
		expect(khan.status).toBe("dead")
	}, 60_000)
})
