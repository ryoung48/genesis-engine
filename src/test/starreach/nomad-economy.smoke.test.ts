import { beforeAll, describe, expect, it } from "vitest"
import { MODIFIERS } from "@/model/starreach/modifiers"
import { STARREACH_GENERATION } from "@/model/starreach/generation"
import { NOMAD_ECONOMY } from "@/model/starreach/nomads/economy"
import { NOMAD_RESERVES } from "@/model/starreach/nomads/reserves"
import { SITUATION } from "@/model/starreach/situations"
import type { GameState } from "@/model/starreach/state/types"
import { REGISTRY } from "@/model/starreach/tick/registry"

let base: GameState

beforeAll(() => {
	REGISTRY.installAll()
	base = STARREACH_GENERATION.create({ seed: "nomads-a", shape: "spiral_2", eras: { midGameStart: 30, endGameStart: 60 } })
}, 120_000)

function setReserves({ state, empire, share }: { state: GameState; empire: number; share: number }): void {
	state.actors.nomads.reserves.find((entry) => entry.empire === empire)!.level = NOMAD_RESERVES.capacity({ state, empire }) * share
}

describe("situation_nomad_economy", () => {
	it("starts for a nomad, maps the reserve share to the four section-weight stages and applies their modifiers", () => {
		const state = structuredClone(base)
		const empire = state.actors.nomads.arkships[0]!.empire
		const expected: [number, string][] = [[0.02, "situation_nomad_economy_stage_critical"], [0.15, "situation_nomad_economy_stage_1_struggle"], [0.5, "situation_nomad_economy_stage_2_stable"], [0.9, "situation_nomad_economy_stage_3_thriving"]]
		const stability: number[] = []
		for (const [share, stage] of expected) {
			setReserves({ state, empire, share })
			NOMAD_ECONOMY.month({ state })
			const situation = NOMAD_ECONOMY.situationOf({ state, empire })!
			expect(SITUATION.stageName({ row: SITUATION.row({ type: situation.type }), progress: situation.progress })).toBe(stage)
			MODIFIERS.invalidate()
			stability.push(MODIFIERS.of({ state, scope: { kind: "empire", empire } }).stability ?? 0)
		}
		expect(stability[3]! - stability[0]!).toBeGreaterThan(10)
		expect(stability[1]!).toBeLessThan(stability[2]!)
	})

	it("picks stringent budget in a crisis and full spending from 90 percent for AI nomads", () => {
		const state = structuredClone(base)
		const empire = state.actors.nomads.arkships[0]!.empire
		setReserves({ state, empire, share: 0.1 })
		NOMAD_ECONOMY.month({ state })
		expect(NOMAD_ECONOMY.situationOf({ state, empire })!.approach).toBe("situation-nomad-economy-stringent-budget")
		setReserves({ state, empire, share: 0.95 })
		NOMAD_ECONOMY.month({ state })
		expect(NOMAD_ECONOMY.situationOf({ state, empire })!.approach).toBe("situation-nomad-economy-full-spending")
		setReserves({ state, empire, share: 0.5 })
		NOMAD_ECONOMY.month({ state })
		expect(NOMAD_ECONOMY.situationOf({ state, empire })!.approach).toBe("situation-nomad-economy-smooth-spending")
	})
})
