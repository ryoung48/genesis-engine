import { beforeAll, describe, expect, it } from "vitest"
import { CRISIS_PATH } from "@/model/starreach/crisis-paths"
import { HYPERTHERMIA_CHANGES } from "@/model/starreach/crisis-paths/hyperthermia/changes"
import type { PathRecord } from "@/model/starreach/crisis-paths/types"
import { FLAGS } from "@/model/starreach/flags"
import { FLEETS } from "@/model/starreach/fleets"
import { STARREACH_GENERATION } from "@/model/starreach/generation"
import type { GameState } from "@/model/starreach/state/types"
import { REGISTRY } from "@/model/starreach/tick/registry"
import { defaultEmpire } from "./economy-fixture"

const PERK = "galactic-hyperthermia"
const MONTH = 30
let base: GameState
let empire = -1

function holder(): { state: GameState; record: PathRecord } {
	const state = structuredClone(base)
	state.traditions[empire]!.perks.push(PERK)
	FLAGS.raise({ state, empire, flag: "Hyperthermia_Lv1_unlocked" })
	state.day += MONTH
	CRISIS_PATH.month({ state })
	return { state, record: CRISIS_PATH.recordOf({ state, empire })! }
}

function core({ state, record }: { state: GameState; record: PathRecord }): void {
	HYPERTHERMIA_CHANGES.spawnCoreSystems({ state, record })
}

function crucible({ state }: { state: GameState }): number {
	const system = state.galaxy.homes[empire]!
	state.megastructures.sites.push({ id: 900, empire, family: "galactic-crucible", stage: "galactic-crucible-1", target: "", system, body: -1, ship: -1, remaining: 0 })
	return system
}

beforeAll(() => {
	REGISTRY.installAll()
	base = STARREACH_GENERATION.create({ seed: "m43e-a", shape: "spiral_2", eras: { midGameStart: 3, endGameStart: 60 } })
	empire = defaultEmpire({ state: base, kind: "regular" })
}, 240_000)

describe("hyperthermia core", () => {
	it("spawns six core systems on a hexagon 25 from the centre, joined in a ring and surveyed", () => {
		const { state, record } = holder()
		const before = state.galaxy.systemCount
		core({ state, record })
		expect(state.galaxy.systemCount).toBe(before + 6)
		expect(record.hyper.core).toHaveLength(6)
		const { positions } = state.galaxy
		for (const [index, entry] of record.hyper.core.entries()) {
			expect(Math.hypot(positions[entry.system * 2]!, positions[entry.system * 2 + 1]!)).toBeCloseTo(25, 5)
			expect(state.worlds.systems.template[entry.system]).toBe("hyperthermia")
			expect(state.worlds.systems.starClass[entry.system]).toBe("m")
			expect(state.knowledge.surveyed[empire * state.galaxy.systemCount + entry.system]).toBe(1)
			const next = record.hyper.core[(index + 1) % 6]!.system
			expect(FLEETS.travelDays({ state, from: entry.system, to: next, speed: 100 })).toBeGreaterThanOrEqual(0)
		}
		const again = state.galaxy.systemCount
		core({ state, record })
		expect(state.galaxy.systemCount).toBe(again)
	})

	it("links the crucible system to three core systems with entropy wormholes and joins the core to the galaxy once", () => {
		const { state, record } = holder()
		const nexus = crucible({ state })
		core({ state, record })
		HYPERTHERMIA_CHANGES.spawnCoreWormholes({ state, record })
		const wormholes = state.actors.bypasses.filter((entry) => entry.kind === "wormhole" && entry.a === nexus)
		expect(wormholes.map((entry) => entry.b).sort()).toEqual([1, 3, 5].map((index) => record.hyper.core[index]!.system).sort())
		const lanes = state.galaxy.laneCount
		HYPERTHERMIA_CHANGES.spawnCoreLanes({ state, record })
		expect(state.galaxy.laneCount).toBe(lanes + 3)
		HYPERTHERMIA_CHANGES.spawnCoreLanes({ state, record })
		expect(state.galaxy.laneCount).toBe(lanes + 3)
	})
})

describe("hyperthermia conduits", () => {
	it("launches a conduit at a bordering system, which flies there, ignites the star and becomes a station", () => {
		const { state, record } = holder()
		const home = crucible({ state })
		const next = [...state.galaxy.laneAdjList.subarray(state.galaxy.laneAdjOffset[home]!, state.galaxy.laneAdjOffset[home + 1]!)][0]!
		state.galaxy.systemOwner[next] = empire
		state.galaxy.systemOwner[home] = empire
		record.hyper.conduitDay = state.day
		const stock = state.stockpiles[empire]!.resources["entropy-crystals"]
		for (let step = 0; step < 14 && record.hyper.ignited === 0; step++) {
			for (let day = 0; day < MONTH; day++) {
				state.day += 1
				FLEETS.day({ state })
			}
			CRISIS_PATH.month({ state })
		}
		expect(record.hyper.spawned).toBeGreaterThan(0)
		expect(record.hyper.ignited).toBeGreaterThan(0)
		const target = record.hyper.crisisStars[0]!
		expect(["m", "red-giant"]).toContain(state.worlds.systems.starClass[target])
		expect(record.hyper.conduits.some((entry) => entry.mode === "station" && entry.target === target)).toBe(true)
		expect(state.stockpiles[empire]!.resources["entropy-crystals"]).toBeGreaterThan(stock)
	})
})

describe("hyperthermia ending", () => {
	it("turns every star red, colonizable worlds volcanic and destroys the colonies of the other empires", () => {
		const { state, record } = holder()
		const rival = state.colonies.find((colony) => colony.empire !== empire && colony.groups.some((group) => group.count > 0))!
		HYPERTHERMIA_CHANGES.applyGalaxyEffect({ state, record })
		const { bodies, systems } = state.worlds
		for (let system = 0; system < state.galaxy.systemCount; system++) expect(["red-giant", "m", "black-hole"]).toContain(systems.starClass[system])
		expect(rival.groups.every((group) => group.count === 0)).toBe(true)
		expect(bodies.classId.some((id) => id === "volcanic")).toBe(true)
		expect(record.hyper.lost).toBeGreaterThan(0)
	})

	it("gives the winner the relic, turns an organic main species infernal and records the victory", () => {
		const { state, record } = holder()
		state.species[empire]!.archetype = "biological"
		HYPERTHERMIA_CHANGES.convertSpecies({ state, record })
		expect(state.species[empire]!.traits).toContain("infernal")
		HYPERTHERMIA_CHANGES.grantRelic({ state, record })
		expect(state.relics.holdings[empire]!.held.some((entry) => entry.relic === "crystallized-singularity")).toBe(true)
		HYPERTHERMIA_CHANGES.declareVictory({ state, record })
		expect(state.score.winner?.empire).toBe(empire)
	})
})
