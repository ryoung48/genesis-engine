import { beforeAll, describe, expect, it } from "vitest"
import { GRAPH } from "@/model/shared/graph"
import { COMMANDS } from "@/model/starreach/commands"
import { COLONY } from "@/model/starreach/colonies"
import { FLEETS } from "@/model/starreach/fleets"
import type { Fleet } from "@/model/starreach/fleets/types"
import { TRAVEL } from "@/model/starreach/fleets/travel"
import { SHIPS } from "@/model/starreach/fleets/ships"
import { STARREACH_GENERATION } from "@/model/starreach/generation"
import { BODIES } from "@/model/starreach/generation/bodies"
import { LEADERS } from "@/model/starreach/leaders"
import { KNOWLEDGE } from "@/model/starreach/knowledge"
import { STATE } from "@/model/starreach/state"
import type { GameState } from "@/model/starreach/state/types"
import { OUTPOSTS } from "@/model/starreach/territory/outposts"
import { TERRITORY } from "@/model/starreach/territory"
import { TICK } from "@/model/starreach/tick"
import { REGISTRY } from "@/model/starreach/tick/registry"
import { VOIDWORM_FRENZIED } from "@/model/starreach/voidworms/frenzied"
import { WORLD_BODIES } from "@/model/starreach/world-change/bodies"
import { WORLD_LANES } from "@/model/starreach/world-change/lanes"
import { WORLD_SYSTEMS } from "@/model/starreach/world-change/systems"

const EMPIRE = 0
const SEED = "world-change-1"
let base: ArrayBuffer

function clone(): GameState {
	return STATE.deserialize(base.slice(0))
}

function home(state: GameState): number {
	return state.galaxy.homes[EMPIRE]!
}

function spawned(state: GameState, initializer: string) {
	return WORLD_SYSTEMS.spawn({ state, origin: home(state), initializer, hyperlane: true, distance: { min: 15, max: 25 } })
}

function reachable(state: GameState, from: number, to: number): boolean {
	const { galaxy } = state
	const { dist } = GRAPH.bfs({ graph: { adjOffset: galaxy.laneAdjOffset, adjList: galaxy.laneAdjList }, sources: [from], maxHops: galaxy.systemCount })
	return dist[to]! >= 0
}

function sizes(state: GameState) {
	const { galaxy, worlds, knowledge, sectors } = state
	return {
		systemCount: galaxy.systemCount,
		positions: galaxy.positions.length,
		partitionOf: galaxy.partitionOf.length,
		systemOwner: galaxy.systemOwner.length,
		laneAdjOffset: galaxy.laneAdjOffset.length,
		systemsCount: worlds.systems.count,
		firstBody: worlds.systems.firstBody.length,
		bodyCount: worlds.systems.bodyCount.length,
		starClass: worlds.systems.starClass.length,
		template: worlds.systems.template.length,
		inNebula: worlds.systems.inNebula.length,
		homeEmpire: worlds.systems.homeEmpire.length,
		neighborOf: worlds.systems.neighborOf.length,
		belts: worlds.systems.belts.length,
		bodies: worlds.bodies.count,
		bodySystem: worlds.bodies.system.length,
		bodyClass: worlds.bodies.classId.length,
		deposits: worlds.deposits.deposits.length,
		blockers: worlds.deposits.blockers.length,
		slots: worlds.deposits.districtSlots.length,
		features: worlds.features.features.length,
		surveyed: knowledge.surveyed.length,
		systemSector: sectors.systemSector.length,
	}
}

beforeAll(() => {
	REGISTRY.install({ domains: [REGISTRY.REGISTRATIONS.economy, { ...REGISTRY.REGISTRATIONS.fleets, aiSteps: [] }, TERRITORY.registration, REGISTRY.REGISTRATIONS.sectors, LEADERS.registration] })
	base = STATE.serialize(STARREACH_GENERATION.create({ seed: SEED, shape: "spiral_2" }))
}, 240_000)

