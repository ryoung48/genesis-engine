import { describe, expect, it } from "vitest"
import { STARREACH_GENERATION } from "@/model/starreach/generation"
import { COMMANDS } from "@/model/starreach/commands"
import { STATE } from "@/model/starreach/state"
import { TICK } from "@/model/starreach/tick"
import { REGISTRY } from "@/model/starreach/tick/registry"

function run(seed: string, years: number) {
	const state = STATE.createEmpty({ seed })
	REGISTRY.install({
		domains: [
			{
				modifierSources: [],
				monthlySteps: [],
				aiSteps: [
					({ state: live }) => {
						const rng = STATE.rng({ state: live })
						COMMANDS.apply({
							state: live,
							command: { kind: "noop", empire: rng.randint(-1, 3) },
						})
					},
				],
				generationSteps: [],
			},
		],
	})
	TICK.advance({ state, days: years * TICK.DAYS_PER_YEAR })
	REGISTRY.install({ domains: [] })
	return state
}

describe("starreach determinism", () => {
	it("same seed gives the same hash at years 1, 10 and 25", () => {
		for (const years of [1, 10, 25]) {
			expect(STATE.hash(run("seed-a", years))).toBe(
				STATE.hash(run("seed-a", years)),
			)
		}
		expect(STATE.hash(run("seed-a", 1))).not.toBe(STATE.hash(run("seed-b", 1)))
	})

	it("serialize and deserialize round trip, and the copy keeps running identically", () => {
		const original = run("seed-c", 2)
		const copy = STATE.deserialize(STATE.serialize(original))
		expect(STATE.hash(copy)).toBe(STATE.hash(original))
		expect(copy.rng).toBeInstanceOf(Uint32Array)
		expect(copy.log.some((entry) => !entry.accepted)).toBe(true)
		TICK.advance({ state: original, days: 90 })
		TICK.advance({ state: copy, days: 90 })
		expect(STATE.hash(copy)).toBe(STATE.hash(original))
	})

	it("round trips generated worlds", () => {
		const original = STARREACH_GENERATION.create({ seed: "worlds-a", shape: "ring" })
		const copy = STATE.deserialize(STATE.serialize(original))
		expect(STATE.hash(copy)).toBe(STATE.hash(original))
		expect(copy.worlds.bodies.count).toBe(original.worlds.bodies.count)
		expect(copy.worlds.bodies.orbit).toBeInstanceOf(Float32Array)
		expect(copy.worlds.systems.starClass).toEqual(original.worlds.systems.starClass)
		expect(copy.worlds.nebulas).toEqual(original.worlds.nebulas)
		expect(copy.worlds.deposits.deposits).toEqual(original.worlds.deposits.deposits)
		expect(copy.worlds.features.features).toEqual(original.worlds.features.features)
	})
})
