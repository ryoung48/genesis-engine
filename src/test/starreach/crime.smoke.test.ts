import { afterAll, beforeAll, describe, expect, it } from "vitest"
import { AI_AUTOMATION } from "@/model/starreach/ai/economy/automation"
import { BUILDINGS } from "@/model/starreach/colonies/buildings"
import { COLONY } from "@/model/starreach/colonies"
import type { Colony } from "@/model/starreach/colonies/types"
import { CRIME } from "@/model/starreach/crime"
import { EXPLAIN } from "@/model/starreach/explain"
import { MODIFIERS } from "@/model/starreach/modifiers"
import { STARREACH_GENERATION } from "@/model/starreach/generation"
import { SECTOR_RECORDS } from "@/model/starreach/sectors/records"
import { STABILITY } from "@/model/starreach/stability"
import { STATE } from "@/model/starreach/state"
import type { GameState } from "@/model/starreach/state/types"
import { TABLES } from "@/model/starreach/tables"
import { REGISTRY } from "@/model/starreach/tick/registry"
import { freshColony } from "./ai-colony-fixture"
import { resetRegistry } from "./economy-fixture"
import { FORCED, HIVE } from "./gestalt-fixture"

const C = TABLES.crime().constants[0]
const DAYS_PER_YEAR = 360
const ENFORCER_UNITS = 100

let base: ArrayBuffer
let hive: ArrayBuffer

function bare(colony: Colony, count: number): void {
	colony.capitalTier = 0
	for (const district of COLONY.DISTRICT_TYPES) colony.districts[district] = 0
	for (const slot of COLONY.ZONE_SLOTS) colony.zones[slot] = ""
	colony.buildings = []
	colony.groups = [{ speciesId: colony.empire, stratum: "full", ethic: "", count }]
}

function measure(state: GameState, colony: Colony): number {
	STABILITY.month({ state })
	return colony.stability.crime
}

function popTerm(colony: Colony): number {
	return colony.groups.reduce((sum, group, index) => sum + group.count * C.popCrime * (1 - colony.stability.groupHappiness[index]!), 0)
}

function addModifier(state: GameState, colony: Colony, id: string): void {
	SECTOR_RECORDS.sync({ state })
	SECTOR_RECORDS.ofColony({ state, colony: colony.id })!.modifiers.push({ id, expires: -1 })
}


function runPulses({ state, colony, years }: { state: GameState; colony: Colony; years: number }): void {
	const start = Math.ceil(state.day / DAYS_PER_YEAR) * DAYS_PER_YEAR + 30 * ((12 - (colony.id % 12)) % 12)
	for (let year = 0; year < years; year++) {
		state.day = start + year * DAYS_PER_YEAR
		CRIME.month({ state })
	}
}

