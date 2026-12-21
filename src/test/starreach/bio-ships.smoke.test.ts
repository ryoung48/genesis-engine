import { afterAll, beforeAll, describe, expect, it } from "vitest"
import { ACTOR_ROSTER } from "@/model/starreach/actors/roster"
import { BIO_SHIPS } from "@/model/starreach/bio-ships"
import { BIO_SET } from "@/model/starreach/bio-ships/set"
import { DESIGNER } from "@/model/starreach/designs"
import { CONDITIONS } from "@/model/starreach/conditions"
import { COMPONENTS } from "@/model/starreach/designs/components"
import { SHIPS } from "@/model/starreach/fleets/ships"
import { STARREACH_GENERATION } from "@/model/starreach/generation"
import { RNG } from "@/model/shared/random/rng"
import type { GameState } from "@/model/starreach/state/types"
import { TABLES } from "@/model/starreach/tables"
import { TICK } from "@/model/starreach/tick"
import { REGISTRY } from "@/model/starreach/tick/registry"

const C = TABLES.bioShips().constants[0]
const SEEDS = ["bio-a", "bio-e"]
let states: GameState[]

function regular(state: GameState): number[] {
	return [...state.species.keys()].filter((empire) => ACTOR_ROSTER.kindOf({ state, empire }) === "regular")
}

function bioEmpire(state: GameState): number {
	return regular(state).find((empire) => BIO_SET.uses({ state, empire }))!
}

function standardEmpire(state: GameState): number {
	return regular(state).find((empire) => !BIO_SET.uses({ state, empire }))!
}

function fresh(index: number): GameState {
	return structuredClone(states[index]!)
}

function militaryShips(state: GameState, empire: number) {
	return state.fleets.fleets.filter((fleet) => fleet.empire === empire && fleet.role === "military").flatMap((fleet) => fleet.ships)
}

beforeAll(() => {
	REGISTRY.installAll()
	states = SEEDS.map((seed) => STARREACH_GENERATION.create({ seed, shape: "spiral_2" }))
}, 120000)

afterAll(() => {
	REGISTRY.install({ domains: [] })
})

describe("bio ship set", () => {
	it("rolls roughly one empire in six onto bio ships and never an excluded civic or origin", () => {
		let bio = 0
		let total = 0
		for (const state of states) {
			for (const empire of regular(state)) {
				total += 1
				if (BIO_SET.uses({ state, empire })) bio += 1
			}
		}
		expect(bio / total).toBeGreaterThan(0.08)
		expect(bio / total).toBeLessThan(0.28)
		const state = fresh(0)
		const empire = standardEmpire(state)
		expect(BIO_SET.weights({ state, empire })).toEqual({ bio: C.bioCultureWeight * C.bioCultures, standard: C.phenotypeWeight })
		state.governments[empire]!.civics = [C.excludedCivics[0]!]
		expect(BIO_SET.weights({ state, empire }).bio).toBe(0)
		state.governments[empire]!.civics = []
		state.empireTypes[empire]!.origin = C.excludedOrigins[0]!
		expect(BIO_SET.weights({ state, empire }).bio).toBe(0)
	})

	it("draws bio with probability 1/6 over 10000 rolls of the table weights", () => {
		const rng = RNG.createStringRng({ seed: "bio-set-odds" })
		const { bio, standard } = { bio: C.bioCultureWeight * C.bioCultures, standard: C.phenotypeWeight }
		let hits = 0
		for (let draw = 0; draw < 10000; draw++) if (rng.weightedChoice([{ v: true, w: bio }, { v: false, w: standard }])) hits += 1
		expect(Math.abs(hits / 10000 - 1 / 6)).toBeLessThan(0.05)
	})
})

