import { beforeAll, describe, expect, it } from "vitest"
import { AI_POLICIES } from "@/model/starreach/ai/policies"
import { AI_WAR } from "@/model/starreach/ai/war"
import { AI_WAR_TARGETS } from "@/model/starreach/ai/war/targets"
import { COMBAT } from "@/model/starreach/combat"
import { RELATIONS } from "@/model/starreach/diplomacy/relations"
import { PERSONALITY } from "@/model/starreach/diplomacy/relations/personality"
import { STARREACH_GENERATION } from "@/model/starreach/generation"
import { NOMAD_RAIDS } from "@/model/starreach/nomads/raids"
import { NOMAD_STATIONS } from "@/model/starreach/nomads/stations"
import type { Arkship, Waystation } from "@/model/starreach/nomads/types"
import type { GameState } from "@/model/starreach/state/types"
import { REGISTRY } from "@/model/starreach/tick/registry"
import { WAR } from "@/model/starreach/war"
import { defaultEmpire } from "@/test/starreach/economy-fixture"
import { spawnShips } from "@/test/starreach/fleets-fixture"

let base: GameState

function fresh(): GameState {
	return structuredClone(base)
}

function pair(state: GameState): { a: Arkship; b: Arkship } {
	const [a] = state.actors.nomads.arkships
	const b = state.actors.nomads.arkships.find((entry) => entry.empire !== a!.empire)!
	return { a: a!, b }
}

function station(state: GameState, empire: number, system: number): Waystation {
	const row = NOMAD_STATIONS.create({ state, empire, system, modules: [] })
	state.actors.nomads.waystations.push(row)
	return row
}

function declare({ state, empire, target, goal }: { state: GameState; empire: number; target: number; goal: "nomad-raid" | "expel-nomads" }) {
	RELATIONS.meet({ state, a: empire, b: target })
	WAR.apply({ state, command: { kind: "declare-war", empire, target, goal } })
	return state.wars.active[state.wars.active.length - 1]!
}

function fight({ state, days }: { state: GameState; days: number }): void {
	for (let day = 0; day < days; day++) {
		state.day += 1
		COMBAT.day({ state })
	}
}

beforeAll(() => {
	REGISTRY.installAll()
	base = STARREACH_GENERATION.create({ seed: "nomads-a", shape: "spiral_2", eras: { midGameStart: 30, endGameStart: 60 } })
}, 120_000)

describe("expulsion system", () => {
	it("is drawn from the state rng among the owner's border neighbours", () => {
		const state = fresh()
		const { a } = pair(state)
		const regular = defaultEmpire({ state, kind: "regular" })
		a.system = state.galaxy.homes[regular]!
		const war = declare({ state, empire: regular, target: a.empire, goal: "expel-nomads" })
		const seed = state.rng[0]
		NOMAD_RAIDS.apply({ state, war, winner: "attackers" })
		expect(state.rng[0]).not.toBe(seed)
		expect(state.galaxy.systemOwner[a.system]).not.toBe(regular)
	})
})

describe("war AI for nomad goals", () => {
	it("a nomad with a fleet declares a raid on a nomad that shares its system", () => {
		const state = fresh()
		const { a, b } = pair(state)
		b.system = a.system
		RELATIONS.meet({ state, a: a.empire, b: b.empire })
		PERSONALITY.assign({ state, empire: a.empire, id: "honorbound-warriors" })
		spawnShips({ state, empire: a.empire, system: a.system, kind: "corvette", count: 3 })
		AI_WAR.step({ state })
		const war = state.wars.active.find((entry) => entry.attacker === a.empire && entry.defender === b.empire)
		expect(war?.attackerGoal).toBe("nomad-raid")
		expect(AI_WAR_TARGETS.objective({ state, empire: a.empire, war: war! })).toBe(a.system)
	})

	it("a regular empire declares expel nomads on a nomad whose waystation stands in its border", () => {
		const state = fresh()
		const { a } = pair(state)
		const regular = defaultEmpire({ state, kind: "regular" })
		const home = state.galaxy.homes[regular]!
		station(state, a.empire, home)
		RELATIONS.meet({ state, a: a.empire, b: regular })
		PERSONALITY.assign({ state, empire: regular, id: "honorbound-warriors" })
		spawnShips({ state, empire: regular, system: home, kind: "corvette", count: 3 })
		AI_WAR.step({ state })
		const war = state.wars.active.find((entry) => entry.attacker === regular && entry.defender === a.empire)
		expect(war?.attackerGoal).toBe("expel-nomads")
		expect([home, a.system]).toContain(AI_WAR_TARGETS.objective({ state, empire: regular, war: war! }))
	})

	it("a non-pacifist AI leaves the selective bombardment stance", () => {
		const state = fresh()
		const { a } = pair(state)
		AI_POLICIES.step({ state })
		expect(state.policies[a.empire]!.held["orbital-bombardment"]).not.toBe("orbital-bombardment-selective")
	})
})

describe("waystations in combat", () => {
	it("a raider disables a waystation at half its hull and the war end re-enables it", () => {
		const state = fresh()
		const { a, b } = pair(state)
		b.system = a.system
		const war = declare({ state, empire: a.empire, target: b.empire, goal: "nomad-raid" })
		const row = station(state, b.empire, a.system)
		spawnShips({ state, empire: a.empire, system: a.system, kind: "corvette", count: 60 })
		COMBAT.setHostile({ state, a: a.empire, b: b.empire, hostile: true })
		fight({ state, days: 300 })
		expect(war.attackerGoal).toBe("nomad-raid")
		expect(row.disabled).toBe(true)
		expect(row.hull).toBeGreaterThan(0)
		NOMAD_STATIONS.reenable({ station: row })
		expect(row.disabled).toBe(false)
	})

	it("destroys a waystation hit outside a raid war", () => {
		const state = fresh()
		const { a } = pair(state)
		const regular = defaultEmpire({ state, kind: "regular" })
		const home = state.galaxy.homes[regular]!
		const row = station(state, a.empire, home)
		declare({ state, empire: regular, target: a.empire, goal: "expel-nomads" })
		spawnShips({ state, empire: regular, system: home, kind: "corvette", count: 60 })
		COMBAT.setHostile({ state, a: regular, b: a.empire, hostile: true })
		fight({ state, days: 300 })
		expect(state.actors.nomads.waystations).not.toContain(row)
	})
})
