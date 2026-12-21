import { mkdirSync, writeFileSync } from "node:fs"
import { ECONOMY } from "@/model/starreach/economy"
import type { ZoneSlot } from "@/model/starreach/colonies/types"
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest"
import { COMBAT } from "@/model/starreach/combat"
import { COMMANDS } from "@/model/starreach/commands"
import { EMPIRE_TYPES } from "@/model/starreach/empire-types"
import { LEADERS } from "@/model/starreach/leaders"
import { LEADER_EFFECTS } from "@/model/starreach/leaders/effects"
import { NEGATIVES } from "@/model/starreach/leaders/negatives"
import { POOL } from "@/model/starreach/leaders/pool"
import { PROGRESSION } from "@/model/starreach/leaders/progression"
import type { LeaderTarget } from "@/model/starreach/leaders/types"
import { MODIFIERS } from "@/model/starreach/modifiers"
import type { ModifierSource } from "@/model/starreach/modifiers/types"
import { STATE } from "@/model/starreach/state"
import type { GameState } from "@/model/starreach/state/types"
import { TABLES } from "@/model/starreach/tables"
import { REGISTRY } from "@/model/starreach/tick/registry"
import type { DomainRegistration } from "@/model/starreach/tick/registry/types"
import { resetRegistry } from "@/test/starreach/economy-fixture"
import { quietGame } from "@/test/starreach/fleets-fixture"
import { STARREACH_GENERATION } from "@/model/starreach/generation"

const SEED = "leaders-1"
const EMPIRE = 0
const STATS: Record<string, unknown> = {}
const CONSTANTS = TABLES.leaderClasses().constants[0]
const UPKEEP = CONSTANTS.leaderUpkeepPerLevel

let base: ArrayBuffer

function game(sources: ModifierSource[] = []): GameState {
	return sources.length === 0 ? STATE.deserialize(base.slice(0)) : quietGame({ seed: SEED, sources })
}

function installBare(): void {
	REGISTRY.install({ domains: Object.values(REGISTRY.REGISTRATIONS).map((domain): DomainRegistration => ({ ...domain, aiSteps: [], modifierSources: [] })) })
}

function rich(state: GameState): void {
	state.stockpiles[EMPIRE]!.resources.unity = 100000
}

function recruit(state: GameState, leaderClass: "commander" | "official" | "scientist") {
	return COMMANDS.apply({ state, command: { kind: "recruit-leader", empire: EMPIRE, class: leaderClass, candidateIndex: 0 } })
}

function mine(state: GameState) {
	return state.leaders[EMPIRE]!.roster
}

function plain(state: GameState, leaderClass: "commander" | "official" | "scientist") {
	const leader = mine(state).find((entry) => entry.class === leaderClass && !entry.isRuler && !entry.isHeir)!
	leader.traits = []
	return leader
}

function assign(state: GameState, leaderId: number, target: LeaderTarget) {
	return COMMANDS.apply({ state, command: { kind: "assign-leader", empire: EMPIRE, leader: leaderId, target } })
}

beforeAll(() => {
	installBare()
	base = STATE.serialize(STARREACH_GENERATION.create({ seed: SEED, shape: "spiral_2" }))
})

afterEach(() => {
	installBare()
})

afterAll(() => {
	resetRegistry()
	mkdirSync("stats/starreach", { recursive: true })
	writeFileSync("stats/starreach/leaders-unit.json", JSON.stringify(STATS, null, 2))
})

const GESTALT_START_UNITY_NET = 10.9
const MERCHANT_START_UNITY_NET = 11.4

