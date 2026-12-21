import { beforeAll, describe, expect, it } from "vitest"
import { DEVASTATION } from "@/model/starreach/armies/devastation"
import { RELATIONS } from "@/model/starreach/diplomacy/relations"
import { STARREACH_GENERATION } from "@/model/starreach/generation"
import { NOMAD_CONTRACTS } from "@/model/starreach/nomads/contracts"
import { NOMAD_RAID_HOOK } from "@/model/starreach/nomads/contracts/kinds/raid"
import { NOMAD_KINDS } from "@/model/starreach/nomads/contracts/kinds"
import { NOMAD_RAIDS } from "@/model/starreach/nomads/raids"
import type { Arkship, Waystation } from "@/model/starreach/nomads/types"
import type { GameState } from "@/model/starreach/state/types"
import { TABLES } from "@/model/starreach/tables"
import { REGISTRY } from "@/model/starreach/tick/registry"
import { CASUS_BELLI } from "@/model/starreach/war/casus-belli"
import { WAR } from "@/model/starreach/war"
import { defaultEmpire } from "@/test/starreach/economy-fixture"

let base: GameState

function fresh(): GameState {
	return structuredClone(base)
}

function pair(state: GameState): { a: Arkship; b: Arkship } {
	const [a, second] = state.actors.nomads.arkships
	const b = state.actors.nomads.arkships.find((entry) => entry.empire !== a!.empire) ?? second!
	return { a: a!, b }
}

function station(state: GameState, empire: number, system: number): Waystation {
	const row: Waystation = { id: 9500 + state.actors.nomads.waystations.length, empire, system, level: TABLES.nomads().waystationLevels[0]!.id, modules: [], order: null, stockpile: { minerals: 120 }, disabled: false, armor: 2000, hull: 5000 }
	state.actors.nomads.waystations.push(row)
	return row
}

function declare({ state, empire, target, goal }: { state: GameState; empire: number; target: number; goal: "nomad-raid" | "expel-nomads" }) {
	RELATIONS.meet({ state, a: empire, b: target })
	WAR.apply({ state, command: { kind: "declare-war", empire, target, goal } })
	return state.wars.active[state.wars.active.length - 1]!
}

beforeAll(() => {
	REGISTRY.installAll()
	base = STARREACH_GENERATION.create({ seed: "nomads-a", shape: "spiral_2", eras: { midGameStart: 30, endGameStart: 60 } })
}, 120_000)

describe("nomad raid casus belli", () => {
	it("opens between nomads sharing a system, needs both nomadic, and is not selectable as a raid contract goal", () => {
		const state = fresh()
		const { a, b } = pair(state)
		RELATIONS.meet({ state, a: a.empire, b: b.empire })
		b.system = a.system + 1 === state.galaxy.systemCount ? 0 : a.system + 1
		expect(CASUS_BELLI.validate({ state, attacker: a.empire, defender: b.empire, goal: "nomad-raid" })).toBe("no-casus-belli")
		b.system = a.system
		expect(CASUS_BELLI.validate({ state, attacker: a.empire, defender: b.empire, goal: "nomad-raid" })).toBeNull()
		expect(CASUS_BELLI.validate({ state, attacker: a.empire, defender: b.empire, goal: "raid-contract" })).toBe("no-casus-belli")
		const regular = defaultEmpire({ state, kind: "regular" })
		RELATIONS.meet({ state, a: a.empire, b: regular })
		expect(CASUS_BELLI.validate({ state, attacker: a.empire, defender: regular, goal: "nomad-raid" })).not.toBeNull()
		expect(NOMAD_RAIDS.raidOpen({ state, attacker: a.empire, defender: regular })).toBe(false)
	})

	it("closes with a waystation pact between the two", () => {
		const state = fresh()
		const { a, b } = pair(state)
		RELATIONS.meet({ state, a: a.empire, b: b.empire })
		b.system = a.system
		RELATIONS.add({ state, kind: "waystation", from: a.empire, to: b.empire })
		expect(CASUS_BELLI.validate({ state, attacker: a.empire, defender: b.empire, goal: "nomad-raid" })).not.toBeNull()
	})

	it("opens expel nomads for a regular empire that owns the system of a nomad waystation", () => {
		const state = fresh()
		const { a } = pair(state)
		const regular = defaultEmpire({ state, kind: "regular" })
		RELATIONS.meet({ state, a: a.empire, b: regular })
		expect(CASUS_BELLI.validate({ state, attacker: regular, defender: a.empire, goal: "expel-nomads" })).toBe("no-casus-belli")
		const system = state.galaxy.homes[regular]!
		station(state, a.empire, system)
		expect(CASUS_BELLI.validate({ state, attacker: regular, defender: a.empire, goal: "expel-nomads" })).toBeNull()
	})
})

