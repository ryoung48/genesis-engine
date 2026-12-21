import { beforeAll, describe, expect, it } from "vitest"
import { GRAPH } from "@/model/shared/graph"
import { ACTOR_FLEETS } from "@/model/starreach/actors/fleet"
import { DEVASTATION } from "@/model/starreach/armies/devastation"
import { SECTOR_RECORDS } from "@/model/starreach/sectors/records"
import { EVENT_ROLLS } from "@/model/starreach/events/rolls"
import { FLAGS } from "@/model/starreach/flags"
import { FLEETS } from "@/model/starreach/fleets"
import { SHIPS } from "@/model/starreach/fleets/ships"
import { STARREACH_GENERATION } from "@/model/starreach/generation"
import { INFERNALS } from "@/model/starreach/infernals"
import { REGISTRY } from "@/model/starreach/tick/registry"
import { STORY_EFFECTS } from "@/model/starreach/story-effects"
import type { GameState } from "@/model/starreach/state/types"
import { TABLES } from "@/model/starreach/tables"
import { TICK } from "@/model/starreach/tick"

const ORIGINAL = new Map(TABLES.origins().origins.map((row) => [row.id, row.weight]))
const REGULAR = TABLES.galaxySize().scenario[0].numEmpireDefault
const TRIANGULATION = "inf-origin-red-giant-triangulation"
const BOARD = "inf-origin-red-giant-board-station"
const PARLAY = "inf-origin-red-giant-parlay"
let state: GameState
let empire: number
let home: number

function chainsOf(target: GameState, template: string) {
	return target.events.chains.filter((chain) => chain.empire === empire && chain.template === template)
}

function complete(target: GameState, system: number): void {
	const step = TABLES.archaeology().projects.find((row) => row.id === TRIANGULATION)!.steps[0]!
	STORY_EFFECTS.apply({ state: target, empire, ops: step.immediate, where: { system, body: -1 }, rng: EVENT_ROLLS.rng({ state: target, key: `lusus-test:${target.day}:${system}` }) })
}

function lususOf(target: GameState): number {
	return FLAGS.value({ state: target, empire, flag: "lusus_system" }) - 1
}

function fleetOf(target: GameState, flag: string): number {
	return FLAGS.value({ state: target, empire, flag }) - 1
}

beforeAll(() => {
	REGISTRY.installAll()
	for (const row of TABLES.origins().origins) row.weight = row.id === "red-giant" ? { base: 1e9, modifiers: [] } : ORIGINAL.get(row.id)!
	state = STARREACH_GENERATION.create({ seed: "m43-lusus", shape: "spiral_2" })
	empire = state.empireTypes.slice(0, REGULAR).findIndex((type) => type.origin === "red-giant")
	home = state.galaxy.homes[empire]!
}, 300_000)

describe("triangulation", () => {
	it("starts eight projects, each at a distinct system two to eight jumps out, tagged once", () => {
		expect(INFERNALS.scriptedRule({ state, empire, name: "world:triangulate:8" })).toBe(true)
		const chains = chainsOf(state, TRIANGULATION)
		expect(chains.length).toBeGreaterThan(1)
		const systems = chains.map((chain) => chain.system)
		expect(new Set(systems).size).toBe(systems.length)
		const { galaxy } = state
		const { dist } = GRAPH.bfs({ graph: { adjOffset: galaxy.laneAdjOffset, adjList: galaxy.laneAdjList }, sources: [home], maxHops: galaxy.systemCount })
		for (const system of systems.filter((entry) => entry !== home)) {
			expect(dist[system]).toBeGreaterThanOrEqual(2)
			expect(dist[system]).toBeLessThanOrEqual(8)
			expect(FLAGS.value({ state, empire, flag: `red_giant_triangulation_system:${system}` })).toBe(1)
		}
	})

	it("pays the first two completions and spawns the Lusus system with its station and guards at the third", () => {
		const target = chainsOf(state, TRIANGULATION)[0]!.system
		const before = state.galaxy.systemCount
		complete(state, target)
		complete(state, target)
		expect(FLAGS.value({ state, empire, flag: "red_giant_triangulation_progress" })).toBe(2)
		expect(lususOf(state)).toBeLessThan(0)
		complete(state, target)
		expect(FLAGS.value({ state, empire, flag: "red_giant_triangulation_progress" })).toBe(3)
		expect(FLAGS.value({ state, empire, flag: "red_giant_triangulated" })).toBeGreaterThan(0)
		const lusus = lususOf(state)
		expect(lusus).toBe(before)
		expect(state.worlds.systems.starClass[lusus]).toBe("black-hole")
		const { laneAdjOffset } = state.galaxy
		expect(laneAdjOffset[lusus + 1]! - laneAdjOffset[lusus]!).toBeGreaterThan(0)
		const station = FLEETS.find({ state, id: fleetOf(state, "lusus_station") })!
		const guards = FLEETS.find({ state, id: fleetOf(state, "lusus_guards") })!
		expect(station.system).toBe(lusus)
		expect(guards.system).toBe(lusus)
		expect(guards.ships).toHaveLength(5)
		expect(state.actors.fauna.fleets.filter((entry) => entry.country === "dummy_miners")).toHaveLength(2)
	})

	it("drops the other triangulation projects once the third has been done", () => {
		expect(chainsOf(state, TRIANGULATION).length).toBeGreaterThan(0)
		TICK.advance({ state, days: 30 })
		expect(chainsOf(state, TRIANGULATION)).toHaveLength(0)
	}, 300_000)
})

