import { afterAll, beforeAll, describe, expect, it } from "vitest"
import { COLONY_NAMES } from "@/model/starreach/colonies/names"
import type { GameState } from "@/model/starreach/state/types"
import { buildRegularBase, clone, resetRegistry } from "./economy-fixture"

const FARMING_TECHS = ["eco-simulation", "gene-crops", "nano-vitality-crops"]

let base: ArrayBuffer

function capital(): GameState {
	const state = clone(base)
	state.techs[0] = (state.techs[0] ?? []).filter(
		(tech) => !FARMING_TECHS.includes(tech),
	)
	state.governments[0]!.ethics = state.governments[0]!.ethics.filter(
		(ethic) => !ethic.endsWith("devout"),
	)
	return state
}

describe("starreach colony names", () => {
	beforeAll(() => {
		base = buildRegularBase({ seed: "colony-names", withSources: false })
	})
	afterAll(resetRegistry)

	it("names a starting capital's farming district by the first rule that holds", () => {
		const state = capital()
		const colony = state.colonies.findIndex((entry) => entry.empire === 0)
		expect(COLONY_NAMES.district({ state, colony, district: "farming" })).toBe(
			"Basic Farms",
		)
		state.colonies[colony]!.zones.food = "food"
		expect(COLONY_NAMES.district({ state, colony, district: "farming" })).toBe(
			"Basic Farms",
		)
		state.techs[0]!.push("eco-simulation")
		expect(COLONY_NAMES.district({ state, colony, district: "farming" })).toBe(
			"Eco Simulated Farms",
		)
		state.techs[0]!.push("nano-vitality-crops")
		expect(COLONY_NAMES.district({ state, colony, district: "farming" })).toBe(
			"Nano-Vitality Crops",
		)
	})

	it("names a city district by the first rule its zones match", () => {
		const state = capital()
		const colony = state.colonies.findIndex((entry) => entry.empire === 0)
		const zones = state.colonies[colony]!.zones
		zones["city-1"] = "research-unity"
		zones["city-2"] = "industrial"
		expect(COLONY_NAMES.district({ state, colony, district: "city" })).toBe(
			"Space Age Industry",
		)
		zones["city-2"] = "trade"
		expect(COLONY_NAMES.district({ state, colony, district: "city" })).toBe(
			"Information Exchange",
		)
		zones["city-1"] = "research"
		expect(COLONY_NAMES.district({ state, colony, district: "city" })).toBe(
			"Tech Consortium",
		)
		zones["city-1"] = "fortress"
		zones["city-2"] = ""
		expect(COLONY_NAMES.district({ state, colony, district: "city" })).toBe(
			"Fortified Cities",
		)
		zones["city-1"] = ""
		expect(COLONY_NAMES.district({ state, colony, district: "city" })).toBe(
			"City District",
		)
	})

	it("names zones and buildings from the game text", () => {
		expect(COLONY_NAMES.zone("factory")).toBe("Civilian Industry")
		expect(COLONY_NAMES.zone("")).toBe("")
		expect(COLONY_NAMES.building("clone-vats")).toBe("Clone Vats")
		expect(COLONY_NAMES.building("no-such-building")).toBe("No Such Building")
	})
})
