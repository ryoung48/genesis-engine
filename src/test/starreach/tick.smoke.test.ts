import { describe, expect, it } from "vitest"
import { STATE } from "@/model/starreach/state"
import { TICK } from "@/model/starreach/tick"
import { REGISTRY } from "@/model/starreach/tick/registry"

describe("starreach clock", () => {
	it("360 days advance one year and run 12 monthly passes", () => {
		let monthlyPasses = 0
		REGISTRY.install({
			domains: [
				{
					modifierSources: [],
					monthlySteps: [],
					aiSteps: [() => void monthlyPasses++],
					generationSteps: [],
				},
			],
		})
		const state = STATE.createEmpty({ seed: "clock" })
		expect(TICK.dateOf({ day: state.day })).toEqual({
			year: 2200,
			month: 1,
			dayOfMonth: 1,
		})
		TICK.advance({ state, days: 29 })
		expect(monthlyPasses).toBe(0)
		TICK.advance({ state, days: 1 })
		expect(monthlyPasses).toBe(1)
		expect(TICK.dateOf({ day: state.day })).toEqual({
			year: 2200,
			month: 2,
			dayOfMonth: 1,
		})
		TICK.advance({ state, days: 330 })
		expect(monthlyPasses).toBe(12)
		expect(TICK.dateOf({ day: state.day })).toEqual({
			year: 2201,
			month: 1,
			dayOfMonth: 1,
		})
		REGISTRY.install({ domains: [] })
	})
})