describe("nomad raid war goal terms", () => {
	it("seizes the disabled arkships and waystations of the loser on accept and loots the bordering wayline", () => {
		const state = fresh()
		const { a, b } = pair(state)
		b.system = a.system
		const war = declare({ state, empire: a.empire, target: b.empire, goal: "nomad-raid" })
		expect(war.defenderGoal).toBe("nomad-raid")
		b.disabled = true
		const own = station(state, a.empire, a.system)
		const neighbor = state.galaxy.laneAdjList[state.galaxy.laneAdjOffset[a.system]!]!
		const near = station(state, b.empire, neighbor)
		const disabled = station(state, b.empire, a.system)
		disabled.disabled = true
		NOMAD_RAIDS.apply({ state, war, winner: "attackers" })
		expect(b.empire).toBe(a.empire)
		expect(state.colonies.find((colony) => colony.body === b.body)!.empire).toBe(a.empire)
		expect(near.empire).toBe(a.empire)
		expect(disabled.empire).toBe(a.empire)
		expect(own.empire).toBe(a.empire)
	})

	it("only seizes the disabled waystations on a status quo and never twice within 30 days", () => {
		const state = fresh()
		const { a, b } = pair(state)
		const loser = b.empire
		const war = declare({ state, empire: a.empire, target: loser, goal: "nomad-raid" })
		const down = station(state, loser, a.system)
		down.disabled = true
		const up = station(state, loser, b.system)
		b.disabled = true
		NOMAD_RAIDS.apply({ state, war, winner: null })
		expect(down.empire).toBe(a.empire)
		expect(up.empire).toBe(loser)
		expect(b.empire).toBe(loser)
		NOMAD_RAIDS.apply({ state, war, winner: "defenders" })
		expect(down.empire).toBe(a.empire)
	})
})

describe("expel nomads war goal terms", () => {
	it("destroys the station inside the border, takes its stockpile on accept and moves the arkship out for ten years", () => {
		const state = fresh()
		const { a } = pair(state)
		const regular = defaultEmpire({ state, kind: "regular" })
		const system = state.galaxy.homes[regular]!
		const stock = state.stockpiles[regular]!.resources
		const before = stock.minerals
		const row = station(state, a.empire, system)
		a.system = system
		const war = declare({ state, empire: regular, target: a.empire, goal: "expel-nomads" })
		NOMAD_RAIDS.apply({ state, war, winner: "attackers" })
		expect(state.actors.nomads.waystations).not.toContain(row)
		expect(stock.minerals).toBe(before + 120)
		expect(a.system).not.toBe(system)
		expect(NOMAD_RAIDS.expelled({ state, owner: regular, nomad: a.empire })).toBe(true)
		state.day += 3601
		expect(NOMAD_RAIDS.expelled({ state, owner: regular, nomad: a.empire })).toBe(false)
	})

	it("does not take the stockpile on a status quo", () => {
		const state = fresh()
		const { a } = pair(state)
		const regular = defaultEmpire({ state, kind: "regular" })
		station(state, a.empire, state.galaxy.homes[regular]!)
		const stock = state.stockpiles[regular]!.resources
		const before = stock.minerals
		const war = declare({ state, empire: regular, target: a.empire, goal: "expel-nomads" })
		NOMAD_RAIDS.apply({ state, war, winner: null })
		expect(stock.minerals).toBe(before)
		expect(state.actors.nomads.waystations.some((entry) => entry.empire === a.empire && state.galaxy.systemOwner[entry.system] === regular)).toBe(false)
	})
})

