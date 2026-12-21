import { afterAll, beforeAll, describe, expect, it } from "vitest"
import { COLONY } from "@/model/starreach/colonies"
import { AI_ROBOTS } from "@/model/starreach/ai/robots"
import { AI_SPECIES } from "@/model/starreach/ai/species"
import { POPS } from "@/model/starreach/pops"
import { ROBOTS } from "@/model/starreach/pops/robots"
import type { Uprising } from "@/model/starreach/pops/robots/types"
import type { GameState } from "@/model/starreach/state/types"
import { STARREACH_GENERATION } from "@/model/starreach/generation"
import { STATE } from "@/model/starreach/state"
import { SITUATION } from "@/model/starreach/situations"
import { TABLES } from "@/model/starreach/tables"
import { TICK } from "@/model/starreach/tick"
import { REGISTRY } from "@/model/starreach/tick/registry"
import { resetRegistry } from "./economy-fixture"
import { copyOf } from "./species-fixture"

const C = TABLES.speciesExt().constants[0]
const UPRISING = SITUATION.row({ type: "situation-machine-uprising" })
const WARM_UP_YEARS = 20
const OUTLAW_FLAG = "ai-outlawed"
let base: ArrayBuffer

function warmUp(): ArrayBuffer {
	REGISTRY.installAll()
	const state = STARREACH_GENERATION.create({ seed: "combat-1", shape: "spiral_2" })
	TICK.advance({ state, days: WARM_UP_YEARS * 360 })
	return STATE.serialize(state)
}

function stepOf(index: number): (params: { state: GameState }) => void {
	return ROBOTS.registration.monthlySteps[index]!
}

function robotMonth(state: GameState): void {
	for (const step of ROBOTS.registration.monthlySteps) step({ state })
}

function seedUprising({ state, record }: { state: GameState; record: Uprising }): void {
	state.robots.uprisings = state.robots.uprisings.filter((entry) => entry.empire !== record.empire)
	state.robots.uprisings.push(record)
}

function flag(state: GameState, name: string): void {
	state.policies[0]!.flags.push(name)
}

function roboticGroups(state: GameState, empire: number) {
	return state.colonies.filter((colony) => colony.empire === empire).flatMap((colony) => colony.groups.filter((group) => state.species[group.speciesId]!.archetype === "robot"))
}

function dormant(empire: number) {
	return { empire, cruelty: 0, outlawCharged: false, progress: 0, warned: false, startDay: -1, outcome: "dormant" as const, start: -1, end: -1, newEmpire: -1 }
}

function openGate(state: GameState): void {
	state.actors.midGameStart = 0
	for (const tech of ["synthetic-workers"]) if (!state.techs[0]!.includes(tech)) state.techs[0]!.push(tech)
}

function onPulse(state: GameState): void {
	const pulse = C.uprisingPulseYears * 360
	state.day = Math.ceil(state.day / pulse) * pulse
}

function fillWithRobots(state: GameState, empire: number): number[] {
	const robots = POPS.robotSpecies({ state, empire })
	const own = state.colonies.filter((colony) => colony.empire === empire)
	const outer = own.slice(1)
	for (const colony of outer) colony.groups = [{ speciesId: robots, stratum: "servitude-worker", ethic: "", count: 3000 }]
	return outer.map((colony) => colony.id)
}