describe("adding a system", () => {
	it("grows every system-indexed structure by one system and keeps existing ids", () => {
		const state = clone()
		const before = sizes(state)
		const oldSurveyed = state.knowledge.surveyed.slice()
		const oldPositions = state.galaxy.positions.slice()
		const oldClass = state.worlds.bodies.classId.slice()
		const empires = state.galaxy.homes.length
		const made = spawned(state, "random")
		const after = sizes(state)
		const count = after.systemCount
		expect(count).toBe(before.systemCount + 1)
		expect(made.system).toBe(before.systemCount)
		expect(made.bodies.length).toBeGreaterThan(0)
		expect(after).toEqual({
			...before,
			systemCount: count,
			positions: count * 2,
			partitionOf: count,
			systemOwner: count,
			laneAdjOffset: count + 1,
			systemsCount: count,
			firstBody: count,
			bodyCount: count,
			starClass: count,
			template: count,
			inNebula: count,
			homeEmpire: count,
			neighborOf: count,
			belts: count,
			bodies: before.bodies + made.bodies.length,
			bodySystem: before.bodies + made.bodies.length,
			bodyClass: before.bodies + made.bodies.length,
			deposits: before.bodies + made.bodies.length,
			blockers: before.bodies + made.bodies.length,
			slots: before.bodies + made.bodies.length,
			features: before.bodies + made.bodies.length,
			surveyed: empires * count,
			systemSector: count,
		})
		expect(state.galaxy.positions.subarray(0, oldPositions.length)).toEqual(oldPositions)
		expect(state.worlds.bodies.classId.slice(0, oldClass.length)).toEqual(oldClass)
		for (let empire = 0; empire < empires; empire++) {
			for (let system = 0; system < before.systemCount; system++) {
				expect(state.knowledge.surveyed[empire * count + system]).toBe(oldSurveyed[empire * before.systemCount + system])
			}
			expect(state.knowledge.surveyed[empire * count + made.system]).toBe(0)
		}
		expect(state.galaxy.systemOwner[made.system]).toBe(-1)
		expect(state.sectors.systemSector[made.system]).toBe(-1)
		for (const body of made.bodies) expect(state.worlds.bodies.system[body]).toBe(made.system)
		expect(BODIES.ofSystem({ state, system: made.system })).toEqual(made.bodies)
		expect(state.worlds.systems.firstBody[made.system]).toBe(made.bodies[0])
	})

	it("builds the system from its initializer with the generator code", () => {
		const state = clone()
		const made = spawned(state, "frenzied-voidworms")
		const { bodies, systems } = state.worlds
		expect(systems.template[made.system]).toBe("frenzied-voidworms")
		expect(systems.starClass[made.system]).toBe("black-hole")
		expect(made.bodies.map((body) => bodies.classId[body])).toEqual(["black-hole", "toxic", "toxic", "toxic"])
		expect(made.bodies.map((body) => bodies.size[body])).toEqual([30, 26, 34, 20])
		expect(bodies.primaryStar[made.bodies[0]!]).toBe(1)
		expect(state.worlds.systems.homeEmpire[made.system]).toBe(-1)
		for (const body of made.bodies) expect(state.worlds.features.features[body]).toBeDefined()
	})

	it("places the system inside the distance window, away from other systems, and links it to the nearest one", () => {
		const state = clone()
		const origin = home(state)
		const lanes = state.galaxy.laneCount
		const made = spawned(state, "random")
		const { positions } = state.galaxy
		const gap = Math.hypot(positions[made.system * 2]! - positions[origin * 2]!, positions[made.system * 2 + 1]! - positions[origin * 2 + 1]!)
		expect(gap).toBeGreaterThanOrEqual(15 - 1e-3)
		expect(gap).toBeLessThanOrEqual(25 + 1e-3)
		expect(state.galaxy.laneCount).toBe(lanes + 1)
		expect(reachable(state, origin, made.system)).toBe(true)
	})

	it("leaves the system unlinked when the source asks for no hyperlane", () => {
		const state = clone()
		const lanes = state.galaxy.laneCount
		const made = WORLD_SYSTEMS.spawn({ state, origin: home(state), initializer: "random", hyperlane: false, distance: { min: 20, max: 25 } })
		expect(state.galaxy.laneCount).toBe(lanes)
		expect(reachable(state, home(state), made.system)).toBe(false)
		expect(WORLD_LANES.add({ state, a: home(state), b: made.system })).toBe(true)
		expect(reachable(state, home(state), made.system)).toBe(true)
	})

	it("honours the jump bounds", () => {
		const state = clone()
		const made = WORLD_SYSTEMS.spawn({ state, origin: home(state), initializer: "random", hyperlane: true, distance: { min: 10, max: 80 }, jumps: { min: 2, max: 3 } })
		const { galaxy } = state
		const { dist } = GRAPH.bfs({ graph: { adjOffset: galaxy.laneAdjOffset, adjList: galaxy.laneAdjList }, sources: [home(state)], maxHops: galaxy.systemCount })
		expect(dist[made.system]).toBeGreaterThanOrEqual(2)
		expect(dist[made.system]).toBeLessThanOrEqual(3)
	})

	it("does not touch the main random stream", () => {
		const state = clone()
		const before = state.rng[0]
		spawned(state, "random")
		WORLD_BODIES.spawn({ state, system: home(state), classId: "barren", placement: { kind: "absolute", orbit: 90, angle: 1 }, deposits: [] })
		expect(state.rng[0]).toBe(before)
	})
})