describe("leader start, recruiting and upkeep", () => {
	it("starts every empire with a ruler, a governor, a scientist and a commander at level 1", () => {
		const state = game()
		for (const leaders of state.leaders.slice(0, state.galaxy.homes.length - state.actors.records.length)) {
			const roster = leaders.roster.filter((leader) => !leader.isHeir && !leader.isNode)
			expect(roster).toHaveLength(4)
			expect(roster.filter((leader) => leader.isRuler)).toHaveLength(1)
			expect(roster.every((leader) => leader.level === 1)).toBe(true)
			expect(roster.find((leader) => leader.assignment.kind === "sector")).toBeDefined()
			for (const kind of ["scientist", "commander"]) expect(roster.find((leader) => leader.class === kind && leader.assignment.kind === "fleet")).toBeDefined()
			for (const pool of Object.values(leaders.pools)) expect(pool).toHaveLength(CONSTANTS.leaderPoolSize)
		}
		const authority = state.governments.map((government) => government.authority)
		state.leaders.forEach((leaders, empire) => {
			expect(leaders.roster.some((leader) => leader.isHeir)).toBe(authority[empire] === "dynastic")
		})
	})

	it("charges 100 unity and the calibrated upkeep per level, and allows a leader above the class cap", () => {
		const state = game()
		rich(state)
		mine(state).forEach((leader) => (leader.traits = []))
		LEADERS.refreshUpkeep({ state, empire: EMPIRE })
		const before = state.stockpiles[EMPIRE]!.resources.unity
		expect(state.stockpiles[EMPIRE]!.leaderUpkeep.unity).toBe(4 * UPKEEP)
		expect(recruit(state, "commander").accepted).toBe(true)
		expect(state.stockpiles[EMPIRE]!.resources.unity).toBe(before - 100)
		expect(state.stockpiles[EMPIRE]!.leaderUpkeep.unity).toBe(5 * UPKEEP)
		expect(recruit(state, "commander").accepted).toBe(true)
		expect(recruit(state, "commander").accepted).toBe(true)
		expect(LEADERS.counted({ state, empire: EMPIRE, class: "commander" })).toBeGreaterThan(LEADERS.capOf({ state, empire: EMPIRE, class: "commander" }))
		const upgraded = mine(state).find((leader) => leader.class === "commander")!
		mine(state).forEach((leader) => (leader.traits = []))
		upgraded.level = 3
		LEADERS.refreshUpkeep({ state, empire: EMPIRE })
		expect(state.stockpiles[EMPIRE]!.leaderUpkeep.unity).toBe(9 * UPKEEP)
		expect(PROGRESSION.cost({ level: 1 })).toBe(100)
		expect(PROGRESSION.cost({ level: 3 })).toBe(350)
	})

	it("rejects recruiting without unity and applies cap and pool modifiers without blocking recruits above the cap", () => {
		const state = game()
		state.stockpiles[EMPIRE]!.resources.unity = 99
		expect(recruit(state, "scientist")).toEqual({ accepted: false, reason: "no-unity" })
		const baseline = quietGame({ seed: SEED, sources: [] })
		const size = POOL.size({ state: baseline, empire: EMPIRE })
		const cap = LEADERS.capOf({ state: baseline, empire: EMPIRE, class: "official" })
		mine(baseline).forEach((leader) => (leader.traits = []))
		LEADERS.refreshUpkeep({ state: baseline, empire: EMPIRE })
		const upkeep = baseline.stockpiles[EMPIRE]!.leaderUpkeep.unity
		const boosted = quietGame({
			seed: SEED,
			sources: [({ scope }) => (scope.kind === "empire" ? { "leader-cap:official": 1, "leader-pool": 2, "leader-upkeep": -0.5 } : {})],
		})
		rich(boosted)
		mine(boosted).forEach((leader) => (leader.traits = []))
		expect(POOL.size({ state: boosted, empire: EMPIRE })).toBe(size + 2)
		expect(LEADERS.capOf({ state: boosted, empire: EMPIRE, class: "official" })).toBe(cap + 1)
		LEADERS.refreshUpkeep({ state: boosted, empire: EMPIRE })
		expect(boosted.stockpiles[EMPIRE]!.leaderUpkeep.unity).toBeLessThan(upkeep * 0.55)
		for (let i = 0; i < 3; i++) expect(recruit(boosted, "official").accepted).toBe(true)
		expect(recruit(boosted, "official").accepted).toBe(true)
	})

	it("refreshes pools at day 1800 and replaces a recruit at once", () => {
		const state = game()
		rich(state)
		const names = state.leaders[EMPIRE]!.pools.scientist.map((candidate) => candidate.name)
		const second = state.leaders[EMPIRE]!.pools.scientist[1]!.name
		recruit(state, "scientist")
		const pool = state.leaders[EMPIRE]!.pools.scientist
		expect(pool).toHaveLength(CONSTANTS.leaderPoolSize)
		expect(pool[1]!.name).toBe(second)
		expect(state.leaders[EMPIRE]!.poolRefreshDay).toBe(1800)
		state.day = 1799
		LEADERS.month({ state })
		expect(state.leaders[EMPIRE]!.pools.scientist[1]!.name).toBe(second)
		state.day = 1800
		LEADERS.month({ state })
		expect(state.leaders[EMPIRE]!.poolRefreshDay).toBe(3600)
		expect(state.leaders[EMPIRE]!.pools.scientist.map((candidate) => candidate.name)).not.toEqual(names)
		const ages = state.leaders.flatMap((leaders) => Object.values(leaders.pools).flat()).map((candidate) => (state.day - candidate.birthDay) / 360)
		STATS.candidateAge = { mean: ages.reduce((sum, age) => sum + age, 0) / ages.length, min: Math.min(...ages), max: Math.max(...ages) }
		expect(Math.min(...ages)).toBeGreaterThanOrEqual(CONSTANTS.leaderAgeMin)
		expect(Math.max(...ages)).toBeLessThanOrEqual(CONSTANTS.leaderAgeMax)
	})

	it("charges the plan's start unity net with four leaders at 2 upkeep each", () => {
		REGISTRY.install({
			domains: [
				{ ...REGISTRY.REGISTRATIONS.economy, modifierSources: [] },
				{ ...REGISTRY.REGISTRATIONS.pops, modifierSources: [] },
				{ ...REGISTRY.REGISTRATIONS.leaders, modifierSources: [], aiSteps: [], monthlySteps: [] },
			],
		})
		const state = STARREACH_GENERATION.create({ seed: SEED, shape: "spiral_2" })
		for (const colony of state.colonies) if (colony.capitalTier > 0) colony.buildings = ECONOMY.CONSTANTS.startingCapital.buildings.map((building) => ({ slot: building.slot as ZoneSlot, id: building.id }))
		state.governments.forEach((government, empire) => {
			if (EMPIRE_TYPES.gestalt({ empireType: state.empireTypes[empire]! })) government.civics = []
		})
		const traitMean = state.stockpiles.reduce((sum, stock) => sum + stock.leaderUpkeep.unity, 0) / state.stockpiles.length
		state.leaders.forEach((leaders, empire) => {
			leaders.roster.forEach((leader) => (leader.traits = []))
			LEADERS.refreshUpkeep({ state, empire })
		})
		REGISTRY.monthlySteps().forEach((step) => step({ state }))
		STATS.startUpkeepWithTraits = traitMean
		const net = state.stockpiles.map((stock) => stock.net.unity)
		STATS.startUnityNet = net
		net.forEach((value, empire) => {
			const hedonist = EMPIRE_TYPES.holds({ state, empire, predicate: ECONOMY.CONSTANTS.civilianJob.hedonist.when })
			if (hedonist) expect(value).toBeGreaterThan(14.4)
			else expect(value).toBeCloseTo(["hive", "machine"].includes(state.empireTypes[empire]!.kind) ? GESTALT_START_UNITY_NET : state.governments[empire]!.civics.includes("merchant-guilds") ? MERCHANT_START_UNITY_NET : 14.4, 9)
		})
	})
})

