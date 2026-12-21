import { afterAll, beforeAll, describe, expect, it } from "vitest"
import { ACTOR_ROSTER } from "@/model/starreach/actors/roster"
import { FLEETS } from "@/model/starreach/fleets"
import { STARREACH_GENERATION } from "@/model/starreach/generation"
import { RNG } from "@/model/shared/random/rng"
import type { GameState } from "@/model/starreach/state/types"
import { TABLES } from "@/model/starreach/tables"
import { REGISTRY } from "@/model/starreach/tick/registry"
import { VIVARIUM } from "@/model/starreach/vivarium"

const C = TABLES.bioShips().critters[0]
const DRAWS = 10000
const TOLERANCE = 0.05
let base: GameState

function fresh(): GameState {
	return structuredClone(base)
}

function share(counts: Record<string, number>, rarity: string): number {
	return counts[rarity]! / DRAWS
}

function drawCounts(containment: boolean): Record<string, number> {
	const rng = RNG.createStringRng({ seed: `critters-${containment}` })
	const counts: Record<string, number> = { common: 0, rare: 0, epic: 0, exceptional: 0 }
	for (let draw = 0; draw < DRAWS; draw++) counts[VIVARIUM.rarityOf({ rng, containment })]! += 1
	return counts
}

function regularEmpire(state: GameState): number {
	return [...state.species.keys()].find((empire) => ACTOR_ROSTER.kindOf({ state, empire }) === "regular")!
}

function faunaShips(state: GameState, system: number): number {
	return state.actors.fauna.fleets.filter((entry) => entry.system === system).reduce((sum, entry) => sum + (FLEETS.find({ state, id: entry.fleet })?.ships.length ?? 0), 0)
}

function setup(state: GameState) {
	const empire = regularEmpire(state)
	state.techs[empire] = [...new Set([...state.techs[empire]!, C.gravityTech])]
	state.leaders[empire]!.roster.find((leader) => leader.class === "scientist")!.level = 10
	const record = state.actors.fauna.fleets.find((entry) => C.capturableCountries.includes(entry.country) && FLEETS.find({ state, id: entry.fleet })!.ships.length > 3)!
	const fleet = state.fleets.fleets.find((entry) => entry.empire === empire && entry.role === "military")!
	fleet.system = record.system
	fleet.route = []
	fleet.travelLeft = 0
	return { empire, record, fleet }
}

const step = () => VIVARIUM.registration.monthlySteps[0]!

beforeAll(() => {
	REGISTRY.installAll()
	base = STARREACH_GENERATION.create({ seed: "bio-e", shape: "spiral_2" })
}, 120000)

afterAll(() => {
	REGISTRY.install({ domains: [] })
})

describe("critters", () => {
	it("draws common, rare, epic and exceptional critters at 80 / 15 / 4 / 1 over 10000 draws", () => {
		const counts = drawCounts(false)
		C.rarities.forEach((rarity, index) => expect(Math.abs(share(counts, rarity) - C.rarityWeights[index]! / 100)).toBeLessThan(TOLERANCE))
		expect(C.rarityWeights).toEqual([80, 15, 4, 1])
	})

	it("shifts the odds to 69.5 / 23 / 6 / 1.5 under containment protocols", () => {
		const counts = drawCounts(true)
		C.rarities.forEach((rarity, index) => expect(Math.abs(share(counts, rarity) - C.containmentRarityWeights[index]! / 100)).toBeLessThan(TOLERANCE))
		expect(counts.rare! / DRAWS).toBeGreaterThan(0.2)
	})

	it("snares a critter out of a fauna fleet sitting beside a military fleet and puts the empire on cooldown", () => {
		const state = fresh()
		const { empire, record } = setup(state)
		const before = faunaShips(state, record.system)
		step()({ state })
		expect(state.bio.critters.filter((critter) => critter.empire === empire)).toHaveLength(C.capturedShips)
		expect(faunaShips(state, record.system)).toBe(before - C.capturedShips)
		expect(Object.values(state.bio.captured).reduce((sum, count) => sum + count, 0)).toBe(C.capturedShips)
		expect(state.bio.empireCooldowns).toEqual([{ empire, until: state.day + C.aiSnareIntervalDays }])
		step()({ state })
		expect(VIVARIUM.holds({ state, empire })).toBe(C.capturedShips)
		state.day += C.aiSnareIntervalDays
		step()({ state })
		expect(VIVARIUM.holds({ state, empire })).toBe(2 * C.capturedShips)
	})

	it("needs gravity wells and a free vivarium slot", () => {
		const state = fresh()
		const { empire } = setup(state)
		state.techs[empire] = state.techs[empire]!.filter((tech) => tech !== C.gravityTech)
		step()({ state })
		expect(state.bio.critters).toHaveLength(0)
		state.techs[empire]!.push(C.gravityTech)
		expect(VIVARIUM.capacity({ state, empire })).toBe(C.tankCapacity * C.tanksPerEmpire)
		for (let slot = 0; slot < VIVARIUM.capacity({ state, empire }); slot++) state.bio.critters.push({ empire, rarity: "common", country: "tiyanki", born: state.day })
		step()({ state })
		expect(VIVARIUM.holds({ state, empire })).toBe(VIVARIUM.capacity({ state, empire }))
	})

	it("ages critters out after CRITTER_MAX_AGE", () => {
		const state = fresh()
		const empire = regularEmpire(state)
		state.day = 100000
		state.bio.critters.push({ empire, rarity: "rare", country: "amoeba", born: state.day - (C.maxAge * C.critterAgeMonths - 1) * 30 })
		state.bio.critters.push({ empire, rarity: "rare", country: "amoeba", born: state.day - (C.maxAge * C.critterAgeMonths + 1) * 30 })
		step()({ state })
		expect(state.bio.critters).toHaveLength(1)
		expect(state.bio.expired).toBe(1)
	})
})
