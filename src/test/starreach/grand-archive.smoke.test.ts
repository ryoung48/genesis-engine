import { afterAll, beforeAll, describe, expect, it } from "vitest"
import { ACTOR_ROSTER } from "@/model/starreach/actors/roster"
import { ARCHIVE } from "@/model/starreach/archive"
import { ARCHIVE_HOLDINGS } from "@/model/starreach/archive/holdings"
import { CREATURE } from "@/model/starreach/creatures"
import { CREATURE_DESIGN } from "@/model/starreach/creatures/design"
import { STARREACH_GENERATION } from "@/model/starreach/generation"
import { MODIFIERS } from "@/model/starreach/modifiers"
import { RNG } from "@/model/shared/random/rng"
import type { GameState } from "@/model/starreach/state/types"
import { STORY_EFFECTS } from "@/model/starreach/story-effects"
import { TABLES } from "@/model/starreach/tables"
import { REGISTRY } from "@/model/starreach/tick/registry"
import { VIVARIUM } from "@/model/starreach/vivarium"

const TABLE = TABLES.archive()
const C = TABLE.constants[0]
let base: GameState

function fresh(): { state: GameState; empire: number } {
	const state = structuredClone(base)
	const empire = [...state.stockpiles.keys()].find((entry) => ACTOR_ROSTER.kindOf({ state, empire: entry }) === "regular")!
	return { state, empire }
}

function learn(state: GameState, empire: number, techs: string[]): void {
	for (const tech of techs) if (!state.techs[empire]!.includes(tech)) state.techs[empire]!.push(tech)
	MODIFIERS.invalidate()
}

function stock(state: GameState, empire: number): Record<string, number> {
	return state.stockpiles[empire]!.resources as Record<string, number>
}

beforeAll(() => {
	REGISTRY.installAll()
	base = STARREACH_GENERATION.create({ seed: "archive-a", shape: "spiral_2" })
}, 120000)

afterAll(() => {
	REGISTRY.install({ domains: [] })
})

describe("grand archive constants", () => {
	it("reads the archive limits from the game files", () => {
		expect(C.exhibitions).toBe(3)
		expect(C.exhibits).toBe(9)
		expect(C.storageSlots).toBe(60)
		expect(C.cooldownDays).toBe(720)
		expect(C.sellValues).toEqual([250, 500, 1000, 2000])
		expect(C.unlockCosts).toHaveLength(C.exhibits)
		expect(C.rarityModifiers).toEqual([1, 2, 3, 5])
		expect(TABLE.specimens).toHaveLength(261)
		expect(C.types).toHaveLength(C.exhibitions)
	})

	it("splits mutation slots three to two to one over offensive, defensive and auxiliary", () => {
		expect(CREATURE_DESIGN.slotSplit({ slots: 3 })).toEqual({ offensive: 2, defensive: 1, aux: 0 })
		expect(CREATURE_DESIGN.slotSplit({ slots: 6 })).toEqual({ offensive: 3, defensive: 2, aux: 1 })
	})

	it("adds the archive megastructure family and vivarium capacity", () => {
		const stage = TABLES.megastructures().megastructureStages.find((row) => row.id === "grand-archive-0")!
		expect(stage.buildDays).toBe(1800)
		expect(stage.modifiers).toContainEqual({ key: "vivarium-capacity-add", value: C.vivariumCapacity })
	})
})