describe("leader experience, levels and traits", () => {
	it("gives levels 2-5 at 200, 475, 825 and 1250 experience", () => {
		expect([399, 400, 1499, 1500, 3599, 3600, 6999, 7000, 99999].map((xp) => PROGRESSION.levelOf({ xp }))).toEqual([1, 2, 2, 3, 3, 4, 4, 5, 10])
	})

	it("pays 5 a month for a post, 5 more for a council seat, 12 to the ruler and nothing idle", () => {
		const state = game()
		state.day = 30
		const roster = mine(state)
		const ruler = roster.find((leader) => leader.isRuler)!
		const governor = roster.find((leader) => leader.assignment.kind === "sector")!
		const scientist = roster.find((leader) => leader.class === "scientist")!
		scientist.council = "research"
		const commander = roster.find((leader) => leader.class === "commander" && leader.assignment.kind === "fleet")!
		const spare = state.leaders[EMPIRE]!
		const idle = recruitIdle(state)
		for (const leader of roster) leader.traits = []
		spare.poolRefreshDay = 1e9
		LEADERS.month({ state })
		expect(ruler.xp).toBeCloseTo(12, 9)
		expect(governor.xp).toBeCloseTo(5, 9)
		expect(commander.xp).toBeCloseTo(5, 9)
		expect(scientist.xp).toBeCloseTo(10, 9)
		expect(idle.xp).toBe(0)
	})

	it("multiplies a class's experience by 0.85 for each leader above its cap and leaves other classes alone", () => {
		const state = game()
		state.day = 30
		const leaders = state.leaders[EMPIRE]!
		const commander = mine(state).find((leader) => leader.class === "commander" && leader.assignment.kind === "fleet")!
		const governor = mine(state).find((leader) => leader.assignment.kind === "sector")!
		const cap = LEADERS.capOf({ state, empire: EMPIRE, class: "commander" })
		while (LEADERS.counted({ state, empire: EMPIRE, class: "commander" }) < cap + 2) {
			leaders.roster.push({ ...commander, id: leaders.nextId, assignment: { kind: "none" }, traits: [], xp: 0 })
			leaders.nextId += 1
		}
		for (const leader of mine(state)) leader.traits = []
		leaders.poolRefreshDay = 1e9
		expect(LEADERS.overCapacityXpMult({ state, empire: EMPIRE, class: "commander" })).toBeCloseTo(CONSTANTS.leaderCapacityXpScale ** 2, 12)
		expect(LEADERS.overCapacityXpMult({ state, empire: EMPIRE, class: "official" })).toBe(1)
		const before = commander.xp
		LEADERS.month({ state })
		expect(commander.xp - before).toBeCloseTo(5 * CONSTANTS.leaderCapacityXpScale ** 2, 9)
		expect(governor.xp).toBeCloseTo(5, 9)
	})

	it("pauses experience during a unity deficit and scales it by leader-xp", () => {
		const state = game()
		state.stockpiles[EMPIRE]!.deficits.unity = true
		mine(state).forEach((leader) => (leader.traits = []))
		LEADERS.month({ state })
		expect(mine(state).every((leader) => leader.xp === 0)).toBe(true)
		const month = (sources: ModifierSource[]): GameState => {
			const candidate = quietGame({ seed: SEED, sources })
			mine(candidate).forEach((leader) => (leader.traits = []))
			LEADERS.month({ state: candidate })
			return candidate
		}
		const plainGame = month([])
		const boosted = month([({ scope }) => (scope.kind === "empire" ? { "leader-xp": 0.5 } : {})])
		const rulerXp = (candidate: GameState) => mine(candidate).find((leader) => leader.isRuler)!.xp
		expect(rulerXp(boosted) - rulerXp(plainGame)).toBeCloseTo(6, 9)
	})

	it("offers 3 basic traits at level 2, upgrades only at 3, the subclass at 4 and veteran traits at 5-7", () => {
		const state = game()
		rich(state)
		recruit(state, "scientist")
		const leader = mine(state).filter((entry) => entry.class === "scientist").at(-1)!
		const rng = STATE.rng({ state })
		const tiers = new Map(TABLES.leaderTraits().traits.map((trait) => [trait.id, trait.tier]))
		const upgrades = new Set(TABLES.leaderTraits().traits.filter((trait) => trait.replaces.length > 0).map((trait) => trait.id))
		expect(leader.traits).toHaveLength(1)
		const offers: string[][] = []
		for (const xp of PROGRESSION.XP_THRESHOLDS.slice(0, 6)) {
			PROGRESSION.award({ state, empire: EMPIRE, leader, amount: xp - leader.xp, choices: PROGRESSION.TRAIT_CHOICES, rng })
			offers.push([...leader.offer])
			if (leader.offer.length > 0) {
				expect(COMMANDS.apply({ state, command: { kind: "choose-leader-trait", empire: EMPIRE, leader: leader.id, trait: leader.offer[0]! } }).accepted).toBe(true)
			}
		}
		expect(offers[0]!).toHaveLength(3)
		expect(offers[0]!.every((id) => tiers.get(id) === "basic")).toBe(true)
		expect(offers[1]!.every((id) => upgrades.has(id) || tiers.get(id) === "basic")).toBe(true)
		expect(offers[2]!.length).toBeGreaterThan(0)
		expect(offers[2]!.every((id) => tiers.get(id) === "subclass")).toBe(true)
		for (const offer of [offers[3]!, offers[4]!, offers[5]!]) {
			expect(offer.length).toBeGreaterThan(0)
			expect(offer.every((id) => tiers.get(id) === "veteran" || upgrades.has(id))).toBe(true)
		}
		expect(leader.level).toBe(7)
		expect(leader.traits.filter((id) => tiers.get(id) === "basic")).toHaveLength(2)
		expect(leader.traits.filter((id) => tiers.get(id) === "subclass")).toHaveLength(1)
		expect(leader.traits.filter((id) => tiers.get(id) === "veteran").length).toBeGreaterThanOrEqual(1)
		expect(COMMANDS.apply({ state, command: { kind: "choose-leader-trait", empire: EMPIRE, leader: leader.id, trait: "nope" } })).toEqual({ accepted: false, reason: "no-offer" })
	})

	it("awards commander experience once per battle: 5 plus 0.5 a kill", () => {
		const state = game()
		const commander = plain(state, "commander")
		const fleetId = mine(state).find((leader) => leader.class === "commander" && leader.assignment.kind === "fleet")!.assignment
		expect(fleetId.kind).toBe("fleet")
		const id = (fleetId as { id: number }).id
		const enemy = 1
		COMBAT.setHostile({ state, a: EMPIRE, b: enemy, hostile: true })
		const system = state.fleets.fleets.find((fleet) => fleet.id === id)!.system
		const kill = { empire: enemy, system, kind: "corvette", alloys: 0, navalSize: 0 } as const
		state.combat.fought = [id]
		LEADERS.day({ state, destroyed: [kill, kill] })
		state.combat.fought = [id]
		LEADERS.day({ state, destroyed: [kill] })
		expect(commander.xp).toBe(0)
		state.combat.fought = []
		LEADERS.day({ state, destroyed: [] })
		expect(commander.xp).toBe(5 + 0.5 * 3)
		LEADERS.day({ state, destroyed: [] })
		expect(commander.xp).toBe(6.5)
	})
})

