import { afterEach, describe, expect, it } from "vitest"
import { COMBAT } from "@/model/starreach/combat"
import { COMMANDS } from "@/model/starreach/commands"
import type { Command } from "@/model/starreach/commands/types"
import { DESIGNER } from "@/model/starreach/designs"
import { FLEETS } from "@/model/starreach/fleets"
import { FTL } from "@/model/starreach/ftl"
import { STARBASE_RECORDS } from "@/model/starreach/starbases/records"
import type { GameState } from "@/model/starreach/state/types"
import { TABLES } from "@/model/starreach/tables"
import { REGISTRY } from "@/model/starreach/tick/registry"
import { quietGame, spawnShips } from "@/test/starreach/fleets-fixture"

const SEED = "ftl-1"
const EVERYTHING = TABLES.technology().techs.map((tech) => tech.id)

function equipped(): GameState {
	const state = quietGame({ seed: SEED, sources: [] })
	for (const empire of [0, 1]) {
		state.techs[empire] = [...new Set([...state.techs[empire]!, ...EVERYTHING])]
		for (const resource of Object.keys(state.stockpiles[empire]!.resources)) state.stockpiles[empire]!.resources[resource as "alloys"] = 1e6
		DESIGNER.refresh({ state, empire })
	}
	state.fleets.fleets = []
	return state
}

function distance({ state, from, to }: { state: GameState; from: number; to: number }): number {
	const { positions } = state.galaxy
	return Math.hypot(positions[from * 2]! - positions[to * 2]!, positions[from * 2 + 1]! - positions[to * 2 + 1]!)
}

function systemWithin({ state, from, min, max }: { state: GameState; from: number; min: number; max: number }): number {
	for (let system = 0; system < state.galaxy.systemCount; system++) {
		const gap = distance({ state, from, to: system })
		if (gap >= min && gap <= max) return system
	}
	return -1
}

function farPath({ state, home }: { state: GameState; home: number }): number[] {
	for (let system = 0; system < state.galaxy.systemCount; system++) {
		const found = FLEETS.route({ state, from: home, to: system, mover: { speed: 160, windup: 15, interstellar: 1, start: { x: 0, y: 0 } } })
		if (found !== null && found.path.length >= 5) return found.path
	}
	throw new Error("no path of five systems")
}

function fortify({ state, system }: { state: GameState; system: number }): void {
	state.territory.outposts.push({ empire: 1, system, hp: 5000, armor: 2000, weapons: [] })
	STARBASE_RECORDS.ensure({ state, system, empire: 1 }).level = 1
}

