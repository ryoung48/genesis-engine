import { beforeAll, describe, expect, it } from "vitest"
import { REGISTRY } from "@/model/starreach/tick/registry"
import { STARREACH_GENERATION } from "@/model/starreach/generation"
import { BODIES } from "@/model/starreach/generation/bodies"
import { FLAGS } from "@/model/starreach/flags"
import { INFERNALS } from "@/model/starreach/infernals"
import { SECTOR_RECORDS } from "@/model/starreach/sectors/records"
import { SITUATION } from "@/model/starreach/situations"
import type { GameState } from "@/model/starreach/state/types"
import { TABLES } from "@/model/starreach/tables"
import { TICK } from "@/model/starreach/tick"

const ORIGINAL = new Map(TABLES.origins().origins.map((row) => [row.id, row.weight]))
const REGULAR = TABLES.galaxySize().scenario[0].numEmpireDefault
const TYPE = "situation-red-giant-expansion"
let state: GameState
let empire: number
let system: number

function situationOf(target: GameState) {
	return target.situations.active.find((entry) => entry.type === TYPE && entry.empire === empire)
}

function starOf(target: GameState): number {
	return BODIES.ofSystem({ state: target, system }).find((body) => target.worlds.bodies.primaryStar[body] === 1)!
}

function classCount(target: GameState, classId: string): number {
	return BODIES.ofSystem({ state: target, system }).filter((body) => target.worlds.bodies.classId[body] === classId).length
}

function homePops(target: GameState): number {
	return target.colonies.filter((colony) => colony.system === system).reduce((sum, colony) => sum + colony.groups.reduce((total, group) => total + group.count, 0), 0)
}

function modifiersOf(target: GameState): string[][] {
	return target.colonies.filter((colony) => colony.system === system).map((colony) => SECTOR_RECORDS.ofColony({ state: target, colony: colony.id })!.modifiers.map((entry) => entry.id))
}

function jump(target: GameState, progress: number): void {
	situationOf(target)!.progress = progress
}

beforeAll(() => {
	REGISTRY.installAll()
	for (const row of TABLES.origins().origins) row.weight = row.id === "red-giant" ? { base: 1e9, modifiers: [] } : ORIGINAL.get(row.id)!
	state = STARREACH_GENERATION.create({ seed: "m43-a", shape: "spiral_2" })
	empire = state.empireTypes.slice(0, REGULAR).findIndex((type) => type.origin === "red-giant")
	system = state.galaxy.homes[empire]!
}, 300_000)

describe("red giant start", () => {
	it("puts the unstable deposit on the star and the ore deposits on the two inner planets", () => {
		const { deposits } = state.worlds.deposits
		expect(deposits[starOf(state)]).toEqual(["red-giant-unstable"])
		const shattered = BODIES.ofSystem({ state, system }).find((body) => state.worlds.bodies.classId[body] === "shattered")!
		const broken = BODIES.ofSystem({ state, system }).find((body) => state.worlds.bodies.classId[body] === "broken")!
		expect(deposits[shattered]).toContain("minerals-10")
		expect(deposits[broken]).toContain("alloys-5")
		expect(FLAGS.value({ state, empire, flag: "red_giant_unstable" })).toBe(1)
		expect(INFERNALS.unstable({ state, system })).toBe(true)
	})
	it("grows the star by progress / 15 on top of 50 each month", () => {
		TICK.advance({ state, days: 200 })
		const situation = situationOf(state)!
		expect(state.worlds.bodies.size[starOf(state)]).toBeCloseTo(50 + situation.progress / 15, 6)
		expect(state.worlds.bodies.size[starOf(state)]).toBeGreaterThan(50)
	}, 300_000)
})

describe("inner planets", () => {
	it("removes the shattered planet one day after stage 3 and the broken one five days after stage 4", () => {
		expect(classCount(state, "shattered")).toBe(1)
		jump(state, 650)
		TICK.advance({ state, days: 60 })
		expect(classCount(state, "shattered")).toBe(0)
		expect(classCount(state, "broken")).toBe(1)
		jump(state, 950)
		TICK.advance({ state, days: 60 })
		expect(classCount(state, "broken")).toBe(0)
		const removed = BODIES.ofSystem({ state, system }).filter((body) => state.worlds.bodies.classId[body] === "removed")
		expect(removed).toHaveLength(2)
		for (const body of removed) expect(state.worlds.deposits.deposits[body]).toEqual([])
	}, 300_000)
})

describe("the star shrinks again", () => {
	it("ends the stage modifiers, adds the calmed modifier and spawns the asteroids of the stages reached", () => {
		const copy = structuredClone(state)
		for (const stage of [2, 3, 4]) expect(FLAGS.value({ state: copy, empire, flag: `red_giant_reached_stage_${stage}` })).toBe(1)
		const rows = TABLES.situations().events.find((row) => row.id === "infernals.60")!
		expect(rows.after.some((op) => op.name.startsWith("world:spawn-planet"))).toBe(true)
		const before = classCount(copy, "asteroid")
		SITUATION.run({ state: copy, ops: [{ ...rows.immediate[0]!, op: "spawn-event", name: "infernals.60", days: 0 }], empire, scale: 1, handlers: SITUATION.handlers({}) })
		expect(modifiersOf(copy).flat().some((id) => id === "red-giant-stage-1")).toBe(false)
		expect(modifiersOf(copy).every((ids) => ids.includes("red-giant-calmed-mod"))).toBe(true)
		expect(classCount(copy, "asteroid") - before).toBe(3)
		expect(FLAGS.value({ state: copy, empire, flag: "red_giant_unstable" })).toBe(0)
		expect(INFERNALS.unstable({ state: copy, system })).toBe(false)
	}, 300_000)
})

describe("the explosion", () => {
	it("kills a fifth of the pops, swaps the star deposit, spawns the asteroids, turns the star into an F star and mitigates later", () => {
		const pops = homePops(state)
		const asteroids = classCount(state, "asteroid")
		const sunSize = state.worlds.bodies.size[starOf(state)]!
		jump(state, 1499)
		TICK.advance({ state, days: 30 })
		expect(situationOf(state)).toBeUndefined()
		expect(state.situations.records.at(-1)!.outcome).toBe("complete")
		expect(state.worlds.deposits.deposits[starOf(state)]).toEqual(["red-giant-dm"])
		expect(FLAGS.value({ state, empire, flag: "red_giant_unstable" })).toBe(0)
		expect(classCount(state, "asteroid") - asteroids).toBe(11)
		expect(homePops(state) / pops).toBeLessThan(0.9)
		expect(homePops(state) / pops).toBeGreaterThan(0.7)
		expect(modifiersOf(state).every((ids) => ids.includes("red-giant-exploded") && !ids.includes("red-giant-stage-5"))).toBe(true)
		expect(state.worlds.systems.starClass[system]).toBe("red-giant")
		const detail = state.situations.later.filter((entry) => entry.event === "infernals.51" || entry.event === "infernals.9000")
		expect(detail.map((entry) => entry.event).sort()).toEqual(["infernals.51", "infernals.9000"])
		expect(sunSize).toBeGreaterThan(50)
		TICK.advance({ state, days: 90 })
		expect(state.worlds.systems.starClass[system]).toBe("f")
		expect(state.worlds.bodies.classId[starOf(state)]).toBe("star-f")
		expect(state.worlds.bodies.size[starOf(state)]).toBe(20)
		TICK.advance({ state, days: 720 })
		expect(modifiersOf(state).every((ids) => ids.includes("red-giant-exploded-mitigated") && !ids.includes("red-giant-exploded"))).toBe(true)
	}, 600_000)
})