function recruitIdle(state: GameState) {
	rich(state)
	recruit(state, "official")
	return mine(state).at(-1)!
}

describe("leader assignments and modifiers", () => {
	it("allows one leader per target and only the target kinds its class can fill", () => {
		const state = game()
		rich(state)
		recruit(state, "commander")
		const second = mine(state).at(-1)!
		const first = mine(state).find((leader) => leader.class === "commander" && leader.assignment.kind === "fleet")!
		const fleet = first.assignment
		expect(assign(state, second.id, fleet)).toEqual({ accepted: false, reason: "target-taken" })
		const official = mine(state).find((leader) => leader.class === "official" && !leader.isRuler)!
		expect(assign(state, official.id, fleet)).toEqual({ accepted: false, reason: "wrong-target" })
		expect(assign(state, second.id, { kind: "fleet", id: 99999 })).toEqual({ accepted: false, reason: "missing-target" })
		expect(assign(state, first.id, { kind: "none" }).accepted).toBe(true)
		expect(assign(state, second.id, fleet).accepted).toBe(true)
		const ruler = mine(state).find((leader) => leader.isRuler)!
		expect(assign(state, ruler.id, { kind: "sector", id: 0 })).toEqual({ accepted: false, reason: "ruler-locked" })
		expect(COMMANDS.apply({ state, command: { kind: "dismiss-leader", empire: EMPIRE, leader: ruler.id } })).toEqual({ accepted: false, reason: "ruler-locked" })
		expect(COMMANDS.apply({ state, command: { kind: "dismiss-leader", empire: EMPIRE, leader: first.id } }).accepted).toBe(true)
		expect(state.stockpiles[EMPIRE]!.leaderUpkeep.unity).toBe(4 * UPKEEP)
	})

	it("slows research by the file's no-leader penalty while the Head of Research seat is vacant", () => {
		REGISTRY.installAll()
		const state = STARREACH_GENERATION.create({ seed: SEED, shape: "spiral_2" })
		const empire = state.empireTypes.findIndex((type) => type.kind === "regular")
		const scientist = state.leaders[empire]!.roster.find((leader) => leader.class === "scientist" && !leader.isRuler)!
		scientist.traits = []
		const area = "physics"
		scientist.council = "research"
		MODIFIERS.invalidate()
		const key = `research-speed:${area}` as const
		const staffed = MODIFIERS.of({ state, scope: { kind: "area", empire, area } })[key] ?? 0
		scientist.council = ""
		MODIFIERS.invalidate()
		const vacant = MODIFIERS.of({ state, scope: { kind: "area", empire, area } })[key] ?? 0
		expect(staffed - vacant).toBeCloseTo(0.25, 9)
	})

	it("changes MODIFIERS.of at each scope by the per-level value", () => {
		REGISTRY.installAll()
		const state = STARREACH_GENERATION.create({ seed: SEED, shape: "spiral_2" })
		const governor = plain(state, "official")
		const scientist = plain(state, "scientist")
		scientist.council = "research"
		const commander = plain(state, "commander")
		const sectorId = (governor.assignment as { id: number }).id
		const colony = state.sectors.list.find((sector) => sector.id === sectorId)!.capital
		const fleet = (commander.assignment as { id: number }).id
		const read = () => ({
			colony: MODIFIERS.of({ state, scope: { kind: "colony", colony } })["job-output:all"] ?? 0,
			area: MODIFIERS.of({ state, scope: { kind: "area", empire: EMPIRE, area: "physics" } })["research-speed:all"] ?? 0,
			fleet: MODIFIERS.of({ state, scope: { kind: "fleet", fleet } })["ship-fire-rate"] ?? 0,
			empire: MODIFIERS.of({ state, scope: { kind: "empire", empire: EMPIRE } })["job-output:all"] ?? 0,
		})
		const level1 = read()
		governor.level = 5
		scientist.level = 5
		commander.level = 5
		const level5 = read()
		expect(level5.colony - level1.colony).toBeCloseTo(0.04, 9)
		expect(level5.area - level1.area).toBeCloseTo(0.08, 9)
		expect(level5.fleet - level1.fleet).toBeCloseTo(0.08, 9)
		expect(level5.empire).toBeCloseTo(level1.empire, 9)
		const ruler = mine(state).find((leader) => leader.isRuler)!
		ruler.traits = []
		const before = read().empire
		ruler.level = 4
		expect(read().empire - before).toBeCloseTo(0.03, 9)
		assign(state, governor.id, { kind: "none" })
		expect(read().colony).toBeCloseTo(level1.colony - 0.01, 9)
		REGISTRY.install({ domains: [] })
	})

	it("applies a trait's class effect and self effect", () => {
		const state = game()
		REGISTRY.installAll()
		const commander = plain(state, "commander")
		const fleet = (commander.assignment as { id: number }).id
		const before = MODIFIERS.of({ state, scope: { kind: "fleet", fleet } })
		commander.traits = ["aggressive"]
		const after = MODIFIERS.of({ state, scope: { kind: "fleet", fleet } })
		expect((after["ship-fire-rate"] ?? 0) - (before["ship-fire-rate"] ?? 0)).toBeCloseTo(0.05, 9)
		expect((after["weapon-damage"] ?? 0) - (before["weapon-damage"] ?? 0)).toBeCloseTo(0.05, 9)
		commander.traits = ["eager"]
		LEADERS.refreshUpkeep({ state, empire: EMPIRE })
		const eager = state.stockpiles[EMPIRE]!.leaderUpkeep.unity
		commander.traits = []
		LEADERS.refreshUpkeep({ state, empire: EMPIRE })
		expect(eager).toBeLessThan(state.stockpiles[EMPIRE]!.leaderUpkeep.unity)
		REGISTRY.install({ domains: [] })
	})
})

