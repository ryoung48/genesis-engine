import { beforeAll, describe, expect, it } from "vitest"
import { DEVASTATION } from "@/model/starreach/armies/devastation"
import { OPINION } from "@/model/starreach/diplomacy/relations/opinion"
import { STARREACH_GENERATION } from "@/model/starreach/generation"
import { MODIFIERS } from "@/model/starreach/modifiers"
import { NOMAD_ACTIONS } from "@/model/starreach/nomads/actions"
import type { Arkship } from "@/model/starreach/nomads/types"
import type { GameState } from "@/model/starreach/state/types"
import { REGISTRY } from "@/model/starreach/tick/registry"

let base: GameState

function fresh(): GameState {
	return structuredClone(base)
}

function near({ state, arkship }: { state: GameState; arkship: Arkship }): number {
	const { positions, systemCount } = state.galaxy
	const range = NOMAD_ACTIONS.rangeOf({ state })
	for (let system = 0; system < systemCount; system++) {
		if (system === arkship.system || state.galaxy.systemOwner[system] !== -1) continue
		if (Math.hypot(positions[system * 2]! - positions[arkship.system * 2]!, positions[system * 2 + 1]! - positions[arkship.system * 2 + 1]!) <= range) return system
	}
	throw new Error("no system in range")
}

beforeAll(() => {
	REGISTRY.installAll()
	base = STARREACH_GENERATION.create({ seed: "nomads-a", shape: "spiral_2", eras: { midGameStart: 30, endGameStart: 60 } })
}, 120_000)

describe("exodus jump", () => {
	it("needs the spinal module, 10000 energy and range, then jumps after the progress and rests for 1800 days", () => {
		const state = fresh()
		const arkship = state.actors.nomads.arkships[0]!
		const target = near({ state, arkship })
		expect(NOMAD_ACTIONS.exodus({ state, arkship, system: target })).toEqual({ accepted: false, reason: "not-available" })
		arkship.spinal = "arkship-exodus-jump"
		const stock = state.stockpiles[arkship.empire]!.resources
		stock.energy = 9000
		expect(NOMAD_ACTIONS.exodus({ state, arkship, system: target })).toEqual({ accepted: false, reason: "unaffordable" })
		stock.energy = 25000
		expect(NOMAD_ACTIONS.exodus({ state, arkship, system: target })).toEqual({ accepted: true })
		expect(stock.energy).toBe(15000)
		expect(arkship.action).toMatchObject({ kind: "exodus-jump", target })
		expect(NOMAD_ACTIONS.exodus({ state, arkship, system: target })).toEqual({ accepted: false, reason: "busy" })
		const origin = arkship.system
		NOMAD_ACTIONS.month({ state })
		expect(arkship.system).toBe(origin)
		for (let month = 0; month < 2; month++) NOMAD_ACTIONS.month({ state })
		expect(arkship.system).toBe(target)
		expect(arkship.action).toBeNull()
		expect(state.colonies.find((colony) => colony.body === arkship.body)!.system).toBe(target)
		expect(arkship.cooldowns["exodus-jump"]).toBe(state.day + 1800)
		stock.energy = 25000
		expect(NOMAD_ACTIONS.exodus({ state, arkship, system: origin })).toEqual({ accepted: false, reason: "cooldown" })
	})

	it("rejects a target beyond the catapult range for the galaxy radius", () => {
		const state = fresh()
		const arkship = state.actors.nomads.arkships[0]!
		arkship.spinal = "arkship-exodus-jump"
		state.stockpiles[arkship.empire]!.resources.energy = 25000
		const { positions, systemCount } = state.galaxy
		let far = 0
		let best = 0
		for (let system = 0; system < systemCount; system++) {
			const reach = Math.hypot(positions[system * 2]! - positions[arkship.system * 2]!, positions[system * 2 + 1]! - positions[arkship.system * 2 + 1]!)
			if (reach > best) {
				best = reach
				far = system
			}
		}
		expect(best).toBeGreaterThan(NOMAD_ACTIONS.rangeOf({ state }))
		expect(NOMAD_ACTIONS.exodus({ state, arkship, system: far })).toEqual({ accepted: false, reason: "out-of-range" })
	})

	it("damages foreign arkships and colonies in the system it arrives in and sours their opinion", () => {
		const state = fresh()
		const arkship = state.actors.nomads.arkships[0]!
		const victim = state.actors.nomads.arkships.find((entry) => entry.empire !== arkship.empire)!
		const target = near({ state, arkship })
		victim.system = target
		const hull = victim.layers.hull
		arkship.spinal = "arkship-exodus-jump"
		state.stockpiles[arkship.empire]!.resources.energy = 25000
		NOMAD_ACTIONS.exodus({ state, arkship, system: target })
		for (let month = 0; month < 3; month++) NOMAD_ACTIONS.month({ state })
		expect(arkship.system).toBe(target)
		expect(victim.layers.hull).toBeLessThan(hull)
		expect(OPINION.of({ state, holder: victim.empire, target: arkship.empire })).toBeLessThan(0)
		const colony = state.colonies.find((entry) => entry.body === arkship.body)!
		expect(DEVASTATION.of({ state, colony: colony.id })).toBe(66)
	})
})

describe("capital shipyard spinal module", () => {
	it("speeds ship building of the empire and building construction on the arkship colony by half", () => {
		const state = fresh()
		const arkship = state.actors.nomads.arkships[0]!
		const colony = state.colonies.find((entry) => entry.body === arkship.body)!
		const before = MODIFIERS.of({ state, scope: { kind: "empire", empire: arkship.empire } })["ship-build-speed"] ?? 0
		const beforeColony = MODIFIERS.of({ state, scope: { kind: "colony", colony: colony.id } })["building-speed"] ?? 0
		arkship.spinal = "arkship-capital-shipyard"
		expect(MODIFIERS.of({ state, scope: { kind: "empire", empire: arkship.empire } })["ship-build-speed"]).toBeCloseTo(before + 0.5, 6)
		expect(MODIFIERS.of({ state, scope: { kind: "colony", colony: colony.id } })["building-speed"]).toBeCloseTo(beforeColony + 0.5, 6)
	})
})
