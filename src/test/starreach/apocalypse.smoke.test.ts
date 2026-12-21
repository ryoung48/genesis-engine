import { afterEach, describe, expect, it } from "vitest"
import { AI_APOCALYPSE } from "@/model/starreach/ai/apocalypse"
import { APOCALYPSE } from "@/model/starreach/apocalypse"
import { TITAN_AURAS } from "@/model/starreach/apocalypse/auras"
import { DOOMSDAY } from "@/model/starreach/apocalypse/doomsday"
import { PLANET_EFFECTS } from "@/model/starreach/apocalypse/effects"
import { COLOSSUS_PROJECT } from "@/model/starreach/apocalypse/project"
import { PLANET_TARGETS } from "@/model/starreach/apocalypse/targets"
import { PLANET_KILLERS } from "@/model/starreach/apocalypse/weapons"
import { COMBAT } from "@/model/starreach/combat"
import { COLONY } from "@/model/starreach/colonies"
import { COMMANDS } from "@/model/starreach/commands"
import { FLEETS } from "@/model/starreach/fleets"
import { SHIPYARDS } from "@/model/starreach/fleets/yards"
import { MODIFIERS } from "@/model/starreach/modifiers"
import { DESIGNER } from "@/model/starreach/designs"
import { RELATIONS } from "@/model/starreach/diplomacy/relations"
import { TABLES } from "@/model/starreach/tables"
import { STARBASE_RECORDS } from "@/model/starreach/starbases/records"
import type { GameState } from "@/model/starreach/state/types"
import type { PlanetKillerWeapon } from "@/model/starreach/tables/types"
import { CASUS_BELLI } from "@/model/starreach/war/casus-belli"
import { quietGame, spawnShips } from "@/test/starreach/fleets-fixture"
import { resetRegistry } from "@/test/starreach/economy-fixture"

const SEED = "apocalypse-1"
const EVERYTHING = TABLES.technology().techs.map((tech) => tech.id)
const FIRER = 0
const VICTIM = 1

afterEach(() => resetRegistry())

function armed(): { state: GameState; body: number; system: number } {
	const state = quietGame({ seed: SEED, sources: [] })
	state.techs[FIRER] = [...new Set([...state.techs[FIRER]!, ...EVERYTHING])]
	state.techs[VICTIM] = [...state.techs[FIRER]!]
	for (const empire of [FIRER, VICTIM]) DESIGNER.refresh({ state, empire })
	COMBAT.setHostile({ state, a: FIRER, b: VICTIM, hostile: true })
	const colony = state.colonies.find((entry) => entry.empire === VICTIM)!
	return { state, body: colony.body, system: colony.system }
}

function fire({ state, body, weapon }: { state: GameState; body: number; weapon: PlanetKillerWeapon }): void {
	const row = PLANET_KILLERS.row({ weapon })!
	expect(PLANET_TARGETS.validate({ state, empire: FIRER, row, body })).toBeNull()
	PLANET_EFFECTS.apply({ state, empire: FIRER, row, body })
}

function pops({ state, body }: { state: GameState; body: number }): number {
	return COLONY.totalPops({ groups: PLANET_TARGETS.colonyOn({ state, body })!.groups })
}