describe("leader death", () => {
	it("never kills a leader below its lifespan (80 years plus trait changes) over 1000 seeded years", () => {
		const state = game()
		for (const other of state.leaders) other.poolRefreshDay = Number.POSITIVE_INFINITY
		let checked = 0
		for (let month = 0; month < 12000; month++) {
			state.day += 30
			const young = state.leaders.flatMap((leaders, empire) => leaders.roster.filter((leader) => PROGRESSION.age({ state, leader }) < CONSTANTS.leaderLifespanDeathChanceAge + Math.min(0, PROGRESSION.lifespanBonus({ state, empire, leader }))).map((leader) => `${empire}:${leader.id}`))
			LEADERS.month({ state })
			const alive = new Set(state.leaders.flatMap((leaders, empire) => leaders.roster.map((leader) => `${empire}:${leader.id}`)))
			for (const id of young) {
				expect(alive.has(id)).toBe(true)
				checked += 1
			}
		}
		STATS.youngLeaderMonthsChecked = checked
		expect(checked).toBeGreaterThan(10000)
	})

	it("matches the DP15.3 death formula above 80 within tolerance", () => {
		expect(PROGRESSION.annualDeathChance({ age: 80, lifespanBonus: 0 })).toBe(0)
		expect(PROGRESSION.annualDeathChance({ age: 90, lifespanBonus: 0 })).toBeCloseTo(0.02, 12)
		expect(PROGRESSION.annualDeathChance({ age: 100, lifespanBonus: 0 })).toBeCloseTo(0.002 * 16 + 0.02 * 4, 12)
		expect(PROGRESSION.annualDeathChance({ age: 90, lifespanBonus: 20 })).toBe(0)
		const measured: Record<string, { expected: number; observed: number }> = {}
		for (const age of [90, 100]) {
			const state = game()
			for (const other of state.leaders) other.poolRefreshDay = Number.POSITIVE_INFINITY
			const crowd = 100000
			const roster = mine(state)
			const template = roster.find((leader) => leader.class === "commander")!
			for (let i = 0; i < crowd; i++) roster.push({ ...template, id: 1000 + i, traits: [], assignment: { kind: "none" }, birthDay: state.day - age * 360 })
			const before = roster.length
			LEADERS.month({ state })
			const dead = before - mine(state).length
			const expected = (crowd * PROGRESSION.annualDeathChance({ age, lifespanBonus: 0 })) / 12
			measured[age] = { expected, observed: dead }
			expect(Math.abs(dead - expected)).toBeLessThan(5 * Math.sqrt(expected))
		}
		STATS.deathFrequency = measured
	})

	it("frees a dead leader's assignment", () => {
		const state = game()
		const commander = mine(state).find((leader) => leader.class === "commander" && leader.assignment.kind === "fleet")!
		commander.birthDay = state.day - 2000 * 360
		LEADERS.month({ state })
		expect(mine(state).some((leader) => leader.id === commander.id)).toBe(false)
		expect(mine(state).filter((leader) => leader.class === "commander" && leader.assignment.kind === "fleet")).toHaveLength(0)
	})
})

