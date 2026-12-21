import { beforeAll, describe, expect, it } from "vitest"
import { OPINION } from "@/model/starreach/diplomacy/relations/opinion"
import { RELATIONS } from "@/model/starreach/diplomacy/relations"
import { STARREACH_GENERATION } from "@/model/starreach/generation"
import { NOMAD_CONTRACTS } from "@/model/starreach/nomads/contracts"
import { NOMAD_CARGO_EVENTS } from "@/model/starreach/nomads/contracts/events/cargo"
import { NOMAD_RARE_EVENTS } from "@/model/starreach/nomads/contracts/events/rare"
import { NOMAD_CONTRACT_EVENTS } from "@/model/starreach/nomads/contracts/events"
import type { Contract } from "@/model/starreach/nomads/types"
import type { GameState } from "@/model/starreach/state/types"
import { REGISTRY } from "@/model/starreach/tick/registry"
import { defaultEmpire } from "@/test/starreach/economy-fixture"

let base: GameState

function fresh(): GameState {
	return structuredClone(base)
}

beforeAll(() => {
	REGISTRY.installAll()
	base = STARREACH_GENERATION.create({ seed: "nomads-a", shape: "spiral_2", eras: { midGameStart: 30, endGameStart: 60 } })
}, 120_000)

function running(kind: Contract["kind"] = "harvest") {
	const state = fresh()
	const issuer = defaultEmpire({ state, kind: "regular" })
	const arkship = state.actors.nomads.arkships[0]!
	const contract: Contract = { id: 9400, kind, progress: 0, issuer, carrier: arkship.id, resource: "minerals", system: arkship.system, expires: state.day + 360, started: state.day, targets: [], stage: 0, body: -1, sites: [] }
	state.actors.nomads.contracts.push(contract)
	RELATIONS.meet({ state, a: issuer, b: arkship.empire })
	return { state, issuer, arkship, contract }
}

describe("cancel_contract refund", () => {
	it("returns the contract cost to the issuer with refund yes and nothing with refund no", () => {
		const yes = running()
		const before = yes.state.stockpiles[yes.issuer]!.resources.trade
		NOMAD_CONTRACTS.cancel({ state: yes.state, contract: yes.contract, refund: true })
		expect(yes.state.stockpiles[yes.issuer]!.resources.trade - before).toBe(1000)
		expect(yes.state.actors.nomads.contracts).not.toContain(yes.contract)
		const no = running()
		const stock = no.state.stockpiles[no.issuer]!.resources.trade
		NOMAD_CONTRACTS.cancel({ state: no.state, contract: no.contract, refund: false })
		expect(no.state.stockpiles[no.issuer]!.resources.trade).toBe(stock)
	})
})

describe("nomads.6015 module failure", () => {
	it("is eligible only with an arkship holding three modules, and the break option clears them and adds module recycling", () => {
		const { state, arkship, contract } = running()
		const empire = arkship.empire
		arkship.modules = ["a"]
		expect(NOMAD_RARE_EVENTS.eligible({ state, empire })).toBe(false)
		arkship.modules = ["a", "b", "c"]
		expect(NOMAD_RARE_EVENTS.eligible({ state, empire })).toBe(true)
		state.stockpiles[empire]!.resources.alloys = 0
		const issuerOpinion = OPINION.of({ state, holder: contract.issuer, target: empire })
		let broke = false
		let abused = false
		for (let run = 0; run < 60 && !(broke && abused); run++) {
			arkship.modules = ["a", "b", "c"]
			state.events.modifiers = []
			NOMAD_RARE_EVENTS.run({ state, contract, arkship })
			if (arkship.modules.length === 0) {
				broke = true
				expect(state.events.modifiers.map((entry) => entry.key).sort()).toEqual(["starbase-module-cost", "starbase-module-speed"])
			} else if (OPINION.of({ state, holder: contract.issuer, target: empire }) < issuerOpinion) abused = true
		}
		expect(broke).toBe(true)
		expect(abused).toBe(true)
	})

	it("adds an arkship district with the 500-alloy upgrade", () => {
		const { state, arkship, contract } = running()
		state.stockpiles[arkship.empire]!.resources.alloys = 500
		let upgraded = false
		for (let run = 0; run < 80 && !upgraded; run++) {
			state.stockpiles[arkship.empire]!.resources.alloys = 500
			arkship.modules = ["a", "b", "c"]
			NOMAD_RARE_EVENTS.run({ state, contract, arkship })
			upgraded = arkship.compact > 0
		}
		expect(upgraded).toBe(true)
	})
})

describe("nomads.6020 unexpected cargo", () => {
	it("needs a resource contract, and its discard option cancels the contract without refund", () => {
		const { state, arkship, contract } = running()
		expect(NOMAD_CARGO_EVENTS.eligible({ state, arkship })).toBe(true)
		const science = running("deep-scan")
		expect(NOMAD_CARGO_EVENTS.eligible({ state: science.state, arkship: science.arkship })).toBe(false)
		const trade = state.stockpiles[contract.issuer]!.resources.trade
		let cancelled = false
		let scheduled = false
		for (let run = 0; run < 40 && !(cancelled && scheduled); run++) {
			if (!state.actors.nomads.contracts.includes(contract)) state.actors.nomads.contracts.push(contract)
			NOMAD_CARGO_EVENTS.run({ state, contract, arkship, cancel: NOMAD_CONTRACTS.cancel })
			if (!state.actors.nomads.contracts.includes(contract)) cancelled = true
			if (state.actors.nomads.events.cargo.length > 0) scheduled = true
		}
		expect(cancelled).toBe(true)
		expect(scheduled).toBe(true)
		expect(state.stockpiles[contract.issuer]!.resources.trade).toBe(trade)
	})

	it("fires each follow-up event once it is due, between 10 and 30 days after the choice", () => {
		const { state, arkship, contract } = running()
		const empire = arkship.empire
		const { events } = state.actors.nomads
		for (const id of ["nomads.6025", "nomads.6030", "nomads.6035", "nomads.6040", "nomads.6045", "nomads.6050"] as const) {
			state.stockpiles[empire]!.resources.alloys = 5000
			state.stockpiles[empire]!.resources.trade = 5000
			state.stockpiles[empire]!.resources["consumer-goods"] = 5000
			events.cargo.push({ empire, id, day: state.day + 5, issuer: contract.issuer })
			NOMAD_CONTRACT_EVENTS.due({ state })
			expect(events.cargo.length).toBe(1)
			state.day += 6
			NOMAD_CONTRACT_EVENTS.due({ state })
			expect(events.cargo.length).toBe(0)
		}
		NOMAD_CARGO_EVENTS.run({ state, contract, arkship, cancel: NOMAD_CONTRACTS.cancel })
		for (const entry of events.cargo) {
			expect(entry.day - state.day).toBeGreaterThanOrEqual(10)
			expect(entry.day - state.day).toBeLessThanOrEqual(30)
		}
	})
})