describe("hyperlanes", () => {
	it("adds a lane once and removes it, cutting routes that cross it", () => {
		const state = clone()
		const origin = home(state)
		const graph = () => ({ adjOffset: state.galaxy.laneAdjOffset, adjList: state.galaxy.laneAdjList })
		const { dist } = GRAPH.bfs({ graph: graph(), sources: [origin], maxHops: 6 })
		const far = dist.findIndex((hops) => hops === 4)
		expect(WORLD_LANES.has({ state, a: origin, b: far })).toBe(false)
		const lanes = state.galaxy.laneCount
		expect(WORLD_LANES.add({ state, a: origin, b: far })).toBe(true)
		expect(WORLD_LANES.add({ state, a: far, b: origin })).toBe(false)
		expect(state.galaxy.laneCount).toBe(lanes + 1)
		expect(GRAPH.bfs({ graph: graph(), sources: [origin], maxHops: 6 }).dist[far]).toBe(1)
		expect(WORLD_LANES.remove({ state, a: origin, b: far })).toBe(true)
		expect(WORLD_LANES.remove({ state, a: origin, b: far })).toBe(false)
		expect(state.galaxy.laneCount).toBe(lanes)
		expect(WORLD_LANES.has({ state, a: far, b: origin })).toBe(false)
		expect(GRAPH.bfs({ graph: graph(), sources: [origin], maxHops: 6 }).dist[far]).toBe(4)
	})

	it("cuts the part of a route that crosses a removed lane and lets the jump in progress finish", () => {
		const state = clone()
		const origin = home(state)
		const { galaxy } = state
		const { dist, parent } = GRAPH.bfs({ graph: { adjOffset: galaxy.laneAdjOffset, adjList: galaxy.laneAdjList }, sources: [origin], maxHops: 6 })
		const far = dist.findIndex((hops) => hops === 4)
		const path = GRAPH.pathTo({ parent, target: far })
		const ship = SHIPS.create({ state, empire: EMPIRE, kind: "construction", design: SHIPS.NO_DESIGN })
		const fleet = FLEETS.spawn({ state, empire: EMPIRE, system: origin, role: "construction", ships: [ship] })
		FLEETS.order({ state, fleet, stops: [far] })
		expect(fleet.route.map((step) => step.system)).toEqual(path.slice(1))
		expect(WORLD_LANES.remove({ state, a: path[0]!, b: path[1]! })).toBe(true)
		expect(fleet.route.map((step) => step.system)).toEqual(path.slice(1))
		expect(WORLD_LANES.remove({ state, a: path[2]!, b: path[3]! })).toBe(true)
		expect(fleet.route.map((step) => step.system)).toEqual([path[1], path[2]])
		expect(fleet.route.at(-1)!.stop).toBe(true)
	})
})