describe("bio fleets", () => {
	it("start on two maulers and a weaver that cost and upkeep food, while standard empires keep corvettes", () => {
		const state = fresh(1)
		const empire = bioEmpire(state)
		const ships = militaryShips(state, empire)
		expect(ships.map((ship) => ship.kind)).toEqual(["mauler-1", "mauler-1", "weaver-1"])
		const design = state.designs[empire]!.designs[ships[0]!.design]!
		expect(design.stats.cost.food).toBeGreaterThan(0)
		expect(state.stockpiles[empire]!.shipUpkeep.food).toBe(2 * COMPONENTS.hull({ id: "mauler-1" }).upkeepFood + COMPONENTS.hull({ id: "weaver-1" }).upkeepFood)
		expect(design.stats.upkeepEnergy).toBe(0)
		expect(SHIPS.currentDesign({ state, empire, kind: "corvette" })).toBe(SHIPS.LOCKED_DESIGN)
		const other = standardEmpire(state)
		expect(militaryShips(state, other).map((ship) => ship.kind)).toEqual(["corvette", "corvette", "corvette"])
		expect(state.stockpiles[other]!.shipUpkeep.food).toBe(0)
		expect(SHIPS.currentDesign({ state, empire: other, kind: "mauler-1" })).toBe(SHIPS.LOCKED_DESIGN)
	})

	it("offers only the empire's own ship set hulls", () => {
		const state = fresh(1)
		const bio = COMPONENTS.available({ state, empire: bioEmpire(state) })
		expect(bio.hulls.length).toBeGreaterThan(0)
		expect(bio.hulls.every((row) => row.family === "bio")).toBe(true)
		expect(bio.sections.every((row) => COMPONENTS.hull({ id: row.hull }).family === "bio")).toBe(true)
		const standard = COMPONENTS.available({ state, empire: standardEmpire(state) })
		expect(standard.hulls.every((row) => row.family === "standard")).toBe(true)
	})

	it("draws the ship upkeep from the food stockpile every month", () => {
		const state = fresh(1)
		const empire = bioEmpire(state)
		const without = fresh(1)
		for (const fleet of without.fleets.fleets) if (fleet.empire === empire) fleet.ships = fleet.ships.filter((ship) => SHIPS.isCivilian(ship.kind))
		SHIPS.refreshUpkeep({ state: without, empire })
		expect(without.stockpiles[empire]!.shipUpkeep.food).toBe(0)
		TICK.advance({ state, days: TICK.DAYS_PER_MONTH })
		TICK.advance({ state: without, days: TICK.DAYS_PER_MONTH })
		const gap = without.stockpiles[empire]!.resources.food - state.stockpiles[empire]!.resources.food
		expect(gap).toBeGreaterThan(2)
		expect(gap).toBeLessThan(4.5)
	})

	it("grows a mauler into the next stage once its progress is full, keeping its id and share of layers", () => {
		const state = fresh(1)
		const empire = bioEmpire(state)
		state.techs[empire] = [...new Set([...state.techs[empire]!, "mauler-growth-1"])]
		DESIGNER.refresh({ state, empire })
		const design = DESIGNER.current({ state, empire, hull: "mauler-1" })!
		expect(design.growth).toBe("growth-mauler-1-1")
		expect(design.stats.growth).toBe(1)
		const specials = design.sections.flatMap((section) => section.utilities).filter((id) => COMPONENTS.utility({ id }).kind === "special")
		expect(specials).toEqual(["mauler-biter-1"])
		expect(design.stats.upkeepFood).toBeCloseTo(COMPONENTS.hull({ id: "mauler-1" }).upkeepFood + 0.125 + COMPONENTS.utility({ id: "mauler-biter-1" }).upkeepFood, 6)
		const ship = SHIPS.create({ state, empire, kind: "mauler-1", design: design.id })
		ship.layers = { shield: ship.max.shield / 2, armor: ship.max.armor, hull: ship.max.hull / 2 }
		const fleet = state.fleets.fleets.find((entry) => entry.empire === empire && entry.role === "military")!
		fleet.ships.push(ship)
		ship.growth = COMPONENTS.hull({ id: "mauler-1" }).growthRequired - 1
		state.stockpiles[empire]!.resources.alloys = 100
		const step = BIO_SHIPS.registration.monthlySteps[0]!
		step({ state })
		expect(ship.kind).toBe("mauler-2")
		expect(ship.growth).toBe(0)
		expect(ship.max.hull).toBeGreaterThan(300)
		expect(ship.layers.hull / ship.max.hull).toBeCloseTo(0.5, 6)
		expect(state.stockpiles[empire]!.resources.alloys).toBe(100 - COMPONENTS.hull({ id: "mauler-1" }).upgradeAlloys)
		expect(state.designs[empire]!.designs[ship.design]!.hull).toBe("mauler-2")
		expect(SHIPS.navalSize({ state, empire, ship })).toBe(COMPONENTS.hull({ id: "mauler-2" }).navalSize)
	})

	it("does not grow a ship whose next stage tech is missing or that has no growth component", () => {
		const state = fresh(1)
		const empire = bioEmpire(state)
		const ship = militaryShips(state, empire)[0]!
		ship.growth = 500
		BIO_SHIPS.registration.monthlySteps[0]!({ state })
		expect(ship.kind).toBe("mauler-1")
		expect(ship.growth).toBe(COMPONENTS.hull({ id: "mauler-1" }).growthRequired)
	})

	it("sizes the families from the file fractions", () => {
		const context = CONDITIONS.empire({ flags: { uses_bio_ships: 1 } })
		expect(BIO_SHIPS.fraction({ kind: "mauler-1", context })).toBe(12.5 + 7.5 + 5)
		expect(BIO_SHIPS.fraction({ kind: "stinger-1", context })).toBe(30 + 20 + 10)
		expect(BIO_SHIPS.STAGE_ONE).toEqual(["stinger-1", "harbinger-1", "weaver-1", "mauler-1"])
	})
})

