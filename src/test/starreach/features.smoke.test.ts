import { mkdirSync, writeFileSync } from "node:fs"
import { afterAll, beforeAll, describe, expect, it } from "vitest"
import { COLONY } from "@/model/starreach/colonies"
import { COLONY_FEATURES } from "@/model/starreach/colonies/features"
import { GROWTH } from "@/model/starreach/colonies/growth"
import { ECONOMY } from "@/model/starreach/economy"
import { MODIFIERS } from "@/model/starreach/modifiers"
import type { GameState } from "@/model/starreach/state/types"
import { REGISTRY } from "@/model/starreach/tick/registry"
import { buildBase, clone, resetRegistry } from "./economy-fixture"

const EMPIRE = 0
const STATS: Record<string, unknown> = {}

let base: ArrayBuffer

function withFeatures({ ids }: { ids: string[] }): { state: GameState; colony: number; without: GameState } {
	const without = clone(base)
	const state = clone(base)
	const colony = state.colonies[EMPIRE]!
	state.worlds.features.features[colony.body] = ids
	return { state, colony: colony.id, without }
}

function cap({ state, colony, district }: { state: GameState; colony: number; district: "city" | "farming" | "mining" | "generator" }): number {
	return COLONY.districtLimit({ state, colony, district })
}

describe("starreach planetary features", () => {
	beforeAll(() => {
		base = buildBase({ seed: "econ-a", withSources: false })
		REGISTRY.install({ domains: [{ modifierSources: [{ label: "Planet features", source: COLONY_FEATURES.modifierSource }], aiSteps: [], monthlySteps: [], generationSteps: [] }, REGISTRY.REGISTRATIONS.economy] })
	})

	afterAll(() => {
		resetRegistry()
		mkdirSync("stats/starreach", { recursive: true })
		writeFileSync("stats/starreach/features.json", JSON.stringify(STATS, null, 2))
	})

	it("a lush colony's farming cap is 4 higher than the same world without it", () => {
		const { state, colony, without } = withFeatures({ ids: ["lush"] })
		const delta = cap({ state, colony, district: "farming" }) - cap({ state: without, colony, district: "farming" })
		expect(delta).toBe(4)
		expect(cap({ state, colony, district: "mining" })).toBe(cap({ state: without, colony, district: "mining" }))
		STATS.lushFarmingCapDelta = delta
	})

	it("mineral-rich adds 4 mining districts and a minerals output modifier that reaches the economy", () => {
		const { state, colony, without } = withFeatures({ ids: ["ore-rich"] })
		expect(cap({ state, colony, district: "mining" }) - cap({ state: without, colony, district: "mining" })).toBe(4)
		ECONOMY.month({ state })
		ECONOMY.month({ state: without })
		const gain = state.stockpiles[EMPIRE]!.net.minerals - without.stockpiles[EMPIRE]!.net.minerals
		const miners = state.colonies[EMPIRE]!.report.filled.miner / 100
		expect(gain).toBeCloseTo(miners * 4 * 0.15, 6)
		STATS.oreRichMineralGain = gain
	})

	it("tidal lock cuts the city cap by 30 percent and farming by 3", () => {
		const { state, colony, without } = withFeatures({ ids: ["tidal-lock"] })
		const plain = cap({ state: without, colony, district: "city" })
		expect(cap({ state, colony, district: "city" })).toBe(Math.floor(plain * 0.7))
		expect(cap({ state: without, colony, district: "farming" }) - cap({ state, colony, district: "farming" })).toBe(3)
	})

	it("features stack, and a feature-free world adds nothing", () => {
		const { state, colony } = withFeatures({ ids: ["lush", "natural-beauty"] })
		const mods = MODIFIERS.of({ state, scope: { kind: "colony", colony } })
		expect(mods["district-cap:farming"]).toBe(4)
		expect(mods.happiness).toBeCloseTo(0.05, 9)
		const { state: plain } = withFeatures({ ids: [] })
		expect(COLONY_FEATURES.modifierSource({ state: plain, scope: { kind: "colony", colony } })).toEqual({})
	})

	it("a habitability feature shifts colony growth habitability and stays inside 0..1", () => {
		const { state, colony, without } = withFeatures({ ids: ["bleak"] })
		const entry = state.colonies[colony]!
		const group = entry.groups[0]!
		const plain = GROWTH.habitability({ state: without, colony: without.colonies[colony]!, group })
		const bleak = GROWTH.habitability({ state, colony: entry, group })
		expect(bleak).toBeCloseTo(Math.max(0, plain - 0.1), 9)
		const lush = withFeatures({ ids: ["lush"] })
		const lushValue = GROWTH.habitability({ state: lush.state, colony: lush.state.colonies[colony]!, group })
		expect(lushValue).toBeCloseTo(Math.min(1, plain + 0.1), 9)
	})
})