describe("bodies", () => {
	it("spawns a planet with deposits and a moon, and removes it without shifting ids", () => {
		const state = clone()
		const system = home(state)
		const count = state.worlds.bodies.count
		const planet = WORLD_BODIES.spawn({ state, system, classId: "barren", placement: { kind: "absolute", orbit: 120, angle: 1 }, deposits: ["minerals-3"], size: 12 })
		const moon = WORLD_BODIES.spawn({ state, system, classId: "barren", placement: { kind: "offset", anchor: planet, orbit: 5, angle: 30 }, deposits: [], size: 4, parent: planet, ring: true })
		const { bodies, deposits } = state.worlds
		expect(planet).toBe(count)
		expect(moon).toBe(count + 1)
		expect(bodies.count).toBe(count + 2)
		expect(deposits.deposits[planet]).toEqual(["minerals-3"])
		expect(bodies.moons[planet]).toBe(1)
		expect(bodies.parent[moon]).toBe(planet)
		expect(bodies.ring[moon]).toBe(1)
		expect(BODIES.ofSystem({ state, system })).toContain(planet)
		const others = Array.from(bodies.classId).slice(0, count)
		state.stockpiles[EMPIRE]!.outposts = 1
		state.territory.stations.push({ empire: EMPIRE, body: planet })
		expect(WORLD_BODIES.remove({ state, body: planet })).toBe(true)
		expect(WORLD_BODIES.remove({ state, body: planet })).toBe(false)
		expect(bodies.classId[planet]).toBe("removed")
		expect(bodies.classId[moon]).toBe("removed")
		expect(deposits.deposits[planet]).toEqual([])
		expect(state.territory.stations.some((station) => station.body === planet)).toBe(false)
		expect(bodies.count).toBe(count + 2)
		expect(Array.from(bodies.classId).slice(0, count)).toEqual(others)
	})

	it("destroys the colony of a removed body and refuses to remove a star", () => {
		const state = clone()
		const colony = state.colonies.find((entry) => entry.empire === EMPIRE)!
		const star = state.worlds.systems.firstBody[colony.system]!
		expect(WORLD_BODIES.remove({ state, body: star })).toBe(false)
		expect(WORLD_BODIES.remove({ state, body: colony.body })).toBe(true)
		expect(COLONY.totalPops({ groups: colony.groups })).toBe(0)
		expect(state.apocalypse.razed).toContain(colony.id)
	})

	it("changes the size and the class of a star", () => {
		const state = clone()
		const system = home(state)
		const star = state.worlds.systems.firstBody[system]!
		WORLD_BODIES.setSize({ state, body: star, size: 77 })
		expect(state.worlds.bodies.size[star]).toBe(77)
		WORLD_BODIES.setStarClass({ state, system, starClass: "red-giant" })
		expect(state.worlds.systems.starClass[system]).toBe("red-giant")
		expect(state.worlds.bodies.classId[star]).toBe("star-red-giant")
	})
})

describe("a spawned system in play", () => {
	it("is reachable, surveyed, outposted and colonized", () => {
		const state = clone()
		const made = spawned(state, "random")
		const colonizable = WORLD_BODIES.spawn({ state, system: made.system, classId: state.species[EMPIRE]!.idealClass, placement: { kind: "absolute", orbit: 60, angle: 2 }, deposits: [], size: 16 })
		const origin = home(state)
		const near = state.galaxy.laneAdjList[state.galaxy.laneAdjOffset[made.system]!]!
		WORLD_LANES.add({ state, a: origin, b: made.system })
		expect(near).toBeGreaterThanOrEqual(0)
		const scout = FLEETS.ofRole({ state, empire: EMPIRE, role: "survey" })[0]!
		expect(COMMANDS.apply({ state, command: { kind: "move-fleet", empire: EMPIRE, fleet: scout.id, stops: [made.system] } })).toEqual({ accepted: true })
		expect(KNOWLEDGE.isSurveyed({ state, empire: EMPIRE, system: made.system })).toBe(false)
		const bodies = BODIES.ofSystem({ state, system: made.system })
		expect(bodies).toContain(colonizable)
		const mover = FLEETS.moverOf({ state, fleet: scout })
		const sweep = Math.ceil((2 * TRAVEL.extent({ state, system: made.system })) / (mover.speed * TRAVEL.MOVEMENT.speedScale))
		const perBody = Math.ceil(TRAVEL.MOVEMENT.surveyBaseTime / (TRAVEL.MOVEMENT.surveySpeedMult * Math.max(0.1, 1 + (FLEETS.modifiersOf({ state, fleet: scout })["survey-speed"] ?? 0)))) + sweep
		const bound = FLEETS.etaDays({ state, fleet: scout, to: made.system }) + sweep + bodies.length * perBody
		let spent = 0
		for (; spent < bound && !KNOWLEDGE.isSurveyed({ state, empire: EMPIRE, system: made.system }); spent++) TICK.advance({ state, days: 1 })
		expect(spent).toBeGreaterThanOrEqual(bodies.length * (perBody - sweep))
		expect(KNOWLEDGE.isSurveyed({ state, empire: EMPIRE, system: made.system })).toBe(true)
		const builder = FLEETS.ofRole({ state, empire: EMPIRE, role: "construction" })[0]!
		state.stockpiles[EMPIRE]!.resources.minerals = 5000
		state.stockpiles[EMPIRE]!.resources.alloys = 5000
		expect(COMMANDS.apply({ state, command: { kind: "build-outpost", empire: EMPIRE, ship: builder.id, system: made.system } })).toEqual({ accepted: true })
		const crossSystem = (fleet: Fleet) => Math.ceil((2 * TRAVEL.extent({ state, system: made.system })) / (FLEETS.moverOf({ state, fleet }).speed * TRAVEL.MOVEMENT.speedScale))
		const outpostBound = FLEETS.etaDays({ state, fleet: builder, to: made.system }) + OUTPOSTS.OUTPOST_BUILD_DAYS + crossSystem(builder)
		for (let day = 0; day < outpostBound && state.galaxy.systemOwner[made.system] !== EMPIRE; day++) TICK.advance({ state, days: 1 })
		expect(state.galaxy.systemOwner[made.system]).toBe(EMPIRE)
		const colonyShip = SHIPS.create({ state, empire: EMPIRE, kind: "colony", design: SHIPS.NO_DESIGN })
		const ship = FLEETS.spawn({ state, empire: EMPIRE, system: origin, role: "colony", ships: [colonyShip] })
		const colonies = state.colonies.length
		expect(COMMANDS.apply({ state, command: { kind: "colonize", empire: EMPIRE, ship: ship.id, body: colonizable } })).toEqual({ accepted: true })
		const colonyBound = FLEETS.etaDays({ state, fleet: ship, to: made.system }) + crossSystem(ship) + 1
		for (let day = 0; day < colonyBound && state.colonies.length === colonies; day++) TICK.advance({ state, days: 1 })
		expect(state.colonies.length).toBe(colonies + 1)
		expect(state.colonies[colonies]).toMatchObject({ empire: EMPIRE, body: colonizable, system: made.system })
	})
})

