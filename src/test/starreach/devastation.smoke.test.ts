import { afterEach, describe, expect, it } from "vitest"
import { ARMIES } from "@/model/starreach/armies"
import { BOMBARDMENT } from "@/model/starreach/armies/bombardment"
import { DEVASTATION } from "@/model/starreach/armies/devastation"
import { ROSTER } from "@/model/starreach/armies/roster"
import { COLONY } from "@/model/starreach/colonies"
import { COMBAT } from "@/model/starreach/combat"
import { CONDITIONS } from "@/model/starreach/conditions"
import { ECONOMY } from "@/model/starreach/economy"
import { EXPLAIN } from "@/model/starreach/explain"
import { FLEETS } from "@/model/starreach/fleets"
import { SHIPS } from "@/model/starreach/fleets/ships"
import { MEGASTRUCTURE_GUNS } from "@/model/starreach/megastructures/guns"
import type { MegaSite } from "@/model/starreach/megastructures/types"
import { MODIFIERS } from "@/model/starreach/modifiers"
import { COLONY_CONTEXT } from "@/model/starreach/sectors/context"
import type { GameState } from "@/model/starreach/state/types"
import { TABLES } from "@/model/starreach/tables"
import { OCCUPATION } from "@/model/starreach/territory/occupation"
import { REGISTRY } from "@/model/starreach/tick/registry"
import { STARREACH_GENERATION } from "@/model/starreach/generation"
import { STATE } from "@/model/starreach/state"
import { UNPLUGGED_AFTERMATH } from "@/model/starreach/unplugged/aftermath"
import { installQuiet, quietGame, restore, spawnShips, unlockHulls } from "@/test/starreach/fleets-fixture"

const SEED = "devastation-1"
const ATTACKER = 0
const DEFENDER = 1
const CONSTANTS = TABLES.armies().constants[0]
const POPS_PER_JOB = TABLES.economy().constants[0].popsPerJob

function arena(): { state: GameState; colony: number; system: number } {
	const state = quietGame({ seed: SEED, sources: [] })
	unlockHulls({ state, empire: ATTACKER })
	COMBAT.setHostile({ state, a: ATTACKER, b: DEFENDER, hostile: true })
	state.fleets.fleets = []
	const colony = state.colonies.find((entry) => entry.empire === DEFENDER)!
	for (const outpost of state.territory.outposts) if (outpost.system === colony.system) outpost.hp = 0
	OCCUPATION.set({ state, system: colony.system, occupier: ATTACKER })
	return { state, colony: colony.id, system: colony.system }
}

function sure(value: number) {
	return { random: () => value, randint: (low: number) => low }
}