describe("specimens", () => {
	it("hands out each specimen once through the story op", () => {
		const { state, empire } = fresh()
		const id = TABLE.specimens[0]!.id
		const where = { system: state.galaxy.homes[empire]!, body: -1 }
		const rng = RNG.createStringRng({ seed: "x" })
		expect(STORY_EFFECTS.apply({ state, empire, ops: [{ op: "specimen", specimen: id }], where, rng })).toHaveLength(1)
		expect(STORY_EFFECTS.apply({ state, empire, ops: [{ op: "specimen", specimen: id }], where, rng })).toHaveLength(0)
		expect(ARCHIVE_HOLDINGS.held({ state, empire })).toHaveLength(1)
	})

	it("unlocks exhibits, exhibits the rarest, charges upkeep and sells the overflow of storage", () => {
		const { state, empire } = fresh()
		learn(state, empire, ["galactic-archivism"])
		for (const row of TABLE.specimens.slice(0, C.storageSlots + 20)) ARCHIVE_HOLDINGS.give({ state, empire, specimen: row.id })
		stock(state, empire).energy = 1e6
		const [month] = ARCHIVE.registration.monthlySteps
		for (let step = 0; step < 30; step++) month!({ state })
		const record = state.archive.empires[empire]!
		const exhibited = record.held.filter((entry) => entry.exhibited)
		expect(Object.values(record.unlocked).reduce((sum, value) => sum + value, 0)).toBe(state.archive.stats.unlocks)
		expect(state.archive.stats.unlocks).toBeGreaterThan(3)
		expect(exhibited.length).toBeGreaterThan(0)
		expect(exhibited.length).toBeLessThanOrEqual(state.archive.stats.unlocks)
		expect(record.held.length - exhibited.length).toBeLessThanOrEqual(C.storageSlots)
		expect(state.archive.stats.sold).toBeGreaterThan(0)
		expect(state.archive.stats.energyFromSales).toBeGreaterThanOrEqual(state.archive.stats.sold * C.sellValues[0]!)
	})

	it("holds exhibits back without the archivism tech", () => {
		const { state, empire } = fresh()
		for (const row of TABLE.specimens.slice(0, 5)) ARCHIVE_HOLDINGS.give({ state, empire, specimen: row.id })
		stock(state, empire).energy = 1e6
		ARCHIVE.registration.monthlySteps[0]!({ state })
		expect(state.archive.stats.unlocks).toBe(0)
	})
})

describe("creatures and mutations", () => {
	it("culls a captured critter for DNA, hatches a mutated creature and unlocks a unique mutation tech", () => {
		const { state, empire } = fresh()
		learn(state, empire, ["gravity-wells", "alien-cloning", "controlled-mutations", "controlled-mutations-2", "lasers-1", "ship-armor-1"])
		const resources = stock(state, empire)
		for (const resource of ["food", "minerals", "alloys", "energy", "lattice-crystals", "nebular-gas", "volatile-particulates"]) resources[resource] = 1e6
		state.bio.critters.push({ empire, rarity: "epic", country: "tiyanki", born: state.day })
		const record = state.creatures.empires[empire]!
		record.built.tiyanki = C.uniqueThreshold - 1
		const [month] = CREATURE.registration.monthlySteps
		month!({ state })
		expect(state.creatures.stats.culled).toBe(1)
		expect(record.dna.tiyanki).toBe(2)
		expect(state.creatures.stats.hatched).toBe(1)
		expect(record.ships).toHaveLength(1)
		expect(record.unique).toContain("tiyanki")
		expect(state.techs[empire]).toContain("unique-mutation-tiyanki")
		const ship = state.fleets.fleets.flatMap((fleet) => fleet.ships).find((entry) => entry.id === record.ships[0]!.ship)!
		const design = state.designs[empire]!.designs[ship.design]!
		expect(design.weapons.length).toBeGreaterThan(1)
		expect(design.stats.damagePerTick).toBeGreaterThan(0)
	})

	it("raises vivarium capacity with the archive modifier", () => {
		const { state, empire } = fresh()
		learn(state, empire, ["gravity-wells"])
		const before = VIVARIUM.capacity({ state, empire })
		state.megastructures.sites.push({ id: 9999, empire, family: "grand-archive", stage: "grand-archive-0", target: "", system: state.galaxy.homes[empire]!, body: 0, ship: -1, remaining: 0 })
		MODIFIERS.invalidate()
		expect(VIVARIUM.capacity({ state, empire })).toBe(before + C.vivariumCapacity)
	})
})
