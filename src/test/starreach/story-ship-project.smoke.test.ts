import { beforeAll, describe, expect, it } from "vitest"
import { COMBAT } from "@/model/starreach/combat"
import { EVENT_CHAINS } from "@/model/starreach/events"
import type { Chain } from "@/model/starreach/events/types"
import { FLEETS } from "@/model/starreach/fleets"
import { STARREACH_GENERATION } from "@/model/starreach/generation"
import { SHIPS } from "@/model/starreach/fleets/ships"
import { STATE } from "@/model/starreach/state"
import type { GameState } from "@/model/starreach/state/types"
import { installQuiet } from "@/test/starreach/fleets-fixture"

const A = 0
const TEMPLATE = "inf-origin-red-giant-board-station"
const LIMIT = 400
let base: ArrayBuffer

function game(): GameState {
	return STATE.deserialize(base.slice(0))
}

function farSystem(state: GameState): number {
	const home = state.galaxy.homes[A]!
	const reach = new Map<number, number>()
	for (let system = 0; system < state.worlds.systems.starClass.length; system++) {
		const days = FLEETS.travelDays({ state, from: home, to: system, speed: 1 })
		if (system !== home && days > 10 && !COMBAT.hostileSystems({ state, empire: A }).has(system)) reach.set(system, days)
	}
	return [...reach.entries()].sort((a, b) => a[1] - b[1] || a[0] - b[0])[0]![0]
}

function plant(state: GameState, system: number): Chain {
	const chain: Chain = { id: state.events.nextChain, empire: A, other: -1, system, body: -1, kind: "project", template: TEMPLATE, level: 1, phase: "found", step: 0, stages: 1, difficulties: [], progress: 0, timer: 0, clues: 0, leader: -1, ship: -1, stance: "", lines: [], rewards: [] }
	state.events.nextChain += 1
	state.events.chains.push(chain)
	return chain
}

function day(state: GameState): void {
	state.day += 1
	FLEETS.day({ state })
	EVENT_CHAINS.day({ state, surveyed: [] })
}

function addTransport(state: GameState): number {
	return FLEETS.spawn({ state, empire: A, system: state.galaxy.homes[A]!, role: "transport", ships: [SHIPS.create({ state, empire: A, kind: "transport", design: SHIPS.NO_DESIGN })] }).id
}

beforeAll(() => {
	installQuiet({ sources: [] })
	base = STATE.serialize(STARREACH_GENERATION.create({ seed: "story-ship-1", shape: "spiral_2" }))
}, 120_000)

describe("story project ships", () => {
	it("waits for a transport and does not progress without one", () => {
		const state = game()
		for (const fleet of FLEETS.ofRole({ state, empire: A, role: "transport" })) state.fleets.fleets.splice(state.fleets.fleets.indexOf(fleet), 1)
		const chain = plant(state, farSystem(state))
		for (let i = 0; i < 20; i++) day(state)
		expect(chain.phase).toBe("found")
		expect(chain.progress).toBe(0)
	})

	it("sends the transport to the target and works only once it has arrived", () => {
		const state = game()
		const system = farSystem(state)
		const ship = addTransport(state)
		const chain = plant(state, system)
		day(state)
		expect(chain.ship).toBe(ship)
		const fleet = FLEETS.find({ state, id: ship })!
		expect(fleet.route.length).toBeGreaterThan(0)
		let days = 0
		while (!FLEETS.arrived({ fleet, system }) && days < LIMIT) {
			expect(chain.progress).toBe(0)
			day(state)
			days += 1
		}
		expect(FLEETS.arrived({ fleet, system })).toBe(true)
		for (let i = 0; i < LIMIT && chain.phase !== "awaiting"; i++) day(state)
		expect(chain.phase).toBe("awaiting")
	})

	it("returns the chain to the queue when the ship is lost", () => {
		const state = game()
		const ship = addTransport(state)
		const chain = plant(state, farSystem(state))
		day(state)
		state.fleets.fleets.splice(state.fleets.fleets.findIndex((fleet) => fleet.id === ship), 1)
		day(state)
		expect(chain.phase === "found" || chain.ship !== ship).toBe(true)
		expect(chain.progress).toBe(0)
	})
})