describe("planet devastation", () => {
	afterEach(() => {
		REGISTRY.install({ domains: [] })
	})

	it("is 100 minus the planet health that bombardment reads, from one record", () => {
		const { state, colony } = arena()
		expect(DEVASTATION.of({ state, colony })).toBe(0)
		DEVASTATION.add({ state, colony, amount: 40 })
		expect(DEVASTATION.of({ state, colony })).toBe(40)
		expect(BOMBARDMENT.health({ state, colony })).toBe(60)
		expect(state.armies.planets).toHaveLength(1)
		DEVASTATION.add({ state, colony, amount: 200 })
		expect(DEVASTATION.of({ state, colony })).toBe(100)
		DEVASTATION.add({ state, colony, amount: -500 })
		expect(DEVASTATION.of({ state, colony })).toBe(0)
		expect(state.armies.planets).toHaveLength(0)
	})

	it("heals 0.05 a day after 60 quiet days and not before", () => {
		const { state, colony } = arena()
		DEVASTATION.damage({ state, colony, amount: 50 })
		for (let day = 0; day < CONSTANTS.planetHealthRegenDelay - 1; day++) ARMIES.day({ state })
		expect(DEVASTATION.of({ state, colony })).toBe(50)
		for (let day = 0; day < 21; day++) ARMIES.day({ state })
		expect(DEVASTATION.of({ state, colony })).toBeCloseTo(50 - 21 * CONSTANTS.planetHealthRegen, 9)
	})

	it("does not restart the quiet timer for devastation added by an event", () => {
		const { state, colony } = arena()
		DEVASTATION.damage({ state, colony, amount: 10 })
		state.armies.planets[0]!.quietDays = 30
		DEVASTATION.add({ state, colony, amount: 10 })
		expect(state.armies.planets[0]!.quietDays).toBe(30)
		DEVASTATION.damage({ state, colony, amount: 10 })
		expect(state.armies.planets[0]!.quietDays).toBe(0)
	})

	it("applies the planet_devastation modifier scaled by the share, through the colony modifier sources", () => {
		const { state, colony } = arena()
		const entry = state.colonies[colony]!
		const housing = COLONY.housing({ state, colony })
		const before = { ...(MODIFIERS.of({ state, scope: { kind: "colony", colony } }) as Record<string, number | undefined>) }
		DEVASTATION.add({ state, colony, amount: 40 })
		MODIFIERS.invalidate()
		const mods = MODIFIERS.of({ state, scope: { kind: "colony", colony } }) as Record<string, number | undefined>
		for (const { key, value } of CONSTANTS.devastationModifiers) expect((mods[key] ?? 0) - (before[key] ?? 0), key).toBeCloseTo(value * 0.4, 9)
		expect(CONSTANTS.devastationModifiers.map((row) => row.key).sort()).toEqual(["amenities", "housing-mult", "job-output:all", "job-upkeep:all", "migration-pull", "pop-growth"])
		expect(COLONY.housing({ state, colony })).toBeCloseTo(housing * 0.6, 6)
		DEVASTATION.add({ state, colony, amount: 60 })
		expect(COLONY.housing({ state, colony })).toBeCloseTo(0, 6)
		expect(entry.empire).toBe(DEFENDER)
	})

	it("shows Devastation in the colony breakdowns", () => {
		const { state, colony } = arena()
		DEVASTATION.add({ state, colony, amount: 50 })
		MODIFIERS.invalidate()
		for (const key of ["pop-growth", "job-output:all", "amenities"] as const) {
			const line = EXPLAIN.lines({ state, scope: { kind: "colony", colony }, key }).find((entry) => entry.source === "Devastation")
			expect(line, key).toBeDefined()
			expect(line!.value).toBeLessThan(0)
			if (key !== "amenities") expect(line!.value).toBeCloseTo(-0.5, 9)
		}
	})

	it("cuts a colony's output at full devastation and leaves a clean colony alone", () => {
		const { state, colony } = arena()
		state.colonies[colony]!.occupier = COLONY.NO_OCCUPIER
		const baseline = restore(state)
		DEVASTATION.add({ state, colony, amount: 100 })
		MODIFIERS.invalidate()
		ECONOMY.month({ state })
		ECONOMY.month({ state: baseline })
		const hurt = state.stockpiles[DEFENDER]!.net
		const free = baseline.stockpiles[DEFENDER]!.net
		expect(free.physics).toBeGreaterThan(0)
		expect(hurt.physics).toBeLessThan(free.physics)
		expect(hurt.energy).toBeLessThan(free.energy)
	})

	it("compiles planet_devastation triggers to the colony's real value", () => {
		const { state, colony } = arena()
		DEVASTATION.add({ state, colony, amount: 30 })
		const context = COLONY_CONTEXT.of({ state, colony: state.colonies[colony]! })
		expect(context.devastation).toBe(30)
		expect(CONDITIONS.evaluate({ predicate: { op: "planet-devastation", cmp: ">=", value: 15 }, context })).toBe(true)
		expect(CONDITIONS.evaluate({ predicate: { op: "planet-devastation", cmp: ">=", value: 50 }, context })).toBe(false)
	})

	it("scores bombardment as the same record and returns the colonies it hit", () => {
		const { state, colony, system } = arena()
		spawnShips({ state, empire: ATTACKER, system, kind: "corvette", count: 10 })
		const hits = BOMBARDMENT.day({ state })
		expect(hits).toEqual([{ colony, bomber: ATTACKER }])
		expect(DEVASTATION.of({ state, colony })).toBeGreaterThan(0)
	})

	it("ruins a district, then a building, only at full devastation, and never pops the safe floor", () => {
		const { state, colony } = arena()
		const entry = state.colonies[colony]!
		const districts = () => COLONY.DISTRICT_TYPES.reduce((sum, district) => sum + entry.districts[district], 0)
		const [districtsBefore, buildingsBefore] = [districts(), entry.buildings.length]
		DEVASTATION.add({ state, colony, amount: 99 })
		expect(DEVASTATION.ruin({ state, colony: entry, rng: sure(0) })).toBe(false)
		expect([districts(), entry.buildings.length]).toEqual([districtsBefore, buildingsBefore])
		DEVASTATION.add({ state, colony, amount: 1 })
		expect(DEVASTATION.ruin({ state, colony: entry, rng: sure(0.5) })).toBe(false)
		expect(DEVASTATION.ruin({ state, colony: entry, rng: sure(0) })).toBe(true)
		expect(districts()).toBe(districtsBefore - 1)
		expect(entry.buildings.length).toBe(buildingsBefore - 1)
		const pops = COLONY.totalPops({ groups: entry.groups })
		expect(pops).toBeGreaterThan(CONSTANTS.collateralDamageGroundCombatSafePops + POPS_PER_JOB)
		expect(DEVASTATION.collateralKill({ state, colony: entry, damage: 100, rng: sure(0) })).toBe(POPS_PER_JOB)
		expect(COLONY.totalPops({ groups: entry.groups })).toBe(pops - POPS_PER_JOB)
		entry.groups[0]!.count = CONSTANTS.collateralDamageGroundCombatSafePops + POPS_PER_JOB - 1
		entry.groups.splice(1)
		expect(DEVASTATION.collateralKill({ state, colony: entry, damage: 100, rng: sure(0) })).toBe(0)
	})

	it("adds collateral damage while armies fight, caps it per side per day and spares a defense-only colony", () => {
		const { state, colony } = arena()
		const entry = state.colonies[colony]!
		const mods = MODIFIERS.of({ state, scope: { kind: "empire", empire: ATTACKER } })
		for (let index = 0; index < 8; index++) ROSTER.create({ state, empire: ATTACKER, kind: "assault", place: "landed", colony, ship: ROSTER.NO_COLONY, landingLeft: 0, mods })
		let peak = 0
		let before = 0
		for (let day = 0; day < 30; day++) {
			before = DEVASTATION.of({ state, colony })
			ARMIES.day({ state })
			peak = Math.max(peak, DEVASTATION.of({ state, colony }) - before)
		}
		expect(DEVASTATION.of({ state, colony })).toBeGreaterThan(0)
		expect(peak).toBeLessThanOrEqual(CONSTANTS.collateralDamageMaxPerDay * CONSTANTS.planetHealthMax * 2 + 1e-9)
		expect(entry.empire).toBe(DEFENDER)
		const quiet = arena()
		for (let day = 0; day < 30; day++) ARMIES.day({ state: quiet.state })
		expect(DEVASTATION.of({ state: quiet.state, colony: quiet.colony })).toBe(0)
	})

	it("devastates colonies hit by a charged dyson gun, a tenth behind a planetary shield generator", () => {
		const { state, colony, system } = arena()
		const site = { id: 9999, stage: "dyson-gun-2", system: 0 } as MegaSite
		state.stockpiles[ATTACKER]!.resources.energy = TABLES.megastructures().constants[0]!.gunDevastationEnergy
		MEGASTRUCTURE_GUNS.fire({ state, command: { kind: "fire-dyson-gun", empire: ATTACKER, site: site.id, system }, site })
		expect(DEVASTATION.of({ state, colony })).toBe(25)
		DEVASTATION.add({ state, colony, amount: -25 })
		state.colonies[colony]!.buildings.push({ slot: "government", id: "planetary-shield-generator" })
		state.day += 40
		state.stockpiles[ATTACKER]!.resources.energy = 10000
		MEGASTRUCTURE_GUNS.fire({ state, command: { kind: "fire-dyson-gun", empire: ATTACKER, site: site.id, system }, site })
		expect(DEVASTATION.of({ state, colony })).toBe(2.5)
		DEVASTATION.add({ state, colony, amount: -2.5 })
		state.stockpiles[ATTACKER]!.resources.energy = 9999
		MEGASTRUCTURE_GUNS.fire({ state, command: { kind: "fire-dyson-gun", empire: ATTACKER, site: site.id, system }, site })
		expect(DEVASTATION.of({ state, colony })).toBe(0)
		expect(FLEETS.find({ state, id: -1 })).toBeUndefined()
		expect(SHIPS.NO_DESIGN).toBeLessThan(0)
	})

	it("starts a payback empire's home world at 33 devastation", () => {
		installQuiet({ sources: [] })
		const state = STARREACH_GENERATION.create({ seed: SEED, shape: "spiral_2", forced: [{ empire: 1, archetype: "biological", ethicWeights: { egalitarian: 1 }, authority: "democratic", civic: "meritocracy", origin: "payback" }] })
		const payback = 1
		expect(state.empireTypes[payback]!.origin).toBe("payback")
		const home = state.colonies.find((colony) => colony.empire === payback)!
		expect(DEVASTATION.of({ state, colony: home.id })).toBe(33)
	})

	it("adds 25 devastation to the home world when the unplugged 5002 option b is picked", () => {
		const forced = [1, 2].map((empire) => ({ empire, archetype: "biological" as const, ethicWeights: { martial: 1 }, authority: "autocrat", civic: "warrior-culture", origin: "unplugged" }))
		installQuiet({ sources: [] })
		const base = STATE.serialize(STARREACH_GENERATION.create({ seed: "m45b-1", shape: "spiral_2", forced }))
		const seen = new Set<number>()
		for (let day = 0; day < 30; day++) {
			const state = STATE.deserialize(base.slice(0))
			state.day += day
			state.stockpiles[1]!.resources.alloys = 0
			state.stockpiles[1]!.resources.minerals = 0
			state.unplugged.aftermath.push({ empire: 1, event: "unplugged.5002", day: state.day })
			UNPLUGGED_AFTERMATH.month({ state })
			const home = state.colonies.find((colony) => colony.empire === 1 && colony.body === ECONOMY.homeBody({ state, empire: 1 }))!
			seen.add(DEVASTATION.of({ state, colony: home.id }))
		}
		expect([...seen].sort()).toEqual([0, 25])
	})
})