describe("the guards and the station", () => {
	it("enables the board station and the parlay at the Lusus system when the guards are destroyed", () => {
		const copy = structuredClone(state)
		const lusus = lususOf(copy)
		ACTOR_FLEETS.disband({ state: copy, fleet: FLEETS.find({ state: copy, id: fleetOf(copy, "lusus_guards") })! })
		TICK.advance({ state: copy, days: 30 })
		expect(chainsOf(copy, BOARD).map((chain) => chain.system)).toEqual([lusus])
		expect(chainsOf(copy, PARLAY).map((chain) => chain.system)).toEqual([lusus])
	}, 300_000)

	it("sends a transport to the station for the board station project", () => {
		const copy = structuredClone(state)
		const lusus = lususOf(copy)
		const transport = FLEETS.spawn({ state: copy, empire, system: home, role: "transport", ships: [SHIPS.create({ state: copy, empire, kind: "transport", design: SHIPS.NO_DESIGN })] })
		ACTOR_FLEETS.disband({ state: copy, fleet: FLEETS.find({ state: copy, id: fleetOf(copy, "lusus_guards") })! })
		TICK.advance({ state: copy, days: 90 })
		const chain = chainsOf(copy, BOARD)[0]!
		expect(chain.ship).toBe(transport.id)
		expect(chain.system).toBe(lusus)
		expect(copy.fleets.fleets.find((fleet) => fleet.id === transport.id)!.route.at(-1)?.system ?? copy.fleets.fleets.find((fleet) => fleet.id === transport.id)!.system).toBe(lusus)
	}, 300_000)

	it("marks the station as destroyed when it is lost", () => {
		const copy = structuredClone(state)
		ACTOR_FLEETS.disband({ state: copy, fleet: FLEETS.find({ state: copy, id: fleetOf(copy, "lusus_station") })! })
		TICK.advance({ state: copy, days: 60 })
		expect(FLAGS.value({ state: copy, empire, flag: "lusus_station_destroyed" })).toBeGreaterThan(0)
	}, 300_000)
})

describe("delayed answers", () => {
	it("queues the 24 month follow-up and delivers it on the first month on or after the due day", () => {
		const copy = structuredClone(state)
		const due = copy.day + 720
		STORY_EFFECTS.apply({ state: copy, empire, ops: [{ op: "later", event: "infernals.2140", days: 720 }], where: { system: home, body: -1 }, rng: EVENT_ROLLS.rng({ state: copy, key: "later-test" }) })
		expect(copy.situations.later.filter((entry) => entry.event === "infernals.2140" && entry.day === due)).toHaveLength(1)
		expect(FLAGS.value({ state: copy, empire, flag: "red_giant_prospect" })).toBe(0)
		TICK.advance({ state: copy, days: 750 })
		expect(copy.situations.later.some((entry) => entry.event === "infernals.2140")).toBe(false)
		expect(FLAGS.value({ state: copy, empire, flag: "red_giant_prospect" })).toBeGreaterThan(0)
	}, 600_000)
})

describe("world rules", () => {
	it("devastates the colonies of the home system by the given amount", () => {
		const copy = structuredClone(state)
		expect(INFERNALS.scriptedRule({ state: copy, empire, name: "world:devastate:70" })).toBe(true)
		const colony = copy.colonies.find((entry) => entry.system === home)!
		expect(DEVASTATION.of({ state: copy, colony: colony.id })).toBe(70)
	})

	it("counts pods and grows the capital planet", () => {
		const copy = structuredClone(state)
		const capital = copy.colonies.find((entry) => entry.system === home)!
		const before = copy.worlds.bodies.size[capital.body]!
		INFERNALS.scriptedRule({ state: copy, empire, name: "world:flag-add:cd_pods_var:1" })
		INFERNALS.scriptedRule({ state: copy, empire, name: "world:planet-size:1" })
		expect(FLAGS.value({ state: copy, empire, flag: "cd_pods_var" })).toBe(1)
		expect(copy.worlds.bodies.size[SECTOR_RECORDS.coreOf({ state: copy, empire })!.capital === capital.id ? capital.body : -1]).toBe(before + 1)
	})
})
