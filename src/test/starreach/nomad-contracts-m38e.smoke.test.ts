import { beforeAll, describe, expect, it } from "vitest"
import { RELATIONS } from "@/model/starreach/diplomacy/relations"
import { STARREACH_GENERATION } from "@/model/starreach/generation"
import { MODIFIERS } from "@/model/starreach/modifiers"
import { NOMAD_CONTRACTS } from "@/model/starreach/nomads/contracts"
import { NOMAD_KINDS } from "@/model/starreach/nomads/contracts/kinds"
import { NOMAD_CONTRACT_SHARED } from "@/model/starreach/nomads/contracts/shared"
import type { GameState } from "@/model/starreach/state/types"
import { REGISTRY } from "@/model/starreach/tick/registry"
import { defaultEmpire } from "@/test/starreach/economy-fixture"

let base: GameState

beforeAll(() => {
	REGISTRY.installAll()
	base = STARREACH_GENERATION.create({ seed: "nomads-a", shape: "spiral_2", eras: { midGameStart: 30, endGameStart: 60 } })
}, 120_000)

describe("colony startup contract", () => {
	it("is weighted 50 with a young colony, 0 without, runs 180 days in the system and then supports the colony for 3600 days", () => {
		const state = structuredClone(base)
		const issuer = defaultEmpire({ state, kind: "regular" })
		const arkship = state.actors.nomads.arkships[0]!
		RELATIONS.meet({ state, a: issuer, b: arkship.empire })
		const module = NOMAD_KINDS.of({ kind: "colony-startup" })!
		expect(module.weight({ state, issuer })).toBe(0)
		const home = state.colonies.find((colony) => colony.empire === issuer)!
		const young = { ...structuredClone(home), id: state.colonies.length }
		state.colonies.push(young)
		expect(module.weight({ state, issuer })).toBe(50)
		expect(module.issue({ state, issuer })).toBe(true)
		const contract = state.actors.nomads.contracts.find((entry) => entry.kind === "colony-startup")!
		expect(contract.system).toBe(state.worlds.bodies.system[young.body])
		state.stockpiles[issuer]!.resources.trade = 5000
		arkship.system = contract.system
		arkship.destination = -1
		expect(NOMAD_CONTRACTS.accept({ state, arkship, contract })).toBe(true)
		expect(contract.body).toBe(young.id)
		expect(state.stockpiles[issuer]!.resources.trade).toBe(4500)
		const before = state.stockpiles[arkship.empire]!.resources.trade
		for (let month = 0; month < 6; month++) NOMAD_CONTRACTS.month({ state })
		expect(state.actors.nomads.contracts).not.toContain(contract)
		expect(state.stockpiles[arkship.empire]!.resources.trade).toBeGreaterThan(before)
		expect(state.actors.nomads.colonySupports.some((entry) => entry.colony === young.id && entry.until - state.day > 3400)).toBe(true)
		MODIFIERS.invalidate()
		expect(MODIFIERS.of({ state, scope: { kind: "colony", colony: young.id } })["building-speed"]).toBeCloseTo(0.5, 5)
		expect(module.weight({ state, issuer })).toBe(0)
		expect(NOMAD_CONTRACT_SHARED.bonus({ state, empire: arkship.empire })).toBeGreaterThan(1)
	})
})

describe("sightseeing tour contract", () => {
	it("picks up at the colony, visits a system 3-5 jumps away, returns and pays 1750 trade with a 720-day colony modifier", () => {
		const state = structuredClone(base)
		const issuer = defaultEmpire({ state, kind: "regular" })
		const arkship = state.actors.nomads.arkships[0]!
		RELATIONS.meet({ state, a: issuer, b: arkship.empire })
		const module = NOMAD_KINDS.of({ kind: "sightseeing" })!
		expect(module.weight({ state, issuer })).toBeGreaterThanOrEqual(5)
		expect(module.issue({ state, issuer })).toBe(true)
		const contract = state.actors.nomads.contracts.find((entry) => entry.kind === "sightseeing")!
		const start = contract.system
		expect(module.weight({ state, issuer })).toBe(0)
		state.stockpiles[issuer]!.resources.trade = 5000
		arkship.system = start
		arkship.destination = -1
		expect(NOMAD_CONTRACTS.accept({ state, arkship, contract })).toBe(true)
		expect(state.stockpiles[issuer]!.resources.trade).toBe(4000)
		NOMAD_CONTRACTS.month({ state })
		expect(contract.stage).toBe(1)
		expect(contract.system).not.toBe(start)
		arkship.system = contract.system
		NOMAD_CONTRACTS.month({ state })
		expect(contract.stage).toBe(2)
		expect(contract.system).toBe(start)
		arkship.system = start
		const before = state.stockpiles[arkship.empire]!.resources.trade
		NOMAD_CONTRACTS.month({ state })
		expect(state.actors.nomads.contracts).not.toContain(contract)
		expect(state.stockpiles[arkship.empire]!.resources.trade - before).toBeGreaterThanOrEqual(1750 * 0.75)
		expect(state.actors.nomads.colonySupports.some((entry) => entry.kind === "sightseeing" && entry.until - state.day > 700)).toBe(true)
	})
})
