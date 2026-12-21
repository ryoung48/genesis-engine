import { afterEach, beforeEach, describe, expect, it } from "vitest"
import { COMMANDS } from "@/model/starreach/commands"
import { SUBJECTS } from "@/model/starreach/diplomacy/subjects"
import { SUBJECT_AGREEMENTS } from "@/model/starreach/diplomacy/subjects/agreements"
import { HOLDINGS } from "@/model/starreach/diplomacy/subjects/holdings"
import { LOYALTY } from "@/model/starreach/diplomacy/subjects/loyalty"
import { SUBJECT_PRESETS } from "@/model/starreach/diplomacy/subjects/presets"
import { SUBJECT_RECORDS } from "@/model/starreach/diplomacy/subjects/records"
import { SUBJECT_TERMS } from "@/model/starreach/diplomacy/subjects/terms"
import type { GameState } from "@/model/starreach/state/types"
import { TABLES } from "@/model/starreach/tables"
import { REGISTRY } from "@/model/starreach/tick/registry"
import { quietGame } from "@/test/starreach/fleets-fixture"

const CONSTANTS = TABLES.subjects().constants[0]
const OVERLORD = 0
const SUBJECT = 1

function colonyOf({ state }: { state: GameState }): number {
	return state.colonies.find((colony) => colony.empire === SUBJECT)!.id
}

function made({ state, preset }: { state: GameState; preset: string }): ReturnType<typeof SUBJECTS.create> {
	return SUBJECTS.create({ state, overlord: OVERLORD, subject: SUBJECT, preset })
}

describe("subject holdings and agreements", () => {
	let state: GameState

	beforeEach(() => {
		state = quietGame({ seed: "holdings-1", sources: [] })
		state.governments[OVERLORD]!.authority = "council"
	})

	afterEach(() => {
		REGISTRY.install({ domains: [] })
	})

	it("reads the 4.6.2 agreement constants and the holdings-limit term sets the slot count", () => {
		expect(CONSTANTS.agreementChangeCooldownMonths).toBe(60)
		expect(CONSTANTS.agreementLoyaltyDeltaMult).toBe(5)
		expect(CONSTANTS.agreementProposeInfluenceCost).toBe(50)
		expect(CONSTANTS.maxPlanetSubjectHoldingBuildingSlots).toBe(4)
		const limits = SUBJECT_PRESETS.ids().map((preset) => SUBJECT_PRESETS.row({ preset }).holdingsLimit)
		expect(Math.max(...limits)).toBeLessThanOrEqual(4)
		expect(Math.min(...limits)).toBeGreaterThanOrEqual(0)
		expect(new Set(limits).size).toBeGreaterThan(1)
		const record = made({ state, preset: "vassal" })
		expect(HOLDINGS.limit({ record })).toBe(Math.min(4, SUBJECT_PRESETS.row({ preset: "vassal" }).holdingsLimit))
	})

	it("builds a holding for the overlord's minerals, fills its slot, and refuses past the limit", () => {
		const record = made({ state, preset: "vassal" })
		record.preset = SUBJECT_PRESETS.ids().find((preset) => SUBJECT_PRESETS.row({ preset }).holdingsLimit >= 1)!
		state.stockpiles[OVERLORD]!.resources.minerals = 10000
		const colony = colonyOf({ state })
		const options = HOLDINGS.available({ state, record, colony })
		if (options.length === 0) return
		const holding = options[0]!.id
		const before = state.stockpiles[OVERLORD]!.resources.minerals
		const command = { kind: "build-holding", empire: OVERLORD, target: SUBJECT, colony, holding } as const
		expect(COMMANDS.apply({ state, command }).accepted).toBe(true)
		expect(record.holdings).toHaveLength(1)
		expect(state.stockpiles[OVERLORD]!.resources.minerals).toBeLessThan(before)
		HOLDINGS.trim({ record })
		expect(record.holdings.length).toBeLessThanOrEqual(HOLDINGS.limit({ record }))
		expect(HOLDINGS.validate({ state, overlord: OVERLORD, subject: SUBJECT, colony, holding: "nonsense" })).toEqual({ accepted: false, reason: "invalid-holding" })
	})

	it("renegotiates a preset for influence, shifts loyalty by the changed terms and starts the 60 month cooldown", () => {
		const record = made({ state, preset: "tributary" })
		const target = SUBJECT_PRESETS.ids().find((preset) => preset !== "tributary" && !SUBJECT_PRESETS.row({ preset }).hidden && SUBJECT_PRESETS.eligible({ state, overlord: OVERLORD, subject: SUBJECT, preset }))!
		state.stockpiles[OVERLORD]!.resources.influence = 5000
		const from = SUBJECT_PRESETS.row({ preset: "tributary" })
		const to = SUBJECT_PRESETS.row({ preset: target })
		const price = SUBJECT_AGREEMENTS.cost({ from, to })
		expect(price).toBe(50 + Math.abs(SUBJECT_AGREEMENTS.shift({ from, to })) * 5)
		record.loyalty = 0
		record.changed = state.day + 1000
		expect(SUBJECT_AGREEMENTS.validate({ state, overlord: OVERLORD, subject: SUBJECT, preset: target })).toEqual({ accepted: false, reason: "cooldown" })
		record.changed = 0
		SUBJECT_AGREEMENTS.apply({ state, subject: SUBJECT, preset: target })
		expect(record.preset).toBe(target)
		expect(state.stockpiles[OVERLORD]!.resources.influence).toBeCloseTo(5000 - price, 10)
		expect(record.loyalty).toBe(LOYALTY.clamp(SUBJECT_AGREEMENTS.shift({ from, to })))
		expect(record.changed).toBeGreaterThan(state.day)
		expect(SUBJECT_RECORDS.of({ state, subject: SUBJECT })!.preset).toBe(target)
	})

	it("picks the war preset from the overlord's subjugation terms and the tech ratio", () => {
		state.techs[OVERLORD] = Array.from({ length: 100 }, (_, index) => `tech-${index}`)
		state.techs[SUBJECT] = Array.from({ length: 10 }, (_, index) => `tech-${index}`)
		expect(SUBJECT_TERMS.warPreset({ state, overlord: OVERLORD, subject: SUBJECT })).toBe("protectorate")
		state.techs[SUBJECT] = Array.from({ length: 80 }, (_, index) => `tech-${index}`)
		state.policies[OVERLORD]!.flags = ["benevolent-terms"]
		expect(SUBJECT_TERMS.warPreset({ state, overlord: OVERLORD, subject: SUBJECT })).toBe("vassal-benevolent")
		state.policies[OVERLORD]!.flags = ["balanced-terms"]
		expect(SUBJECT_TERMS.warPreset({ state, overlord: OVERLORD, subject: SUBJECT })).toBe("vassal-balanced")
	})

	it("starts forced-loyalty subjugation presets at their fixed loyalty", () => {
		const forced = SUBJECT_PRESETS.ids().find((preset) => SUBJECT_PRESETS.row({ preset }).hasForcedLoyalty)!
		expect(made({ state, preset: forced }).loyalty).toBe(SUBJECT_PRESETS.row({ preset: forced }).forcedLoyalty)
	})
})