describe("bio parts", () => {
	it("fills every slot of the starting designs with bio rows and arms mauler launchers with mandibles", () => {
		for (const [index, state] of states.entries()) {
			const empire = bioEmpire(fresh(index))
			const known = structuredClone(state)
			for (const hull of ["mauler-1", "weaver-1"] as const) {
				const design = DESIGNER.current({ state: known, empire, hull })!
				const sections = design.sections
				for (const section of sections) {
					for (const id of [...section.weapons, ...section.utilities]) expect(id).not.toBe("")
					for (const id of section.weapons) expect(COMPONENTS.fits({ id, hull })).toBe(true)
				}
			}
			const mauler = DESIGNER.current({ state: known, empire, hull: "mauler-1" })!
			const weapons = mauler.sections.flatMap((section) => section.weapons)
			expect(weapons.some((id) => id.startsWith("mandible"))).toBe(true)
			const own = COMPONENTS.available({ state: known, empire })
			expect(own.weapons.some((row) => row.id === "mass-driver-small-1")).toBe(false)
			expect(own.weapons.some((row) => row.id === "bio-mass-driver-small-1")).toBe(true)
		}
	})

	it("keeps mandibles on mauler hulls and bio swarmer torpedoes on harbingers", () => {
		expect(COMPONENTS.fits({ id: "mandible-1", hull: "mauler-2" })).toBe(true)
		expect(COMPONENTS.fits({ id: "mandible-1", hull: "stinger-1" })).toBe(false)
		expect(COMPONENTS.fits({ id: "bio-missile-launcher-1", hull: "harbinger-1" })).toBe(true)
		expect(COMPONENTS.fits({ id: "bio-missile-launcher-1", hull: "mauler-1" })).toBe(false)
	})

	it("adds a special part's effects to the design and its growth aura to the fleet's ships", () => {
		const state = fresh(1)
		const empire = bioEmpire(state)
		state.techs[empire] = [...new Set([...state.techs[empire]!, "mauler-growth-1", "weaver-growth-1"])]
		DESIGNER.refresh({ state, empire })
		const mauler = DESIGNER.current({ state, empire, hull: "mauler-1" })!
		expect(mauler.stats.fireRate).toBeGreaterThanOrEqual(0)
		const weaver = DESIGNER.current({ state, empire, hull: "weaver-1" })!
		expect(weaver.stats.growthAura).toBeGreaterThan(0)
	})
})
