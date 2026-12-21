import { afterAll, describe, expect, it } from "vitest"
import { AI_SEAL } from "@/model/starreach/ai/megastructures/seal"
import { GALACTIC_FLAGS } from "@/model/starreach/diplomacy/community/flags"
import { MEGASTRUCTURES } from "@/model/starreach/megastructures"
import { MEGASTRUCTURE_SITES } from "@/model/starreach/megastructures/sites"
import { MODIFIERS } from "@/model/starreach/modifiers"
import { SHROUD_SEAL } from "@/model/starreach/shroud/seal"
import { TABLES } from "@/model/starreach/tables"
import type { GameState } from "@/model/starreach/state/types"
import { resetRegistry } from "@/test/starreach/economy-fixture"
import { quietGame } from "@/test/starreach/fleets-fixture"

const C = TABLES.auras().constants[0]

function fresh(): { state: GameState; empire: number; home: number; near: number; far: number } {
	const state = quietGame({ seed: "shroud-seal-1", sources: [] })
	const empire = state.empireTypes.findIndex((type) => type.kind === "regular")
	const home = state.galaxy.homes[empire]!
	const near = SHROUD_SEAL.neighborsOf({ state, system: home })[0]!
	const far = SHROUD_SEAL.neighborsOf({ state, system: near }).find((system) => system !== home && !SHROUD_SEAL.neighborsOf({ state, system: home }).includes(system))!
	return { state, empire, home, near, far }
}

function seal(state: GameState, empire: number, system: number): void {
	state.megastructures.sites.push({ id: 7000 + system, empire, family: "shroud-seal", stage: "shroud-seal", target: "", system, body: -1, ship: -1, remaining: 0 })
}

afterAll(resetRegistry)

describe("starreach shroud seal", () => {
	it("extracts the seal with its file cost, site rules and a family rank at the largest ai weight", () => {
		const stage = TABLES.megastructures().megastructureStages.find((row) => row.id === "shroud-seal")!
		expect(stage.buildDays).toBe(1800)
		expect(stage.cost).toEqual({ alloys: 500, "void-ore": 100 })
		expect(stage.prerequisites).toEqual(["psionic-suppression"])
		const family = TABLES.megastructures().families.find((row) => row.id === "shroud-seal")!
		expect(family.rules).toEqual(["inside-border", "surveyed-system", "no-seal-in-system"])
		expect(family.aiWeight).toBe(C.sealAiRush)
	})

	it("one seal to a system, and the decay counts own seal, neighbouring seals twice and relic seals two jumps away", () => {
		const { state, empire, home, near, far } = fresh()
		expect(SHROUD_SEAL.decay({ state, system: home })).toBe(0)
		expect(MEGASTRUCTURE_SITES.candidates({ state, empire, family: "shroud-seal" }).some((site) => site.system === home)).toBe(true)
		seal(state, empire, home)
		expect(MEGASTRUCTURE_SITES.candidates({ state, empire, family: "shroud-seal" }).some((site) => site.system === home)).toBe(false)
		expect(SHROUD_SEAL.decay({ state, system: home })).toBe(C.sealDecrease)
		expect(SHROUD_SEAL.decay({ state, system: near })).toBe(-C.sealNeighborTerms)
		expect(SHROUD_SEAL.decay({ state, system: far })).toBe(0)
		state.relics.holdings[empire]!.held.push({ relic: C.sealRelic, receivedDay: 0 })
		expect(SHROUD_SEAL.decay({ state, system: far })).toBe(-1)
		GALACTIC_FLAGS.set({ state, flag: C.sealDisabledFlag, days: 100 })
		expect(SHROUD_SEAL.decay({ state, system: home })).toBe(0)
	})

	it("the lost patron relic pays unity and naval capacity", () => {
		const { state, empire, home } = fresh()
		seal(state, empire, home)
		MODIFIERS.invalidate()
		const before = MEGASTRUCTURES.income({ state, empire }).unity
		const cap = (MODIFIERS.of({ state, scope: { kind: "empire", empire } }) as Record<string, number | undefined>)["naval-cap"] ?? 0
		state.relics.holdings[empire]!.held.push({ relic: C.sealRelic, receivedDay: 0 })
		MODIFIERS.invalidate()
		expect(MEGASTRUCTURES.income({ state, empire }).unity - before).toBe(C.sealRelicUnity)
		expect(((MODIFIERS.of({ state, scope: { kind: "empire", empire } }) as Record<string, number | undefined>)["naval-cap"] ?? 0) - cap).toBe(C.sealRelicNavalCap)
	})

	it("the ai weight is 0 by default, 1000 below three seals once another empire holds the covenant, and 0 beside a seal", () => {
		const { state, empire, home, near } = fresh()
		const other = state.empireTypes.findIndex((type, index) => type.kind === "regular" && index !== empire)
		expect(AI_SEAL.aiWeight({ state, empire, system: home })).toBe(0)
		state.shroud[other]!.patron = "end-of-the-cycle"
		expect(AI_SEAL.aiWeight({ state, empire, system: home })).toBe(C.sealAiRush)
		seal(state, empire, near)
		expect(AI_SEAL.aiWeight({ state, empire, system: home })).toBe(0)
	})
})