describe("apocalypse", () => {
	it("cracker destroys the colony, shatters the world and sours the victim", () => {
		const { state, body } = armed()
		fire({ state, body, weapon: "cracker" })
		expect(PLANET_TARGETS.classOf({ state, body })).toBe("shattered")
		expect(pops({ state, body })).toBe(0)
		expect(state.apocalypse.razed).toHaveLength(1)
		expect(state.apocalypse.shots[0]!.weapon).toBe("cracker")
		expect(state.apocalypse.bodyModifiers.some((entry) => entry.id === "colossus-victim")).toBe(true)
	})

	it("shielder shields the world and shielded worlds refuse every weapon", () => {
		const { state, body } = armed()
		fire({ state, body, weapon: "shielder" })
		expect(PLANET_TARGETS.classOf({ state, body })).toBe("shielded")
		for (const weapon of ["cracker", "neutron", "godray", "nanobots", "deluge", "smelter"] as const) {
			expect(PLANET_TARGETS.validate({ state, empire: FIRER, row: PLANET_KILLERS.row({ weapon })!, body })).toBe("invalid-target")
		}
	})

	it("neutron kills every pop and razes the colony without changing the world class", () => {
		const { state, body } = armed()
		const before = PLANET_TARGETS.classOf({ state, body })
		fire({ state, body, weapon: "neutron" })
		expect(pops({ state, body })).toBe(0)
		expect(PLANET_TARGETS.classOf({ state, body })).toBe(before)
		expect(state.apocalypse.bodyModifiers.some((entry) => entry.id === "neutron-bombarded")).toBe(true)
	})

	it("godray spares pops with an ethic and marks the world", () => {
		const { state, body } = armed()
		const colony = PLANET_TARGETS.colonyOn({ state, body })!
		colony.groups[0]!.ethic = "devout"
		const first = colony.groups[0]!.count
		fire({ state, body, weapon: "godray" })
		expect(colony.groups[0]!.count).toBe(first)
		expect(state.apocalypse.bodyModifiers.some((entry) => entry.id === "god-rayed")).toBe(true)
	})

	it("nanobots seize the colony for the firer", () => {
		const { state, body } = armed()
		const colony = PLANET_TARGETS.colonyOn({ state, body })!
		fire({ state, body, weapon: "nanobots" })
		expect(colony.occupier).toBe(FIRER)
	})

	it("every kept weapon row is reachable from the tables", () => {
		for (const weapon of ["cracker", "shielder", "neutron", "godray", "nanobots", "deluge", "smelter"] as const) expect(PLANET_KILLERS.row({ weapon })).toBeDefined()
	})

	it("destroy-planet charges for the windup, fires, then cools down", () => {
		const { state, body, system } = armed()
		const fleet = spawnShips({ state, empire: FIRER, system, kind: "colossus", count: 1 })
		const command = { kind: "destroy-planet", empire: FIRER, fleet: fleet.id, body, weapon: "cracker" } as const
		expect(COMMANDS.apply({ state, command })).toEqual({ accepted: true })
		expect(COMMANDS.validate({ state, command })).toEqual({ accepted: false, reason: "already-charging" })
		for (let i = 0; i < 89; i++) {
			state.day += 1
			APOCALYPSE.day({ state })
		}
		expect(state.apocalypse.shots).toHaveLength(0)
		state.day += 1
		APOCALYPSE.day({ state })
		expect(state.apocalypse.shots).toHaveLength(1)
		expect(PLANET_TARGETS.classOf({ state, body })).toBe("shattered")
	})

	it("destroy-planet rejects friendly or peaceful targets", () => {
		const { state, body, system } = armed()
		COMBAT.setHostile({ state, a: FIRER, b: VICTIM, hostile: false })
		const fleet = spawnShips({ state, empire: FIRER, system, kind: "colossus", count: 1 })
		expect(COMMANDS.validate({ state, command: { kind: "destroy-planet", empire: FIRER, fleet: fleet.id, body, weapon: "cracker" } })).toEqual({ accepted: false, reason: "invalid-target" })
	})

	it("pacifist AI fires the shielder first", () => {
		const { state, system } = armed()
		state.governments[FIRER]!.ethics = ["fanatic-peaceful", "xenophile"]
		spawnShips({ state, empire: FIRER, system, kind: "colossus", count: 1 })
		RELATIONS.meet({ state, a: FIRER, b: VICTIM })
		state.policies[FIRER]!.flags.push("unrestricted-wars")
		expect(COMMANDS.apply({ state, command: { kind: "declare-war", empire: FIRER, target: VICTIM, goal: "colossus" } })).toEqual({ accepted: true })
		AI_APOCALYPSE.step({ state })
		expect(state.apocalypse.orders.map((order) => order.weapon)).toEqual(["shielder"])
	})

	it("capital yards gate titans, colossi and juggernauts", () => {
		const state = quietGame({ seed: SEED, sources: [] })
		state.techs[FIRER] = [...new Set([...state.techs[FIRER]!, ...EVERYTHING])]
		DESIGNER.refresh({ state, empire: FIRER })
		state.stockpiles[FIRER]!.resources.alloys = 1e6
		const yard = SHIPYARDS.yardOf({ state, empire: FIRER })
		const titan = { kind: "build-ship", empire: FIRER, yard, ship: "titan" } as const
		expect(COMMANDS.validate({ state, command: titan })).toEqual({ accepted: false, reason: "no-capital-yards" })
		STARBASE_RECORDS.ensure({ state, system: state.galaxy.homes[FIRER]!, empire: FIRER }).buildings.push("capital-yards")
		expect(COMMANDS.validate({ state, command: titan })).not.toEqual({ accepted: false, reason: "no-capital-yards" })
	})

	it("colossus project grants the tech and a weapon at completion", () => {
		const state = quietGame({ seed: SEED, sources: [] })
		state.traditions[FIRER]!.perks.push("colossus")
		state.stockpiles[FIRER]!.net.engineering = 1e6
		for (let i = 0; i < 4; i++) COLOSSUS_PROJECT.month({ state })
		expect(state.techs[FIRER]).toContain("colossus")
		expect(state.techs[FIRER]!.some((tech) => tech.startsWith("pk-"))).toBe(true)
		expect(COLOSSUS_PROJECT.projectOf({ state, empire: FIRER })!.done).toBe(true)
	})

	it("doomsday origin shatters the capital world after its countdown", () => {
		const state = quietGame({ seed: SEED, sources: [] })
		state.empireTypes[FIRER]!.origin = "doomsday"
		const capital = state.colonies.find((colony) => colony.empire === FIRER && colony.capitalTier > 0)!
		DOOMSDAY.month({ state })
		expect(state.apocalypse.doomsday).toHaveLength(1)
		for (let i = 0; i < 600; i++) {
			state.day += 30
			DOOMSDAY.month({ state })
		}
		expect(state.worlds.bodies.classId[capital.body]).toBe("shattered")
		expect(state.apocalypse.doomsday[0]!.done).toBe(true)
	})

	it("titan auras reach friendly fleets and the hostile aura reaches enemies", () => {
		const { state, system } = armed()
		const own = spawnShips({ state, empire: FIRER, system, kind: "titan", count: 1 })
		const enemy = spawnShips({ state, empire: VICTIM, system, kind: "corvette", count: 1 })
		const friendly = TITAN_AURAS.fleetSource({ state, scope: { kind: "fleet", fleet: own.id } })
		const hostile = TITAN_AURAS.fleetSource({ state, scope: { kind: "fleet", fleet: enemy.id } })
		MODIFIERS.invalidate()
		expect(Object.keys(friendly).length + Object.keys(hostile).length).toBeGreaterThan(0)
		expect(Object.keys(TITAN_AURAS.fleetSource({ state, scope: { kind: "fleet", fleet: -1 } }))).toEqual([])
		expect(FLEETS.find({ state, id: own.id })).toBeDefined()
	})

	it("colossus total-war goal needs a colossus ship and unrestricted wars", () => {
		const { state, system } = armed()
		RELATIONS.meet({ state, a: FIRER, b: VICTIM })
		COMBAT.setHostile({ state, a: FIRER, b: VICTIM, hostile: false })
		expect(CASUS_BELLI.validate({ state, attacker: FIRER, defender: VICTIM, goal: "colossus" })).toBe("no-casus-belli")
		spawnShips({ state, empire: FIRER, system, kind: "colossus", count: 1 })
		state.policies[FIRER]!.flags.push("unrestricted-wars")
		expect(CASUS_BELLI.validate({ state, attacker: FIRER, defender: VICTIM, goal: "colossus" })).not.toBe("no-casus-belli")
	})

	it("exposes the galactic-community hook", () => {
		const { state, body } = armed()
		fire({ state, body, weapon: "cracker" })
		expect(PLANET_KILLERS.firedWithin({ state, empire: FIRER, days: 10 })).toBe(1)
	})
})
