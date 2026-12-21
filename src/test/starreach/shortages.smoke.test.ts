import { afterAll, beforeAll, describe, expect, it } from "vitest"
import { AI_SHORTAGES } from "@/model/starreach/ai/shortages"
import { COMMANDS } from "@/model/starreach/commands"
import { CONDITIONS } from "@/model/starreach/conditions"
import { ECONOMY } from "@/model/starreach/economy"
import { EMPIRE_TYPES } from "@/model/starreach/empire-types"
import { STARREACH_GENERATION } from "@/model/starreach/generation"
import { MODIFIERS } from "@/model/starreach/modifiers"
import { OUTLINER } from "@/model/starreach/outliner"
import { SHORTAGES } from "@/model/starreach/shortages"
import type { Shortage } from "@/model/starreach/shortages/types"
import { STABILITY } from "@/model/starreach/stability"
import { STATE } from "@/model/starreach/state"
import type { GameState } from "@/model/starreach/state/types"
import { SITUATION } from "@/model/starreach/situations"
import { TABLES } from "@/model/starreach/tables"
import type { ShortageResourceId } from "@/model/starreach/tables/types"
import { REGISTRY } from "@/model/starreach/tick/registry"
import { FORCED, HIVE, MACHINE } from "./gestalt-fixture"
import { resetRegistry } from "./economy-fixture"

const TABLE = TABLES.shortages()
const C = TABLE.constants[0]
const SITUATIONS = new Map(TABLE.resources.map((resource) => [resource.id, SITUATION.row({ type: resource.situation })]))
const termAmount = (resource: ShortageResourceId, check: string): number => SITUATIONS.get(resource)!.monthly.terms.find((term) => term.checks.includes(check))!.amount
const DAYS_PER_YEAR = 360

let base: ArrayBuffer
let regular = -1

function install(): void {
	REGISTRY.install({
		domains: [REGISTRY.REGISTRATIONS.empire, REGISTRY.REGISTRATIONS.stability, REGISTRY.REGISTRATIONS.economy, REGISTRY.REGISTRATIONS.shortages, REGISTRY.REGISTRATIONS.pops],
	})
}

function fresh(): GameState {
	return STATE.deserialize(base.slice(0))
}

function drain({ state, empire, resource, net, spent }: { state: GameState; empire: number; resource: ShortageResourceId; net: number; spent: number }): void {
	const stock = state.stockpiles[empire]!
	stock.resources[resource] = 0
	stock.net[resource] = net
	stock.spent[resource] = spent
}

function fill({ state, empire, resource, net }: { state: GameState; empire: number; resource: ShortageResourceId; net: number }): void {
	const stock = state.stockpiles[empire]!
	stock.resources[resource] = 500
	stock.net[resource] = net
	stock.spent[resource] = 100
}

function open({ state, empire, resource, progress }: { state: GameState; empire: number; resource: ShortageResourceId; progress: number }): Shortage {
	const shortage: Shortage = { empire, resource, progress, approach: "do-nothing", start: state.day, peak: progress }
	state.shortages.active.push(shortage)
	return shortage
}

function empireMods(state: GameState, empire: number): Record<string, number> {
	return MODIFIERS.of({ state, scope: { kind: "empire", empire } }) as Record<string, number>
}