describe("starreach ftl rules", () => {
	afterEach(() => {
		REGISTRY.install({ domains: [] })
	})

	it("jumps within range after a windup, then waits out the cooldown", () => {
		const state = equipped()
		const home = state.galaxy.homes[0]!
		const fleet = spawnShips({ state, empire: 0, system: home, kind: "corvette", count: 2 })
		const near = systemWithin({ state, from: home, min: 30, max: FTL.JUMP_RANGE })
		const far = systemWithin({ state, from: home, min: FTL.JUMP_RANGE + 1, max: 1e9 })
		const jump = (system: number) => ({ kind: "jump", empire: 0, fleet: fleet.id, system }) as const
		expect(COMMANDS.validate({ state, command: jump(far) })).toEqual({ accepted: false, reason: "out-of-range" })
		expect(COMMANDS.apply({ state, command: jump(near) })).toEqual({ accepted: true })
		for (let day = 1; day < FTL.JUMP_WINDUP_DAYS; day++) {
			FLEETS.day({ state })
			FTL.day({ state })
			expect(fleet.system).toBe(home)
		}
		FTL.day({ state })
		expect(fleet.system).toBe(near)
		expect(COMMANDS.validate({ state, command: jump(home) })).toEqual({ accepted: false, reason: "on-cooldown" })
		for (let day = 0; day < FTL.JUMP_DRIVE_COOLDOWN - 1; day++) FTL.day({ state })
		expect(COMMANDS.validate({ state, command: jump(home) })).toEqual({ accepted: false, reason: "on-cooldown" })
		FTL.day({ state })
		expect(COMMANDS.validate({ state, command: jump(home) })).toEqual({ accepted: true })
	})

	it("rejects a jump from a fleet without drives", () => {
		const plain = quietGame({ seed: SEED, sources: [] })
		const home = plain.galaxy.homes[0]!
		const fleet = spawnShips({ state: plain, empire: 0, system: home, kind: "corvette", count: 1 })
		const near = systemWithin({ state: plain, from: home, min: 30, max: FTL.JUMP_RANGE })
		expect(COMMANDS.validate({ state: plain, command: { kind: "jump", empire: 0, fleet: fleet.id, system: near } })).toEqual({
			accepted: false,
			reason: "no-jump-drive",
		})
	})

	it("stops a hostile fleet at an inhibitor, lets it return only, and frees it when the inhibitor falls", () => {
		const state = equipped()
		const home = state.galaxy.homes[0]!
		const path = farPath({ state, home })
		const mid = path[2]!
		const far = path[path.length - 1]!
		const fleet = spawnShips({ state, empire: 0, system: home, kind: "corvette", count: 1 })
		fortify({ state, system: mid })
		const order: Command = { kind: "move-fleet", empire: 0, fleet: fleet.id, stops: [far] }

		const peaceful = FLEETS.plan({ state, fleet, stops: [far] })!
		expect(peaceful.some((step) => step.stop && step.system !== far)).toBe(false)

		COMBAT.setHostile({ state, a: 0, b: 1, hostile: true })
		expect(COMMANDS.apply({ state, command: order })).toEqual({ accepted: true })
		for (let day = 0; day < 2000 && fleet.system !== mid; day++) FLEETS.day({ state })
		expect(fleet.system).toBe(mid)
		expect(fleet.route).toEqual([])
		expect(fleet.pin).toBe(path[1])

		const forward = FLEETS.plan({ state, fleet, stops: [far] })!
		expect(forward[0]!.system).toBe(path[1])
		const outbound = FLEETS.plan({ state, fleet, stops: [path[3]!] })!
		expect(outbound[0]!.system).toBe(path[1])

		const jumper = spawnShips({ state, empire: 0, system: mid, kind: "corvette", count: 1 })
		jumper.pin = path[1]!
		const near = systemWithin({ state, from: mid, min: 20, max: FTL.JUMP_RANGE })
		expect(COMMANDS.validate({ state, command: { kind: "jump", empire: 0, fleet: jumper.id, system: near } })).toEqual({
			accepted: false,
			reason: "inhibited",
		})

		state.territory.outposts.find((outpost) => outpost.system === mid)!.hp = 0
		const freed = FLEETS.plan({ state, fleet, stops: [far] })!
		expect(freed[0]!.system).not.toBe(path[1])
		expect(freed[freed.length - 1]!.system).toBe(far)
		expect(COMMANDS.apply({ state, command: order })).toEqual({ accepted: true })
		expect(fleet.pin).toBe(FLEETS.NO_PIN)
	})

	it("lets a jump land inside an inhibited system without being held", () => {
		const state = equipped()
		const home = state.galaxy.homes[0]!
		const near = systemWithin({ state, from: home, min: 30, max: FTL.JUMP_RANGE })
		const fleet = spawnShips({ state, empire: 0, system: home, kind: "corvette", count: 1 })
		fortify({ state, system: near })
		COMBAT.setHostile({ state, a: 0, b: 1, hostile: true })
		expect(FTL.inhibits({ state, system: near, empire: 0 })).toBe(true)
		COMMANDS.apply({ state, command: { kind: "jump", empire: 0, fleet: fleet.id, system: near } })
		for (let day = 0; day < FTL.JUMP_WINDUP_DAYS; day++) FTL.day({ state })
		expect(fleet.system).toBe(near)
		expect(fleet.pin).toBe(FLEETS.NO_PIN)
	})

	it("treats a fleet as bold when its power covers the defender's divided by the bravery", () => {
		expect(FTL.bold({ own: 304, defender: 100 })).toBe(true)
		expect(FTL.bold({ own: 303, defender: 100 })).toBe(false)
	})
})