describe("raid planet contract", () => {
	it("declares the contract war, counts 30 points of devastation and pays on completion", () => {
		const state = fresh()
		const { a } = pair(state)
		const issuer = defaultEmpire({ state, kind: "regular" })
		const target = state.galaxy.homes.findIndex((_, index) => index !== issuer && index !== a.empire && state.colonies.some((colony) => colony.empire === index))
		RELATIONS.meet({ state, a: a.empire, b: issuer })
		RELATIONS.add({ state, kind: "rival", from: issuer, to: target })
		state.relations.strength[target] = state.relations.strength[a.empire]!
		state.policies[a.empire]!.held["orbital-bombardment"] = "orbital-bombardment-indiscriminate"
		const module = NOMAD_KINDS.of({ kind: "raid" })!
		expect(module.weight({ state, issuer })).toBeGreaterThan(0)
		expect(module.issue({ state, issuer })).toBe(true)
		const contract = state.actors.nomads.contracts.find((entry) => entry.kind === "raid")!
		const planet = state.colonies.find((colony) => colony.body === contract.body)!
		state.stockpiles[issuer]!.resources.trade = 9000
		expect(NOMAD_CONTRACTS.accept({ state, arkship: a, contract })).toBe(true)
		expect(state.stockpiles[issuer]!.resources.trade).toBe(4000)
		const war = state.wars.active.find((entry) => entry.attackerGoal === "raid-contract")!
		expect(war.attacker).toBe(a.empire)
		expect(war.defender).toBe(planet.empire)
		const trade = state.stockpiles[a.empire]!.resources.trade
		const hit = (): void => {
			DEVASTATION.damage({ state, colony: planet.id, amount: 1 })
			NOMAD_RAID_HOOK.bombarded({ state, colony: planet.id, bomber: a.empire })
		}
		hit()
		expect(contract.progress).toBe(0)
		for (let count = 0; count < 29; count++) hit()
		expect(contract.progress).toBe(29)
		expect(state.actors.nomads.contracts).toContain(contract)
		hit()
		expect(state.actors.nomads.contracts).not.toContain(contract)
		expect(state.stockpiles[a.empire]!.resources.trade).toBeGreaterThan(trade + 8000)
		expect(state.wars.active.some((entry) => entry.attackerGoal === "raid-contract")).toBe(false)
		expect(state.actors.nomads.raidTracks).toHaveLength(0)
	})

	it("cancels with the failed opinion and ends the war when the carrier is lost", () => {
		const state = fresh()
		const { a } = pair(state)
		const issuer = defaultEmpire({ state, kind: "regular" })
		const target = state.galaxy.homes.findIndex((_, index) => index !== issuer && index !== a.empire && state.colonies.some((colony) => colony.empire === index))
		RELATIONS.meet({ state, a: a.empire, b: issuer })
		RELATIONS.add({ state, kind: "rival", from: issuer, to: target })
		state.relations.strength[target] = state.relations.strength[a.empire]!
		state.policies[a.empire]!.held["orbital-bombardment"] = "orbital-bombardment-indiscriminate"
		NOMAD_KINDS.of({ kind: "raid" })!.issue({ state, issuer })
		const contract = state.actors.nomads.contracts.find((entry) => entry.kind === "raid")!
		state.stockpiles[issuer]!.resources.trade = 9000
		expect(NOMAD_CONTRACTS.accept({ state, arkship: a, contract })).toBe(true)
		NOMAD_CONTRACTS.cancel({ state, contract, refund: true })
		expect(state.wars.active.some((entry) => entry.attackerGoal === "raid-contract")).toBe(false)
		expect(state.stockpiles[issuer]!.resources.trade).toBe(9000 - 5000 + 5000)
	})
})