describe("leader traits (M49)", () => {
	const traits = new Map(TABLES.leaderTraits().traits.map((trait) => [trait.id, trait]))

	it("replaces a base trait with its upgrade on choosing it", () => {
		const state = game()
		rich(state)
		const leader = plain(state, "official")
		leader.traits = ["righteous"]
		leader.offer = ["righteous-2"]
		expect(COMMANDS.apply({ state, command: { kind: "choose-leader-trait", empire: EMPIRE, leader: leader.id, trait: "righteous-2" } }).accepted).toBe(true)
		expect(leader.traits).toEqual(["righteous-2"])
		expect(traits.get("righteous-2")!.replaces).toEqual(["righteous"])
	})

	it("offers the subclass once at level 4 and veteran traits only after it", () => {
		const state = game()
		const leader = plain(state, "scientist")
		leader.traits = ["adaptable", "bureaucrat"]
		const rng = STATE.rng({ state })
		PROGRESSION.award({ state, empire: EMPIRE, leader, amount: PROGRESSION.XP_THRESHOLDS[2]!, choices: 3, rng })
		expect(leader.level).toBe(4)
		expect(leader.offer.length).toBeGreaterThan(0)
		expect(leader.offer.every((id) => traits.get(id)?.tier === "subclass" && traits.get(id)?.classes.includes("scientist"))).toBe(true)
	})

	it("follows the 4.6.2 yearly negative-trait chance: clamp(2 x eligibility, 0, 10)%", () => {
		const state = game()
		const leader = plain(state, "commander")
		const params = { state, empire: EMPIRE, leader }
		leader.birthDay = state.day
		leader.level = 1
		leader.pendingNegative = 0
		expect(NEGATIVES.chance(params)).toBe(0)
		leader.level = 10
		leader.pendingNegative = 4
		expect(NEGATIVES.eligibility(params)).toBe(6)
		expect(NEGATIVES.chance(params)).toBeCloseTo(0.1, 12)
		leader.level = 9
		leader.pendingNegative = 1
		expect(NEGATIVES.chance(params)).toBeCloseTo(0.04, 12)
		leader.traits = ["armchair-commander"]
		leader.level = 10
		leader.pendingNegative = 4
		expect(NEGATIVES.chance(params)).toBeCloseTo(0.08, 12)
	})

	it("rolls the pending negative count from the Paragon weights 1/4/20/55/20", () => {
		const state = game()
		const rng = STATE.rng({ state })
		const counts = [0, 0, 0, 0, 0]
		const draws = 20000
		for (let i = 0; i < draws; i++) counts[NEGATIVES.roll({ rng })]! += 1
		const expected = [1, 4, 20, 55, 20].map((weight) => weight / 100)
		counts.forEach((count, index) => expect(Math.abs(count / draws - expected[index]!)).toBeLessThan(0.015))
	})

	it("gives a negative trait on a successful yearly roll and spends one pending", () => {
		const state = game()
		const leader = plain(state, "commander")
		leader.level = 10
		leader.pendingNegative = 4
		leader.birthDay = state.day - 70 * 360
		const rng = STATE.rng({ state })
		for (let i = 0; i < 400 && leader.pendingNegative === 4; i++) NEGATIVES.yearly({ state, empire: EMPIRE, rng })
		expect(leader.pendingNegative).toBeLessThan(4)
		expect(leader.traits.some((id) => traits.get(id)?.tier === "negative")).toBe(true)
	})

	it("reads leader-skill-add into the governor's output and leader-cost into the recruit price", () => {
		const state = game()
		rich(state)
		const leader = plain(state, "official")
		leader.traits = ["backup-clone"]
		expect(LEADER_EFFECTS.selfMods({ state, empire: EMPIRE, leader })["leader-skill-add"]).toBe(-1)
		expect(LEADER_EFFECTS.skill({ state, empire: EMPIRE, leader, bonus: 0 })).toBe(leader.level - 1)
		const before = state.stockpiles[EMPIRE]!.resources.unity
		const eager = traits.get("eager")!
		expect(eager.self.fixed.find((entry) => entry.key === "leader-cost")?.value).toBe(-0.5)
		expect(recruit(state, "scientist").accepted).toBe(true)
		const paid = before - state.stockpiles[EMPIRE]!.resources.unity
		expect(paid === 100 || paid === 50).toBe(true)
	})
})