describe("starreach shortages", () => {
	beforeAll(() => {
		install()
		const state = STARREACH_GENERATION.create({ seed: "shortages-a", shape: "spiral_2", forced: FORCED })
		regular = state.empireTypes.findIndex((type, empire) => !EMPIRE_TYPES.gestalt({ empireType: type }) && empire > MACHINE)
		base = STATE.serialize(state)
		install()
	})

	afterAll(() => {
		resetRegistry()
	})

	it("starts at 15 on an actual deficit only and ignores a deficit the stockpile still covers", () => {
		const state = fresh()
		fill({ state, empire: regular, resource: "energy", net: -20 })
		SHORTAGES.month({ state })
		expect(state.shortages.active).toEqual([])
		drain({ state, empire: regular, resource: "energy", net: -20, spent: 100 })
		SHORTAGES.month({ state })
		expect(state.shortages.active).toHaveLength(1)
		expect(state.shortages.active[0]).toMatchObject({ empire: regular, resource: "energy", progress: SITUATIONS.get("energy")!.initialProgress, approach: "do-nothing" })
	})

	it("rises by 10 x (1 - income / expenses) up to 5 in deficit and falls by 5 with a balanced income or 1 on reserves", () => {
		const state = fresh()
		const shortage = open({ state, empire: regular, resource: "minerals", progress: 40 })
		drain({ state, empire: regular, resource: "minerals", net: -10, spent: 100 })
		expect(SHORTAGES.monthlyProgress({ state, shortage })).toBeCloseTo(1, 9)
		drain({ state, empire: regular, resource: "minerals", net: -50, spent: 100 })
		expect(SHORTAGES.monthlyProgress({ state, shortage })).toBeCloseTo(5, 9)
		drain({ state, empire: regular, resource: "minerals", net: -90, spent: 100 })
		expect(SHORTAGES.monthlyProgress({ state, shortage })).toBe(C.progressMax)
		fill({ state, empire: regular, resource: "minerals", net: -30 })
		expect(SHORTAGES.monthlyProgress({ state, shortage })).toBe(-termAmount("minerals", "has_negative_income_with_stockpile"))
		fill({ state, empire: regular, resource: "minerals", net: 0 })
		expect(SHORTAGES.monthlyProgress({ state, shortage })).toBe(-termAmount("minerals", "resource_income_compare"))
	})

	it("ends without effect when progress falls to 0", () => {
		const state = fresh()
		const shortage = open({ state, empire: regular, resource: "food", progress: 4 })
		fill({ state, empire: regular, resource: "food", net: 5 })
		SHORTAGES.month({ state })
		expect(state.shortages.active).toEqual([])
		expect(state.shortages.records).toEqual([{ empire: regular, resource: "food", start: shortage.start, end: state.day, peak: 4, outcome: "cleared" }])
		expect(state.stockpiles[regular]!.resources.food).toBe(500)
	})

	it("changes stage at 25, 50 and 75 and the effects follow the stage", () => {
		const state = fresh()
		const shortage = open({ state, empire: regular, resource: "energy", progress: 0 })
		const seen = [24.9, 25, 49.9, 50, 74.9, 75, 99].map((progress) => {
			shortage.progress = progress
			return SHORTAGES.stageOf({ shortage })
		})
		expect(seen).toEqual([0, 1, 1, 2, 2, 3, 3])
		const speeds: number[] = []
		const weights: number[] = []
		for (const progress of [10, 30, 60, 90]) {
			shortage.progress = progress
			MODIFIERS.invalidate()
			const mods = empireMods(state, regular)
			speeds.push(mods["ship-speed"] ?? 0)
			weights.push(mods["diplomatic-weight:economy"] ?? 0)
		}
		expect(speeds).toEqual([-0.2, -0.4, -0.6, -0.8])
		expect(weights).toEqual([-0.1, -0.2, -0.33, -0.5])
	})

	it("limits the effects to the empires and archetypes the file names", () => {
		const state = fresh()
		open({ state, empire: MACHINE, resource: "energy", progress: 60 })
		open({ state, empire: regular, resource: "energy", progress: 60 })
		const machine = empireMods(state, MACHINE)
		const normal = empireMods(state, regular)
		expect(machine["job-output:researcher:physics"]).toBeCloseTo(-0.66, 9)
		expect(normal["job-output:researcher:physics"] ?? 0).toBe(0)
		open({ state, empire: HIVE, resource: "minerals", progress: 60 })
		const hive = empireMods(state, HIVE)
		expect(hive["job-output:researcher:society"]).toBeCloseTo(-0.66, 9)
		expect(hive["job-output:artisan"] ?? 0).toBe(0)
		expect(hive["job-output:metallurgist"]).toBeCloseTo(-0.66, 9)
	})

	it("applies the food stage to biological groups only", () => {
		const state = fresh()
		const colony = state.colonies.find((entry) => entry.empire === regular)!
		const group = colony.groups[0]!
		const archetype = state.species[group.speciesId]!.archetype
		const scope = { kind: "group", empire: regular, colony: colony.id, species: group.speciesId, ethic: group.ethic } as const
		const before = { ...(MODIFIERS.of({ state, scope }) as Record<string, number>) }
		open({ state, empire: regular, resource: "food", progress: 80 })
		MODIFIERS.invalidate()
		const after = MODIFIERS.of({ state, scope }) as Record<string, number>
		expect((after.happiness ?? 0) - (before.happiness ?? 0)).toBeCloseTo(archetype === "biological" ? -0.25 : 0, 9)
		expect((after["pop-growth"] ?? 0) - (before["pop-growth"] ?? 0)).toBeCloseTo(archetype === "biological" ? -0.75 : 0, 9)
	})

	it("completes at 100: bailout, ten-year default, lost ships and armies, aborted sister shortages", () => {
		const state = fresh()
		state.day = 25 * DAYS_PER_YEAR
		const shortage = open({ state, empire: regular, resource: "energy", progress: 97 })
		open({ state, empire: regular, resource: "minerals", progress: 30 })
		drain({ state, empire: regular, resource: "energy", net: -50, spent: 100 })
		drain({ state, empire: regular, resource: "minerals", net: -50, spent: 100 })
		const stock = state.stockpiles[regular]!
		const mineralsBefore = stock.resources.minerals
		const lower = TABLES.economy().buildings.find((building) => building.upgrades.length > 0 && state.colonies.some((colony) => colony.empire === regular))!
		const built = state.colonies.find((colony) => colony.empire === regular)!.buildings
		built.push({ slot: built[0]!.slot, id: lower.upgrades[0]! })
		const ships = (): number => state.fleets.fleets.filter((fleet) => fleet.empire === regular).reduce((sum, fleet) => sum + fleet.ships.length, 0)
		const shipsBefore = ships()
		const before = { ...empireMods(state, regular) }
		SHORTAGES.month({ state })
		expect(shortage.progress).toBeGreaterThanOrEqual(SITUATION.completeAt({ row: SITUATIONS.get("energy")! }))
		expect(state.shortages.records.map((record) => [record.resource, record.outcome]).sort()).toEqual([["energy", "bankruptcy"], ["minerals", "aborted"]])
		expect(state.shortages.active).toEqual([])
		const scale = Math.min(C.bailoutScaleMax, Math.floor(25 / C.bailoutYearsPerStep) + C.bailoutScaleBase)
		expect(SHORTAGES.bailoutAmount({ state, resource: "energy" })).toBe(1000 * scale)
		expect(stock.resources.energy).toBe(Math.min(TABLES.economy().constants[0].stockpileCaps.energy!, 1000 * scale))
		expect(stock.resources.minerals).toBe(mineralsBefore + 1000 * scale)
		expect(state.shortages.defaults).toEqual([{ empire: regular, until: state.day + C.defaultedYears * DAYS_PER_YEAR }])
		expect(state.armies.armies.filter((army) => army.empire === regular && army.kind !== "defense")).toHaveLength(0)
		expect(built[built.length - 1]!.id).toBe(lower.id)
		expect(ships()).toBeLessThanOrEqual(shipsBefore)
		MODIFIERS.invalidate()
		const mods = empireMods(state, regular)
		const delta = (key: string) => (mods[key] ?? 0) - (before[key] ?? 0)
		expect(delta("influence-mult")).toBeCloseTo(-0.5, 9)
		expect(delta("unity-output")).toBeCloseTo(-0.5, 9)
		expect(delta("weapon-damage")).toBeCloseTo(0.8 - 0.25, 9)
		expect(delta("ship-cost")).toBeCloseTo(0.25, 9)
		state.day += (C.defaultedYears + 1) * DAYS_PER_YEAR
		SHORTAGES.month({ state })
		expect(state.shortages.defaults).toEqual([])
	})

	it("aborts without a bailout when the empire no longer uses the resource", () => {
		const state = fresh()
		const food = SITUATIONS.get("food")!
		const goods = SITUATIONS.get("consumer-goods")!
		expect(CONDITIONS.evaluate({ predicate: food.abortWhen, context: CONDITIONS.empire({ authorityKind: "machine" }) })).toBe(true)
		expect(CONDITIONS.evaluate({ predicate: food.abortWhen, context: CONDITIONS.empire({ authorityKind: "regular" }) })).toBe(false)
		expect(CONDITIONS.evaluate({ predicate: goods.abortWhen, context: CONDITIONS.empire({ authorityKind: "hive" }) })).toBe(true)
		open({ state, empire: MACHINE, resource: "food", progress: 50 })
		fill({ state, empire: MACHINE, resource: "food", net: 1 })
		SHORTAGES.month({ state })
		expect(state.shortages.active).toEqual([])
		expect(state.shortages.records[0]).toMatchObject({ resource: "food", outcome: "aborted" })
		expect(state.stockpiles[MACHINE]!.resources.food).toBe(500)
	})

	it("lets the empire pick an approach, the AI picks the 0-weight ones only from the third stage, and the approach adds its effects", () => {
		const state = fresh()
		const shortage = open({ state, empire: regular, resource: "energy", progress: 30 })
		const command = { kind: "set-shortage-approach", empire: regular, resource: "energy", approach: "cut-science-investment" } as const
		expect(COMMANDS.validate({ state, command }).accepted).toBe(true)
		expect(COMMANDS.validate({ state, command: { ...command, approach: "do-nothing" } })).toMatchObject({ accepted: false, reason: "already-approach" })
		expect(COMMANDS.validate({ state, command: { ...command, approach: "recycling" } })).toMatchObject({ accepted: false, reason: "unavailable-approach" })
		expect(COMMANDS.validate({ state, command: { ...command, resource: "food" } })).toMatchObject({ accepted: false, reason: "no-shortage" })
		AI_SHORTAGES.step({ state })
		expect(shortage.approach).toBe("do-nothing")
		shortage.progress = 60
		AI_SHORTAGES.step({ state })
		expect(shortage.approach).toBe("cut-science-investment")
		MODIFIERS.invalidate()
		expect(empireMods(state, regular)["job-output:researcher"]).toBeCloseTo(-0.5, 9)
		shortage.progress = 10
		AI_SHORTAGES.step({ state })
		expect(shortage.approach).toBe("do-nothing")
	})

	it("does not also apply the flat deficit modifiers the situations replaced", () => {
		const flagged = fresh()
		const clean = fresh()
		for (const deficit of ["food", "consumer-goods", "minerals"] as const) flagged.stockpiles[regular]!.deficits[deficit] = true
		for (const state of [flagged, clean]) ECONOMY.month({ state })
		for (const deficit of ["food", "consumer-goods", "minerals"] as const) flagged.stockpiles[regular]!.deficits[deficit] = true
		for (const state of [flagged, clean]) STABILITY.month({ state })
		const colonies = clean.colonies.filter((colony) => colony.empire === regular)
		expect(colonies.length).toBeGreaterThan(0)
		for (const colony of colonies) {
			const other = flagged.colonies[colony.id]!
			expect(other.stability.happiness).toBeCloseTo(colony.stability.happiness, 12)
			expect(other.stability.value).toBeCloseTo(colony.stability.value, 12)
		}
		const spent = flagged.stockpiles[regular]!.net
		expect(spent.physics).toBeCloseTo(clean.stockpiles[regular]!.net.physics, 9)
		expect(spent.alloys).toBeCloseTo(clean.stockpiles[regular]!.net.alloys, 9)
		expect(spent.unity).toBeCloseTo(clean.stockpiles[regular]!.net.unity, 9)
	})

	it("shows the active shortage in the outliner's in-progress group", () => {
		const state = fresh()
		open({ state, empire: regular, resource: "alloys", progress: 55 })
		const rows = OUTLINER.of({ state, empire: regular }).groups.find((group) => group.id === "activity")!.rows
		const row = rows.find((entry) => entry.id === "shortage:alloys")!
		expect(row.section).toBe("Shortages")
		expect(row.detail).toBe("stage 3, progress 55, do nothing")
		expect(OUTLINER.of({ state, empire: MACHINE }).groups.find((group) => group.id === "activity")!.rows.some((entry) => entry.id === "shortage:alloys")).toBe(false)
	})

	it("tracks gross expenses so the progress ratio has an income to compare", () => {
		const state = fresh()
		ECONOMY.month({ state })
		const stock = state.stockpiles[regular]!
		expect(stock.spent.energy).toBeGreaterThan(0)
	})
})