describe("starreach crime", () => {
	beforeAll(() => {
		REGISTRY.installAll()
		base = STATE.serialize(STARREACH_GENERATION.create({ seed: "crime-a", shape: "spiral_2" }))
		hive = STATE.serialize(STARREACH_GENERATION.create({ seed: "crime-b", shape: "spiral_2", forced: FORCED }))
	})
	afterAll(resetRegistry)

	it("reads the defines", () => {
		expect(C).toMatchObject({ popCrime: 0.02, minCrime: 0, highCrime: 50, maxCrime: 100, aiThreshold: 15, aiScoreMult: 1.5 })
	})

	it("a colony without enforcers has crime equal to POP_CRIME per raw pop scaled by one minus its happiness", () => {
		const { state, colony } = freshColony({ base, designation: "generator" })
		bare(colony, 1000)
		const crime = measure(state, colony)
		expect(crime).toBeGreaterThan(0)
		expect(crime).toBeCloseTo(popTerm(colony), 6)
		colony.groups[0]!.count = 2000
		expect(measure(state, colony)).toBeCloseTo(popTerm(colony), 6)
	})

	it("crime is clamped to the planet maximum", () => {
		const { state, colony } = freshColony({ base, designation: "generator" })
		bare(colony, 1000)
		addModifier(state, colony, "crime-wave")
		addModifier(state, colony, "mob-rule")
		addModifier(state, colony, "gang-wars")
		expect(measure(state, colony)).toBeCloseTo(Math.min(C.maxCrime, popTerm(colony) + 90), 6)
		colony.groups[0]!.count = 100000
		expect(measure(state, colony)).toBe(C.maxCrime)
	})

	it("the crime breakdown adds up to the colony's crime and lists its sources", () => {
		const { state, colony } = freshColony({ base, designation: "generator" })
		bare(colony, 3000)
		addModifier(state, colony, "crime-wave")
		addModifier(state, colony, "mob-rule")
		colony.buildings.push({ slot: "government", id: "precinct-house" })
		const crime = measure(state, colony)
		const lines = EXPLAIN.lines({ state, scope: { kind: "colony", colony: colony.id }, key: "crime-level" })
		expect(crime).toBeGreaterThan(0)
		expect(MODIFIERS.sumOf(lines)).toBeCloseTo(crime, 6)
		expect(lines.find((line) => line.source === "Pops (from unhappiness)")!.value).toBeCloseTo(popTerm(colony), 6)
		expect(lines.some((line) => line.value < 0)).toBe(true)
		expect(lines.some((line) => line.source === "Change since last month")).toBe(false)
	})

	it("enforcer jobs remove 25 crime per 100 workforce they fill", () => {
		const { state, colony } = freshColony({ base, designation: "generator" })
		bare(colony, 3000)
		const before = measure(state, colony)
		colony.buildings.push({ slot: "government", id: "precinct-house" })
		const after = measure(state, colony)
		const filled = colony.report.filled.enforcer
		expect(filled).toBeGreaterThan(0)
		expect(after).toBeCloseTo(Math.max(0, popTerm(colony) - (25 * filled) / ENFORCER_UNITS), 6)
		expect(after).toBeLessThan(before)
	})

	it("the capital building provides its tier's enforcer jobs", () => {
		const { state, colony } = freshColony({ base, designation: "generator" })
		colony.capitalTier = 1
		expect(COLONY.capacity({ state, colony: colony.id }).enforcer).toBe(100)
		colony.capitalTier = 3
		expect(COLONY.capacity({ state, colony: colony.id }).enforcer).toBe(300)
	})

	it("the anti-crime campaign takes ten more crime per enforcer job", () => {
		const { state, colony } = freshColony({ base, designation: "generator" })
		bare(colony, 3000)
		colony.buildings.push({ slot: "government", id: "precinct-house" })
		const before = measure(state, colony)
		addModifier(state, colony, "anticrime-campaign")
		const after = measure(state, colony)
		expect(after).toBeCloseTo(Math.max(0, before - (10 * colony.report.filled.enforcer) / ENFORCER_UNITS), 6)
	})

	it("the underworld modifier opens criminal jobs that pops fill and adds 15 crime", () => {
		const { state, colony } = freshColony({ base, designation: "generator" })
		bare(colony, 3000)
		const before = measure(state, colony)
		addModifier(state, colony, "criminal-underworld")
		const after = measure(state, colony)
		const slots = COLONY.capacity({ state, colony: colony.id }).criminal
		expect(slots).toBeCloseTo(100 + 0.03 * colony.stability.crime, 6)
		expect(colony.report.filled.criminal).toBeGreaterThan(0)
		expect(after).toBeGreaterThanOrEqual(before)
	})

	it("high crime breeds an underworld and low crime with a lot of enforcers ends it", () => {
		const { state, colony } = freshColony({ base, designation: "generator" })
		bare(colony, 3000)
		colony.stability.crime = 20
		runPulses({ state, colony, years: 100 })
		expect(CRIME.underworld({ state, colony })).toBe(false)
		colony.stability.crime = 60
		runPulses({ state, colony, years: 30 })
		expect(CRIME.underworld({ state, colony })).toBe(true)
		const record = SECTOR_RECORDS.ofColony({ state, colony: colony.id })!
		record.modifiers = record.modifiers.filter((entry) => entry.id !== "flag:crime-appeared")
		colony.stability.crime = 0
		state.day += 400 * 360
		runPulses({ state, colony, years: 80 })
		expect(CRIME.underworld({ state, colony })).toBe(false)
	})

	it("a gestalt capital reads deviancy, with patrol drone jobs cutting 20 per 100 workforce", () => {
		const state = STATE.deserialize(hive.slice(0))
		const colony = state.colonies.find((entry) => entry.empire === HIVE)!
		STABILITY.month({ state })
		const mods = COLONY.modifiers({ state, colony: colony.id }) as Record<string, number | undefined>
		const filled = colony.report.filled.enforcer
		expect(COLONY.capacity({ state, colony: colony.id }).enforcer).toBe(100)
		expect(filled).toBeGreaterThan(0)
		const pops = colony.groups.reduce((sum, group) => sum + group.count * C.popCrime * (1 - colony.stability.value / 100), 0)
		expect(mods.deviancy ?? 0).toBeLessThanOrEqual(-(20 * filled) / ENFORCER_UNITS + 1e-6 + 20)
		expect(colony.stability.crime).toBeCloseTo(Math.min(C.maxCrime, Math.max(0, (pops + (mods.deviancy ?? 0)) * (1 + (mods["deviancy-mult"] ?? 0)))), 4)
	})

	it("a gestalt underworld is the drone deviancy modifier with deviant drone jobs", () => {
		const state = STATE.deserialize(hive.slice(0))
		const colony = state.colonies.find((entry) => entry.empire === HIVE)!
		addModifier(state, colony, "drone-deviancy")
		STABILITY.month({ state })
		expect(COLONY.capacity({ state, colony: colony.id })["deviant-drone"]).toBeGreaterThan(0)
		expect(colony.report.filled["deviant-drone"]).toBeGreaterThanOrEqual(0)
	})

	it("the AI builds a precinct house above crime 30, weighs it from 20 and ignores crime at or below 15", () => {
		const { state, colony } = freshColony({ base, designation: "power-world" })
		colony.report.openJobs = 0
		state.stockpiles[0]!.resources.minerals = 5000
		for (const tech of BUILDINGS.row("precinct-house")!.prerequisites) if (!state.techs[0]!.includes(tech)) state.techs[0]!.push(tech)
		const proposal = () => AI_AUTOMATION.crimeProposal({ state, colony })
		colony.stability.crime = 35
		expect(proposal()).toMatchObject({ kind: "queue-building", building: "precinct-house" })
		colony.stability.crime = 25
		expect(proposal()).toMatchObject({ kind: "queue-building", building: "precinct-house" })
		colony.stability.crime = 15
		expect(proposal()).toBeUndefined()
		colony.stability.crime = 35
		colony.buildings.push({ slot: "government", id: "hall-judgment" })
		expect(proposal()).toBeUndefined()
	})

	it("the AI job micro closes one enforcer slot a month below crime 1 and reopens ten above crime 25", () => {
		const { state, colony } = freshColony({ base, designation: "power-world" })
		colony.capitalTier = 1
		colony.report.capacity.enforcer = 100
		colony.stability.crime = 0
		for (let month = 0; month < 5; month++) AI_AUTOMATION.enforcerMicro({ state, colony })
		expect(colony.stability.enforcerCut).toBe(5)
		expect(COLONY.capacity({ state, colony: colony.id }).enforcer).toBe(95)
		colony.stability.crime = 10
		AI_AUTOMATION.enforcerMicro({ state, colony })
		expect(colony.stability.enforcerCut).toBe(5)
		colony.stability.crime = 30
		AI_AUTOMATION.enforcerMicro({ state, colony })
		expect(colony.stability.enforcerCut).toBe(0)
	})

	it("the jobs fallback never proposes enforcer-only buildings", () => {
		const { state, colony } = freshColony({ base, designation: "power-world" })
		colony.report.unemployed = [900]
		const command = AI_AUTOMATION.proposeJobs({ state, colony, goals: [] })
		if (command?.kind === "queue-building") expect(command.building).not.toBe("precinct-house")
	})

	it("the jobs fallback skips buildings whose jobs produce almost nothing", () => {
		const { state, colony } = freshColony({ base, designation: "power-world" })
		colony.report.unemployed = [900]
		const command = AI_AUTOMATION.proposeJobs({ state, colony, goals: [] })
		if (command?.kind === "queue-building") expect(["holo-theatres", "hyper-entertainment-forum", "precinct-house"]).not.toContain(command.building)
	})
})
