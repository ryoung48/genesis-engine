import { beforeAll, describe, expect, it } from "vitest"
import { AI_ASCENSION } from "@/model/starreach/ai/ascension"
import { COMMANDS } from "@/model/starreach/commands"
import { STARREACH_GENERATION } from "@/model/starreach/generation"
import { MODIFIERS } from "@/model/starreach/modifiers"
import { ASCENSION } from "@/model/starreach/politics/ascension"
import { COST } from "@/model/starreach/research/cost"
import { SECTOR_RECORDS } from "@/model/starreach/sectors/records"
import type { GameState } from "@/model/starreach/state/types"
import { TABLES } from "@/model/starreach/tables"
import { REGISTRY } from "@/model/starreach/tick/registry"

const EMPIRE = 0
let slots = 0
let effect = 0
let state: GameState

function capital() {
	return state.colonies[SECTOR_RECORDS.coreOf({ state, empire: EMPIRE })!.capital]!
}

function ascend() {
	return COMMANDS.apply({ state, command: { kind: "ascend-colony", empire: EMPIRE, colony: capital().id } })
}

beforeAll(() => {
	REGISTRY.installAll()
	state = STARREACH_GENERATION.create({ seed: "ascension", shape: "spiral_2" })
	const source = { label: "test", source: ({ scope }: Parameters<typeof MODIFIERS.of>[0]) => (scope.kind === "empire" ? { "ascension-slots": slots, "ascension-effect": effect } : {}) }
	REGISTRY.install({ domains: [{ modifierSources: [source], aiSteps: [], monthlySteps: [], generationSteps: [] }] })
	state.stockpiles[EMPIRE]!.resources.unity = 1e6
})

describe("planetary ascension", () => {
	it("caps tiers at 0 below 3 slots, then slots - 2, and 10 with all 8", () => {
		const caps = [2, 3, 5, 7, 8].map((count) => {
			slots = count
			return ASCENSION.cap({ state, empire: EMPIRE })
		})
		expect(caps).toEqual([0, 1, 3, 5, 10])
		slots = 2
		expect(ascend()).toEqual({ accepted: false, reason: "ascension-locked" })
	})

	it("costs 10 unity per empire size plus 60 % per tier held, and cuts the colony's size by 5 % a tier", () => {
		slots = 8
		const size = COST.empireSize({ state, empire: EMPIRE })
		const unity = state.stockpiles[EMPIRE]!.resources.unity
		expect(ASCENSION.cost({ state, empire: EMPIRE })).toBeCloseTo(size * 10, 6)
		expect(ascend()).toEqual({ accepted: true })
		expect(unity - state.stockpiles[EMPIRE]!.resources.unity).toBeCloseTo(size * 10, 6)
		const after = COST.empireSize({ state, empire: EMPIRE })
		expect(after).toBeLessThan(size)
		expect(ASCENSION.cost({ state, empire: EMPIRE })).toBeCloseTo(after * 10 * 1.6, 6)
		effect = 1
		expect(size - COST.empireSize({ state, empire: EMPIRE })).toBeCloseTo(2 * (size - after), 6)
		effect = 0
	})

	it("raises the designation's effects by 10 % a tier", () => {
		REGISTRY.installAll()
		const colony = capital()
		const record = SECTOR_RECORDS.ofColony({ state, colony: colony.id })!
		const row = TABLES.designations().designations.find((entry) => entry.modifiers.length > 0)!
		const { key, value } = row.modifiers[0]!
		const read = () => (MODIFIERS.of({ state, scope: { kind: "colony", colony: colony.id } }) as Record<string, number>)[key] ?? 0
		record.designation = row.id
		colony.ascensionTier = 0
		const plain = read()
		colony.ascensionTier = 5
		expect(read() - plain).toBeCloseTo(value * 0.5, 6)
	})

	it("adds migration pull per tier and Virtuality districts at tiers 1, 5 and 10", () => {
		const colony = capital()
		const read = (key: string) => (MODIFIERS.of({ state, scope: { kind: "colony", colony: colony.id } }) as Record<string, number>)[key] ?? 0
		colony.ascensionTier = 0
		const [pull, cap] = [read("migration-pull"), read("district-cap")]
		colony.ascensionTier = 5
		expect(read("migration-pull") - pull).toBeCloseTo(1.25, 9)
		expect(read("district-cap")).toBe(cap)
		state.traditions[EMPIRE]!.marks.push("virtuality-5")
		expect(read("district-cap") - cap).toBe(2)
	})

	it("is bought by the AI only while it costs at most a tenth of a tradition", () => {
		for (const colony of state.colonies) colony.ascensionTier = 0
		const before = ASCENSION.total({ state, empire: EMPIRE })
		AI_ASCENSION.step({ state })
		expect(ASCENSION.total({ state, empire: EMPIRE })).toBe(before)
	})
})
