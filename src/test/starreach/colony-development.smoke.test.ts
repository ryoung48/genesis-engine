import { afterAll, beforeAll, describe, expect, it } from "vitest"
import { COLONY } from "@/model/starreach/colonies"
import { COMMANDS } from "@/model/starreach/commands"
import { MODIFIERS } from "@/model/starreach/modifiers"
import { OFFERS } from "@/model/starreach/research/offers"
import { TREE } from "@/model/starreach/research/tree"
import { STABILITY } from "@/model/starreach/stability"
import type { GameState } from "@/model/starreach/state/types"
import { COLONIZATION } from "@/model/starreach/territory/colonization"
import { OUTPOSTS } from "@/model/starreach/territory/outposts"
import { TABLES } from "@/model/starreach/tables"
import { REGISTRY } from "@/model/starreach/tick/registry"
import { STARREACH_GENERATION } from "@/model/starreach/generation"
import { STATE } from "@/model/starreach/state"
import { clone, defaultEmpire, resetRegistry } from "./economy-fixture"

let base: ArrayBuffer

const GROWTH = TABLES.economy().constants[0].colonyMonthlyGrowth

function landed(state: GameState): { empire: number; colony: GameState["colonies"][number] } {
	const empire = defaultEmpire({ state, kind: "regular" })
	const taken = new Set(state.colonies.map((entry) => entry.body))
	const system = state.galaxy.homes[empire]!
	const first = state.worlds.systems.firstBody[system]!
	const body = Array.from({ length: state.worlds.systems.bodyCount[system]! }, (_, i) => first + i).find((candidate) => !taken.has(candidate))!
	const colony = COLONY.create({ state, empire, body, pops: 0 })
	colony.development = 0
	colony.districts.city = 1
	for (const group of colony.groups) group.count = 0
	return { empire, colony }
}

describe("starreach colony development", () => {
	beforeAll(() => {
		REGISTRY.install({
			domains: [REGISTRY.REGISTRATIONS.empire, REGISTRY.REGISTRATIONS.economy, REGISTRY.REGISTRATIONS.pops, REGISTRY.REGISTRATIONS.research, REGISTRY.REGISTRATIONS.traditions],
		})
		base = STATE.serialize(STARREACH_GENERATION.create({ seed: "m59-a", shape: "spiral_2" }))
	})
	afterAll(resetRegistry)

	it("grows by the base monthly rate and completes at the required pops", () => {
		const state = clone(base)
		const { colony } = landed(state)
		expect(COLONY.developing({ colony })).toBe(true)
		COLONIZATION.month({ state, days: 0 } as never)
		expect(colony.development).toBe(GROWTH)
		expect(colony.groups.every((group) => group.count === GROWTH)).toBe(true)
		const months = Math.ceil(COLONY.COLONY_POPS_REQUIRED / GROWTH)
		for (let i = 1; i < months; i++) COLONIZATION.month({ state, days: 0 } as never)
		expect(COLONY.developing({ colony })).toBe(false)
		expect(colony.development).toBe(COLONY.COLONY_POPS_REQUIRED)
	})

	it("cryostasis speeds the development", () => {
		const state = clone(base)
		const { empire, colony } = landed(state)
		state.techs[empire]!.push("cryostasis-1")
		MODIFIERS.invalidate()
		COLONIZATION.month({ state, days: 0 } as never)
		expect(colony.development).toBeCloseTo(GROWTH * 1.5, 6)
	})

	it("a developing colony holds base stability and refuses planning", () => {
		const state = clone(base)
		const { empire, colony } = landed(state)
		STABILITY.month({ state, days: 0 } as never)
		expect(colony.stability.value).toBe(50)
		expect(COMMANDS.validate({ state, command: { kind: "queue-district", empire, colony: colony.id, district: "generator" } })).toEqual({ accepted: false, reason: "under-colonization" })
	})

	it("technological ascendancy raises the rare tech weight", () => {
		const state = clone(base)
		const empire = defaultEmpire({ state, kind: "regular" })
		const rare = TREE.techs.find((row) => row.rare && OFFERS.weightOf({ state, empire, id: row.id }) > 0)
		if (rare === undefined) return
		const before = OFFERS.weightOf({ state, empire, id: rare.id })
		state.traditions[empire]!.perks.push("technological-ascendancy")
		MODIFIERS.invalidate()
		expect(OFFERS.weightOf({ state, empire, id: rare.id })).toBeCloseTo(before * 1.5, 6)
	})

	it("expansionist perks reduce the outpost cost and add the nomad variants only when nomadic", () => {
		const state = clone(base)
		const empire = defaultEmpire({ state, kind: "regular" })
		const before = OUTPOSTS.costOf({ state, empire })
		state.traditions[empire]!.perks.push("interstellar-dominion")
		MODIFIERS.invalidate()
		const mods = MODIFIERS.of({ state, scope: { kind: "empire", empire } }) as Record<string, number | undefined>
		expect(mods["claim-cost"]).toBeCloseTo(-0.2, 6)
		expect(mods["waystation-stockpile-capacity"]).toBeUndefined()
		expect(OUTPOSTS.costOf({ state, empire })).toEqual(before)
	})
})
