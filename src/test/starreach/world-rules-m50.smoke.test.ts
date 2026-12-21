import { describe, expect, it } from "vitest"
import { TABLES } from "@/model/starreach/tables"

const DECISION_IDS = new Map(TABLES.decisions().decisions.map((row) => [row.id, row]))
const DESIGNATION_IDS = new Map(TABLES.designations().designations.map((row) => [row.id, row]))
const EDICT_IDS = new Set(TABLES.edicts().edicts.map((row) => row.id))
const MODIFIER_IDS = new Map(TABLES.decisions().modifiers.map((row) => [row.id, row]))

describe("M50 world rules tables", () => {
	it("keeps the specialised capital designations behind the capital rules", () => {
		const capital = DESIGNATION_IDS.get("capital-world")!
		expect(capital.weight.base).toBe(1000)
		for (const id of ["capital-smelter", "capital-workshop", "capital-exchange", "capital-quarry"]) expect(DESIGNATION_IDS.get(id)!.weight.base).toBe(0)
		for (const id of ["capital-nest", "capital-core"]) expect(DESIGNATION_IDS.get(id)!.weight.base).toBe(1000)
		expect(JSON.stringify(capital.potential)).toContain('"gestalt"')
		expect(DESIGNATION_IDS.has("bastion-world")).toBe(true)
		expect(DESIGNATION_IDS.has("sanctuary-world")).toBe(true)
	})

	it("ports the population control and crime lord decisions with their modifiers", () => {
		for (const id of ["enact-population-control", "end-population-control", "enact-population-control-gestalt", "end-population-control-gestalt", "negotiate-with-crime-lords", "end-crime-lord-deal"]) {
			expect(DECISION_IDS.has(id)).toBe(true)
		}
		expect(DECISION_IDS.get("enact-population-control")!.cost[0]!.resources.unity).toBe(250)
		expect(DECISION_IDS.get("end-population-control")!.aiWeight.base).toBe(20)
		const control = MODIFIER_IDS.get("population-control")!
		expect(control.modifiers.find((entry) => entry.key === "stability")!.value).toBe(-5)
		expect(control.modifiers.find((entry) => entry.key === "pop-growth")!.value).toBeLessThan(0)
		expect(MODIFIER_IDS.get("crime-lord-deal")!.modifiers.find((entry) => entry.key === "crime-mult")!.value).toBe(0.5)
	})

	it("ports the drone-trade edicts", () => {
		expect(EDICT_IDS.has("industrial-maintenance")).toBe(true)
		expect(EDICT_IDS.has("synaptic-reinforcement")).toBe(true)
	})
})
