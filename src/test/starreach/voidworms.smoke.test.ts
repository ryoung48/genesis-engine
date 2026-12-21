import { beforeAll, describe, expect, it } from "vitest"
import { BOMBARDMENT } from "@/model/starreach/armies/bombardment"
import { STARREACH_GENERATION } from "@/model/starreach/generation"
import type { GameState } from "@/model/starreach/state/types"
import { TABLES } from "@/model/starreach/tables"
import { REGISTRY } from "@/model/starreach/tick/registry"
import { VOIDWORM_ACTOR } from "@/model/starreach/voidworms/actor"
import { VOIDWORM_CRISIS } from "@/model/starreach/voidworms/crisis"
import { VOIDWORM_FLEETS } from "@/model/starreach/voidworms/fleets"
import { VOIDWORM_PLAGUE } from "@/model/starreach/voidworms/plague"

const C = TABLES.voidworms().constants[0]
let base: GameState

function clone(state: GameState): GameState {
	return structuredClone(state)
}

function monthly(state: GameState): void {
	for (const step of REGISTRY.monthlySteps()) step({ state })
}

beforeAll(() => {
	REGISTRY.installAll()
	base = STARREACH_GENERATION.create({ seed: "m39b-a", shape: "spiral_2", eras: { midGameStart: 3, endGameStart: 60 } })
}, 240_000)

describe("voidworm nests", () => {
	it("places the nest systems with three nests, nine nymphs, nine juveniles and three matures each", () => {
		const { voidworms } = base
		expect(voidworms.systems.length).toBeGreaterThan(0)
		for (const system of voidworms.systems) {
			expect(VOIDWORM_FLEETS.nestsAt({ state: base, system })).toBe(C.nestsPerSystem)
			expect(VOIDWORM_FLEETS.unitsAt({ state: base, system })).toBe(C.initialSmall + C.initialMedium + C.initialLarge)
		}
	})

	it("stays dormant and non-hostile before the crisis", () => {
		expect(base.voidworms.phase).toBe("dormant")
		expect(VOIDWORM_ACTOR.crisis({ state: base, empire: base.voidworms.empire })).toBe(false)
	})

	it("scales the crisis start chance by the surplus over the nest minimum", () => {
		expect(VOIDWORM_CRISIS.startChance({ state: base })).toBeGreaterThanOrEqual(C.scaling)
		expect(VOIDWORM_CRISIS.startChance({ state: base })).toBeLessThanOrEqual(C.crisisStartChanceCap)
	})
})

describe("voidworm crisis", () => {
	it("flips the actor hostile, adds titans and starts the plague for every regular empire", () => {
		const state = clone(base)
		VOIDWORM_CRISIS.launch({ state })
		expect(state.voidworms.phase).toBe("crisis")
		expect(VOIDWORM_ACTOR.crisis({ state, empire: state.voidworms.empire })).toBe(true)
		expect(VOIDWORM_FLEETS.titanFleets({ state }).length).toBeGreaterThan(0)
		expect(state.situations.active.filter((entry) => entry.type === VOIDWORM_PLAGUE.TYPE).length).toBe(VOIDWORM_PLAGUE.regulars({ state }).length)
	})

	it("only lets crisis titans bombard", () => {
		const state = clone(base)
		VOIDWORM_CRISIS.launch({ state })
		const stance = BOMBARDMENT.stanceOf({ state, empire: state.voidworms.empire })
		expect(stance.id).toBe("voidworm-invasion-crisis")
	})

	it("ends back to dormant behaviour and culls to the population cap", () => {
		const state = clone(base)
		VOIDWORM_CRISIS.launch({ state })
		VOIDWORM_CRISIS.end({ state })
		expect(state.voidworms.phase).toBe("ended")
		expect(VOIDWORM_ACTOR.crisis({ state, empire: state.voidworms.empire })).toBe(false)
		expect(VOIDWORM_FLEETS.units({ state })).toBeLessThanOrEqual(VOIDWORM_FLEETS.maximumPopulation({ state }))
	})

	it("runs twelve months without throwing", () => {
		const state = clone(base)
		for (let month = 0; month < 12; month++) monthly(state)
		expect(state.voidworms.elapsedMonths).toBe(12)
	})
})
