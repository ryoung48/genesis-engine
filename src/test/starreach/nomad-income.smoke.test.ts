import { beforeAll, describe, expect, it } from "vitest"
import { ECONOMY } from "@/model/starreach/economy"
import { STARREACH_GENERATION } from "@/model/starreach/generation"
import { TICK } from "@/model/starreach/tick"
import { REGISTRY } from "@/model/starreach/tick/registry"
import type { GameState } from "@/model/starreach/state/types"

let state: GameState
let nomad: number

beforeAll(() => {
	REGISTRY.installAll()
	state = STARREACH_GENERATION.create({ seed: "nomads-a", shape: "spiral_2", eras: { midGameStart: 30, endGameStart: 60 } })
	nomad = state.actors.nomads.arkships.find((arkship) => state.empireTypes[arkship.empire]!.kind === "regular")!.empire
	TICK.advance({ state, days: 60 })
}, 120_000)

describe("nomad starting income", () => {
	it("gets the country_base rows of country_types/00_country_types.txt:163-263 without the non-nomadic minerals", () => {
		expect(ECONOMY.countryBase({ state, empire: nomad })).toEqual({ energy: 20, physics: 10, society: 10, engineering: 10, influence: 3, unity: 10, alloys: 5, "consumer-goods": 15, food: 20 })
	})

	it("nets positive alloys and research, and no mineral income, in the first months", () => {
		const { net } = state.stockpiles[nomad]!
		expect(net.alloys).toBeGreaterThan(0)
		expect(net.physics).toBeGreaterThan(10)
		expect(net.minerals).toBeLessThanOrEqual(0)
	})
})