describe("save, load and determinism", () => {
	function operate(state: GameState): void {
		const made = spawned(state, "frenzied-voidworms")
		const other = WORLD_SYSTEMS.spawn({ state, origin: made.system, initializer: "random", hyperlane: false, distance: { min: 5, max: 12 }, orientation: { min: 330, max: 120 }, direction: "rimwards" })
		WORLD_LANES.add({ state, a: made.system, b: other.system })
		WORLD_BODIES.spawn({ state, system: other.system, classId: "barren", placement: { kind: "absolute", orbit: 70, angle: 0 }, deposits: [] })
		WORLD_BODIES.remove({ state, body: made.bodies[1]! })
		WORLD_BODIES.setStarClass({ state, system: made.system, starClass: "red-giant" })
	}

	it("gives the same bytes for the same seed and operations", () => {
		const a = clone()
		const b = clone()
		operate(a)
		operate(b)
		expect(Buffer.from(STATE.serialize(a)).equals(Buffer.from(STATE.serialize(b)))).toBe(true)
	})

	it("restores a changed galaxy exactly and keeps running", () => {
		const state = clone()
		operate(state)
		const bytes = STATE.serialize(state)
		const restored = STATE.deserialize(bytes.slice(0))
		expect(sizes(restored)).toEqual(sizes(state))
		expect(Buffer.from(STATE.serialize(restored)).equals(Buffer.from(bytes))).toBe(true)
		TICK.advance({ state, days: 90 })
		TICK.advance({ state: restored, days: 90 })
		expect(Buffer.from(STATE.serialize(restored)).equals(Buffer.from(STATE.serialize(state)))).toBe(true)
	})
})

describe("frenzied voidworm nest", () => {
	it("creates its own system 20-25 units from the capital, linked to it", () => {
		const state = clone()
		const empire = 0
		state.empireTypes[empire]!.origin = "primal-calling"
		state.actors.midGameStart = 0
		state.day = 400
		VOIDWORM_FRENZIED.month({ state })
		const record = VOIDWORM_FRENZIED.recordOf({ state, empire })!
		expect(record.system).toBe(-1)
		state.day = record.startDay
		const systems = state.galaxy.systemCount
		VOIDWORM_FRENZIED.month({ state })
		expect(state.galaxy.systemCount).toBe(systems + 1)
		expect(record.system).toBe(systems)
		expect(state.worlds.systems.template[record.system]).toBe("frenzied-voidworms")
		expect(WORLD_LANES.has({ state, a: record.system, b: home(state) })).toBe(true)
		const { positions } = state.galaxy
		const gap = Math.hypot(positions[record.system * 2]! - positions[home(state) * 2]!, positions[record.system * 2 + 1]! - positions[home(state) * 2 + 1]!)
		expect(gap).toBeGreaterThanOrEqual(20 - 1e-3)
		expect(gap).toBeLessThanOrEqual(25 + 1e-3)
	})
})
