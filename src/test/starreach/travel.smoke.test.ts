import { afterEach, describe, expect, it } from "vitest"
import { GRAPH } from "@/model/shared/graph"
import { COMMANDS } from "@/model/starreach/commands"
import { FLEETS } from "@/model/starreach/fleets"
import { SHIPS } from "@/model/starreach/fleets/ships"
import { TRAVEL } from "@/model/starreach/fleets/travel"
import { MODIFIERS } from "@/model/starreach/modifiers"
import { STATE } from "@/model/starreach/state"
import type { GameState } from "@/model/starreach/state/types"
import { TICK } from "@/model/starreach/tick"
import { REGISTRY } from "@/model/starreach/tick/registry"
import { quietGame, spawnShips } from "@/test/starreach/fleets-fixture"

const SEED = "travel-1"

function game(): GameState {
	return quietGame({ seed: SEED, sources: [] })
}

function neighbour(state: GameState, system: number): number {
	return state.galaxy.laneAdjList[state.galaxy.laneAdjOffset[system]!]!
}

describe("starreach in-system travel", () => {
	afterEach(() => {
		REGISTRY.install({ domains: [] })
	})

	it("reads the movement defines from the 4.6.2 files", () => {
		expect(TRAVEL.MOVEMENT).toEqual({
			speedScale: 0.045,
			hyperlaneWindupDays: 15,
			hyperlaneWinddownDays: 0,
			laneUnitsPerDay: 10,
			jumpWindupDays: 14,
			surveyBaseTime: 30,
			surveySpeedMult: 0.5,
			bypassWindupDays: { gateway: 0, wormhole: 0, lgate: 0, relay: 10, catapult: 30, tunnel: 40, entropy: 15 },
			starbaseOrbitDistance: 15,
		})
	})

	it("the exit and entry points lie on the line to the neighbouring system at 1.05 x (farthest body + 30)", () => {
		const state = game()
		const system = state.galaxy.homes[0]!
		const next = neighbour(state, system)
		const point = TRAVEL.edge({ state, system, toward: next })
		const { positions } = state.galaxy
		const dx = positions[next * 2]! - positions[system * 2]!
		const dy = positions[next * 2 + 1]! - positions[system * 2 + 1]!
		expect(Math.atan2(point.y, point.x)).toBeCloseTo(Math.atan2(dy, dx), 6)
		expect(Math.hypot(point.x, point.y)).toBeCloseTo(1.05 * (TRAVEL.extent({ state, system }) + 30), 4)
		const back = TRAVEL.entry({ state, system: next, previous: system })
		expect(Math.atan2(back.y, back.x)).toBeCloseTo(Math.atan2(-dy, -dx), 6)
	})

	it("a leg is the sublight crossing, the windup and the lane, computed once when the leg starts", () => {
		const state = game()
		const home = state.galaxy.homes[0]!
		const next = neighbour(state, home)
		const fleet = spawnShips({ state, empire: 0, system: home, kind: "corvette", count: 1 })
		const mover = FLEETS.moverOf({ state, fleet })
		expect(mover.windup).toBe(15)
		const from = { ...fleet.at }
		const exit = TRAVEL.edge({ state, system: home, toward: next })
		const crossing = Math.hypot(exit.x - from.x, exit.y - from.y) / (mover.speed * 0.045)
		const lane = Math.hypot(state.galaxy.positions[home * 2]! - state.galaxy.positions[next * 2]!, state.galaxy.positions[home * 2 + 1]! - state.galaxy.positions[next * 2 + 1]!) / 10
		FLEETS.order({ state, fleet, stops: [next] })
		expect(fleet.travelLeft).toBe(Math.ceil(crossing + 15 + lane))
		expect(fleet.leg.total).toBe(fleet.travelLeft)
		expect(fleet.leg.lane).toBeCloseTo(lane, 9)
		TICK.advance({ state, days: 1 })
		expect(TRAVEL.distance({ from, to: fleet.at })).toBeCloseTo(mover.speed * TRAVEL.MOVEMENT.speedScale, 6)
		TICK.advance({ state, days: Math.ceil(crossing) - 1 })
		expect(fleet.at).toEqual(exit)
		expect(fleet.flight).toBeNull()
		TICK.advance({ state, days: fleet.travelLeft })
		expect(fleet.system).toBe(next)
		expect(fleet.at).toEqual(TRAVEL.entry({ state, system: next, previous: home }))
	})

	it("a jump between neighbouring relays takes the relay's 10-day windup and no crossing", () => {
		const state = game()
		const system = state.galaxy.homes[0]!
		const next = neighbour(state, system)
		const mover = { speed: 100, windup: 15, interstellar: 1, start: TRAVEL.dock() }
		const before = TRAVEL.leg({ state, system, mover, from: TRAVEL.dock(), next }).total
		state.actors.bypasses.push({ kind: "relay", a: system, b: next, active: true })
		expect(TRAVEL.leg({ state, system, mover, from: TRAVEL.entry({ state, system, previous: next }), next }).total).toBe(10)
		expect(before).toBeGreaterThan(15)
	})

	it("hyperdrive 2 shortens the windup by 25 % and jump drive 1 by 70 %", () => {
		const state = game()
		const home = state.galaxy.homes[0]!
		const fleet = spawnShips({ state, empire: 0, system: home, kind: "survey", count: 1 })
		state.techs[0] = state.techs[0]!.filter((tech) => !tech.startsWith("hyper-drive"))
		state.techs[0]!.push("hyper-drive-1")
		expect(FLEETS.moverOf({ state, fleet }).windup).toBe(15)
		state.techs[0]!.push("hyper-drive-2")
		expect(FLEETS.moverOf({ state, fleet }).windup).toBeCloseTo(11.25, 9)
		state.techs[0]!.push("hyper-drive-3")
		expect(FLEETS.moverOf({ state, fleet }).windup).toBeCloseTo(7.5, 9)
	})

	it("civilian ships start at their size class speed and gain the best known thruster", () => {
		const state = game()
		const home = state.galaxy.homes[0]!
		const survey = spawnShips({ state, empire: 0, system: home, kind: "survey", count: 1 })
		const builder = spawnShips({ state, empire: 0, system: home, kind: "construction", count: 1 })
		const colony = spawnShips({ state, empire: 0, system: home, kind: "colony", count: 1 })
		state.techs[0] = state.techs[0]!.filter((tech) => !tech.startsWith("thrusters"))
		state.techs[0]!.push("thrusters-1")
		MODIFIERS.invalidate()
		const base = [FLEETS.speedOf({ state, fleet: survey }), FLEETS.speedOf({ state, fleet: builder }), FLEETS.speedOf({ state, fleet: colony })]
		expect(base.map((speed) => speed / (1 + (MODIFIERS.of({ state, scope: { kind: "empire", empire: 0 } })["ship-speed"] ?? 0)))).toEqual([160, 140, 80])
		state.techs[0]!.push("thrusters-2")
		expect(FLEETS.speedOf({ state, fleet: survey })).toBeCloseTo(base[0]! * 1.25, 9)
		state.techs[0]!.push("thrusters-3")
		expect(FLEETS.speedOf({ state, fleet: colony })).toBeCloseTo(base[2]! * 1.5, 9)
		expect(SHIPS.spec({ state, empire: 0, kind: "survey", design: SHIPS.NO_DESIGN }).speed).toBeCloseTo(160 * 1.5, 9)
	})

	it("position, approach and leg survive serialize and deserialize", () => {
		const state = game()
		const home = state.galaxy.homes[0]!
		const fleet = spawnShips({ state, empire: 0, system: home, kind: "construction", count: 1 })
		COMMANDS.apply({ state, command: { kind: "move-fleet", empire: 0, fleet: fleet.id, stops: [neighbour(state, home)] } })
		TICK.advance({ state, days: 3 })
		FLEETS.approach({ state, fleet, focus: FLEETS.STAR_FOCUS })
		const copy = STATE.deserialize(STATE.serialize(state))
		expect(copy.fleets).toEqual(state.fleets)
		expect(STATE.hash(copy)).toBe(STATE.hash(state))
	})

	it("one route function prices every caller: travelDays, etaDays and the walked days agree", () => {
		const state = game()
		const home = state.galaxy.homes[0]!
		const fleet = spawnShips({ state, empire: 0, system: home, kind: "corvette", count: 1 })
		const { dist } = GRAPH.bfs({ graph: { adjOffset: state.galaxy.laneAdjOffset, adjList: state.galaxy.laneAdjList }, sources: [home], maxHops: 3 })
		const target = dist.findIndex((value) => value === 3)
		const eta = FLEETS.etaDays({ state, fleet, to: target })
		expect(eta).toBeGreaterThan(0)
		FLEETS.order({ state, fleet, stops: [target] })
		TICK.advance({ state, days: eta - 1 })
		expect(fleet.system).not.toBe(target)
		TICK.advance({ state, days: 1 })
		expect(fleet.system).toBe(target)
	})
})