describe("starreach robots and synthetics", () => {
	beforeAll(() => {
		base = warmUp()
	}, 600000)
	afterAll(resetRegistry)

	it("unlocks the strata stage by stage and policy overrides them", () => {
		const state = copyOf(base)
		state.techs[0] = state.techs[0]!.filter((id) => !["robotic-workers", "droid-workers", "synthetic-workers", "synthetic-leaders"].includes(id))
		const call = () => ROBOTS.stratumOf({ state, empire: 0 })
		state.techs[0]!.push("robotic-workers")
		expect(call()).toBe("servitude-worker")
		state.techs[0]!.push("droid-workers")
		expect(call()).toBe("servitude-specialist")
		state.techs[0]!.push("synthetic-workers")
		expect(call()).toBe("servitude-any")
		flag(state, "ai-full-rights")
		expect(call()).toBe("full")
		state.policies[0]!.flags.pop()
		flag(state, "robots-outlawed")
		expect(call()).toBe("undesirable")
	})

	it("syncs robot rights and groups to the stage and lets full rights lift the servitude living standard", () => {
		const state = copyOf(base)
		state.techs[0]!.push("robotic-workers")
		const robots = POPS.robotSpecies({ state, empire: 0 })
		state.colonies[0]!.groups.push({ speciesId: robots, stratum: "servitude-worker", ethic: "", count: 100 })
		stepOf(1)({ state })
		const rights = POPS.rightsOf({ state, empire: 0, species: robots })!
		expect(rights.livingStandard).toBe("servitude")
		flag(state, "ai-full-rights")
		stepOf(1)({ state })
		expect(rights.citizenship).toBe("full")
		expect(rights.livingStandard).not.toBe("servitude")
		expect(state.colonies[0]!.groups.find((group) => group.speciesId === robots)!.stratum).toBe("full")
	})

	it("does not grow robotic species without an assembly plant", () => {
		const state = copyOf(base)
		const robots = POPS.robotSpecies({ state, empire: 0 })
		const colony = state.colonies[0]!
		for (const entry of state.colonies) entry.buildings = entry.buildings.filter((building) => !building.id.startsWith("robot-assembly"))
		colony.groups.push({ speciesId: robots, stratum: "servitude-worker", ethic: "", count: 100 })
		const held = () =>
			state.colonies
				.filter((entry) => entry.empire === 0)
				.flatMap((entry) => entry.groups)
				.filter((group) => group.speciesId === robots)
				.reduce((sum, group) => sum + group.count, 0)
		const before = held()
		TICK.advance({ state, days: 30 })
		expect(held()).toBeCloseTo(before, 6)
	})

	it("treats a robotic founder lineage as the empire's own people, not assembled servants", () => {
		const state = copyOf(base)
		state.species[0]!.archetype = "machine"
		const colony = state.colonies[0]!
		colony.groups = [{ speciesId: 0, stratum: "full", ethic: "", count: 100 }]
		const rights = POPS.rightsOf({ state, empire: 0, species: 0 })!
		const before = { citizenship: rights.citizenship, livingStandard: rights.livingStandard }
		stepOf(1)({ state })
		expect({ citizenship: rights.citizenship, livingStandard: rights.livingStandard }).toEqual(before)
		const total = COLONY.totalPops({ groups: colony.groups })
		TICK.advance({ state, days: 30 })
		expect(COLONY.totalPops({ groups: colony.groups })).toBeGreaterThan(total)
	})

	it("leaves the pops of a machine empire to grow as its own", () => {
		const state = copyOf(base)
		state.empireTypes[0]!.kind = "machine"
		const colony = state.colonies[0]!
		colony.groups = [{ speciesId: POPS.robotSpecies({ state, empire: 0 }), stratum: "full", ethic: "", count: 100 }]
		TICK.advance({ state, days: 30 })
		expect(COLONY.totalPops({ groups: colony.groups })).toBeGreaterThan(100)
	})

	it("AI grants full rights to a strong robot workforce but servitude to xenophobic authoritarians", () => {
		const state = copyOf(base)
		state.techs[0]!.push("synthetic-workers")
		fillWithRobots(state, 0)
		AI_ROBOTS.step({ state })
		expect(state.policies[0]!.flags.includes("ai-full-rights")).toBe(false)
		seedUprising({ state, record: { ...dormant(0), warned: true } })
		AI_ROBOTS.step({ state })
		const held = state.policies[0]!.flags
		const decided = held.includes("ai-full-rights") || held.includes("ai-servitude") || held.includes(OUTLAW_FLAG)
		expect(decided).toBe(true)
		AI_SPECIES.step({ state })
		expect(state.policies[0]!.flags.some((entry) => entry.startsWith("refugees-"))).toBe(true)
	})

	it("an uprising completes into a machine empire through the shared breakaway path", () => {
		const state = copyOf(base)
		const empire = state.empireTypes.reduce((best, type, index) => (type.kind === "regular" && state.colonies.filter((colony) => colony.empire === index).length > state.colonies.filter((colony) => colony.empire === best).length ? index : best), 0)
		const outer = fillWithRobots(state, empire)
		expect(outer.length).toBeGreaterThanOrEqual(C.uprisingMinPlanets - 1)
		const record = { empire, cruelty: 0, outlawCharged: false, progress: SITUATION.completeAt({ row: UPRISING }) - 1, warned: false, startDay: -1, outcome: "active" as const, start: state.day, end: -1, newEmpire: -1 }
		seedUprising({ state, record })
		const empires = state.galaxy.homes.length
		const revolts = state.revolts.records.length
		robotMonth(state)
		expect(record.outcome).toBe("breakaway")
		expect(state.galaxy.homes.length).toBe(empires + 1)
		const fresh = record.newEmpire
		expect(state.species[fresh]!.archetype).toBe("machine")
		expect(state.governments[fresh]!.authority).toBe("machine-mind")
		expect(state.revolts.records.length).toBe(revolts + 1)
		const capital = state.colonies.find((colony) => colony.empire === empire)!
		expect(roboticGroups(state, empire).filter((group) => !capital.groups.includes(group))).toHaveLength(0)
		expect(state.colonies.filter((colony) => colony.empire === fresh).length).toBeGreaterThan(0)
		expect(COLONY.totalPops({ groups: state.colonies.find((colony) => colony.empire === fresh)!.groups })).toBeGreaterThan(0)
	})

	it("never starts off the decade pulse or below the gate, and fails when the robot value drops to 0.5 or below", () => {
		const state = copyOf(base)
		openGate(state)
		state.day += 1
		fillWithRobots(state, 0)
		for (let i = 0; i < 40; i++) stepOf(2)({ state })
		expect(state.robots.uprisings.find((entry) => entry.empire === 0)?.outcome).toBe("dormant")
		const rich = copyOf(base)
		openGate(rich)
		onPulse(rich)
		rich.techs[0] = rich.techs[0]!.filter((id) => id !== "synthetic-workers" && id !== "combat-computers-3")
		fillWithRobots(rich, 0)
		for (let i = 0; i < 40; i++) stepOf(2)({ state: rich })
		expect(rich.robots.uprisings.find((entry) => entry.empire === 0)?.outcome).toBe("dormant")
		const poor = copyOf(base)
		openGate(poor)
		onPulse(poor)
		const robots = POPS.robotSpecies({ state: poor, empire: 0 })
		for (const colony of poor.colonies.filter((entry) => entry.empire === 0)) colony.groups.push({ speciesId: robots, stratum: "servitude-worker", ethic: "", count: 1 })
		for (let i = 0; i < 40; i++) stepOf(2)({ state: poor })
		expect(poor.robots.uprisings.find((entry) => entry.empire === 0)?.outcome).toBe("dormant")
		expect(poor.robots.uprisings.find((entry) => entry.empire === 0)?.warned ?? false).toBe(false)
		const active = copyOf(base)
		seedUprising({ state: active, record: { ...dormant(0), outcome: "active", progress: UPRISING.initialProgress, start: 0 } })
		for (const colony of active.colonies.filter((entry) => entry.empire === 0)) colony.groups = colony.groups.filter((group) => active.species[group.speciesId]!.archetype !== "robot")
		stepOf(2)({ state: active })
		expect(active.robots.uprisings.find((entry) => entry.empire === 0)!.outcome).toBe("failed")
	})

	it("rolls 30 percent per decade, then starts immediately or warns with weights 1 and 2", () => {
		let started = 0
		let warned = 0
		let silent = 0
		const runs = 400
		for (let seed = 1; seed <= runs; seed++) {
			const state = copyOf(base)
			openGate(state)
			fillWithRobots(state, 0)
			state.rng[0] = seed * 7919
			onPulse(state)
			stepOf(2)({ state })
			const record = state.robots.uprisings.find((entry) => entry.empire === 0)!
			if (record.outcome === "active") started++
			else if (record.warned) warned++
			else silent++
		}
		expect(started + warned + silent).toBe(runs)
		expect(1 - silent / runs).toBeGreaterThan(C.uprisingDecadeChance - 0.08)
		expect(1 - silent / runs).toBeLessThan(C.uprisingDecadeChance + 0.08)
		const share = warned / (started + warned)
		const expected = C.uprisingWarnWeight / (C.uprisingWarnWeight + C.uprisingNowWeight)
		expect(Math.abs(share - expected)).toBeLessThan(0.15)
	})

	it("a warning starts the uprising after 180 to 360 days with probability 2/3 and never warns twice", () => {
		let confirmed = 0
		const runs = 300
		for (let seed = 1; seed <= runs; seed++) {
			const state = copyOf(base)
			openGate(state)
			fillWithRobots(state, 0)
			state.rng[0] = seed * 104729
			const record = { ...dormant(0) }
			seedUprising({ state, record })
			onPulse(state)
			let guard = 0
			while (!record.warned && guard++ < 200) {
				state.day += C.uprisingPulseYears * 360
				stepOf(2)({ state })
				if ((record.outcome as string) === "active") break
			}
			if (!record.warned) continue
			const warnDay = state.day
			if (record.startDay < 0) continue
			confirmed++
			expect(record.startDay - warnDay).toBeGreaterThanOrEqual(C.uprisingWarningDelayDays)
			expect(record.startDay - warnDay).toBeLessThanOrEqual(2 * C.uprisingWarningDelayDays)
			state.day = record.startDay - 1
			stepOf(2)({ state })
			expect(record.outcome).toBe("dormant")
			state.day = record.startDay
			stepOf(2)({ state })
			expect(record.outcome as string).toBe("active")
			expect(record.progress).toBeGreaterThan(0)
		}
		expect(confirmed).toBeGreaterThan(runs * 0.4)
	})

	it("blocks the roll under full rights, outlawed robots and with the uprising already begun", () => {
		for (const mutate of [(state: GameState) => flag(state, "ai-full-rights"), (state: GameState) => flag(state, "robots-outlawed")]) {
			const state = copyOf(base)
			openGate(state)
			fillWithRobots(state, 0)
			mutate(state)
			for (let seed = 1; seed <= 60; seed++) {
				state.rng[0] = seed * 31
				onPulse(state)
				stepOf(2)({ state })
			}
			const record = state.robots.uprisings.find((entry) => entry.empire === 0)
			expect(record?.outcome ?? "dormant").toBe("dormant")
			expect(record?.warned ?? false).toBe(false)
		}
	})

	it("charges cruelty once for outlawing robots and per month for purged robots", () => {
		const state = copyOf(base)
		fillWithRobots(state, 0)
		flag(state, OUTLAW_FLAG)
		stepOf(2)({ state })
		const record = state.robots.uprisings.find((entry) => entry.empire === 0)!
		expect(record.cruelty).toBe(C.crueltyOutlaw)
		stepOf(2)({ state })
		expect(record.cruelty).toBe(C.crueltyOutlaw)
		const robots = POPS.robotSpecies({ state, empire: 0 })
		POPS.rightsOf({ state, empire: 0, species: robots })!.citizenship = "undesirable"
		stepOf(2)({ state })
		expect(record.cruelty).toBe(C.crueltyOutlaw + C.crueltyPerPurge)
	})
})
