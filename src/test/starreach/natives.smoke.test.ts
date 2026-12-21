import { beforeAll, describe, expect, it } from "vitest"
import { NATIVE_AWARENESS } from "@/model/starreach/actors/primitives/awareness"
import { NATIVE_SITUATIONS } from "@/model/starreach/actors/primitives/situations"
import { PRIMITIVES } from "@/model/starreach/actors/primitives"
import type { Primitive } from "@/model/starreach/actors/types"
import { COLONIZATION } from "@/model/starreach/territory/colonization"
import { ARMIES } from "@/model/starreach/armies"
import { ROSTER } from "@/model/starreach/armies/roster"
import { COMMANDS } from "@/model/starreach/commands"
import { PERSONALITY } from "@/model/starreach/diplomacy/relations/personality"
import { FLEETS } from "@/model/starreach/fleets"
import { SHIPS } from "@/model/starreach/fleets/ships"
import { STARREACH_GENERATION } from "@/model/starreach/generation"
import { MODIFIERS } from "@/model/starreach/modifiers"
import type { GameState } from "@/model/starreach/state/types"
import { TABLES } from "@/model/starreach/tables"
import { OUTPOSTS } from "@/model/starreach/territory/outposts"
import { REGISTRY } from "@/model/starreach/tick/registry"
import { TICK } from "@/model/starreach/tick"
import { defaultEmpire } from "@/test/starreach/economy-fixture"
import { installQuiet } from "@/test/starreach/fleets-fixture"

const NATIVES = TABLES.natives()
const C = NATIVES.constants[0]
const FLIGHT_DAYS = 60
const LAST_AGE = NATIVES.ages.length - 1
const MONTH_DAYS = 30
let base: GameState

function fresh(): GameState {
	return structuredClone(base)
}

function regular(state: GameState): number {
	return defaultEmpire({ state, kind: "regular" })
}

function personalityWith(behaviour: string): string {
	return TABLES.diplomacy().personalities.find((row) => row.behaviours.includes(behaviour))!.id
}

function own({ state, empire, kind }: { state: GameState; empire: number; kind: Primitive["kind"] }): Primitive {
	const native = state.actors.primitives.find((entry) => entry.kind === kind && entry.status === "native" && state.galaxy.systemOwner[entry.system] === -1)!
	OUTPOSTS.claim({ state, empire, system: native.system })
	return native
}

function ship(state: GameState, empire: number, system: number): number {
	const found = SHIPS.create({ state, empire, kind: "construction", design: SHIPS.NO_DESIGN })
	return FLEETS.spawn({ state, empire, system, role: "construction", ships: [found] }).id
}

function months(state: GameState, count: number): void {
	for (let i = 0; i < count; i++) PRIMITIVES.month({ state })
}

beforeAll(() => {
	REGISTRY.installAll()
	base = STARREACH_GENERATION.create({ seed: "actors-a", shape: "spiral_2", eras: { midGameStart: 0, endGameStart: 6 } })
}, 120_000)

describe("native placement", () => {
	it("draws ages from the file tables and places one Deneb system", () => {
		const state = fresh()
		const natives = state.actors.primitives.filter((entry) => entry.kind === "pre-ftl")
		expect(natives.length).toBeGreaterThan(0)
		for (const native of natives) {
			expect(native.age).toBeGreaterThanOrEqual(0)
			expect(native.age).toBeLessThanOrEqual(LAST_AGE)
			expect(native.pops).toBe(NATIVES.ages[native.age]!.pops)
			expect(state.galaxy.systemOwner[native.system]).toBe(-1)
		}
		expect(natives.filter((entry) => entry.template === "pre-ftl-deneb-system")).toHaveLength(1)
		expect(state.actors.primitives.filter((entry) => entry.kind === "pre-sapient").every((entry) => entry.pops === 300)).toBe(true)
	})

	it("keeps native worlds out of the colonization candidates", () => {
		const state = fresh()
		const empire = regular(state)
		const native = own({ state, empire, kind: "pre-ftl" })
		expect(COLONIZATION.candidates({ state, empire }).some((candidate) => candidate.body === native.body)).toBe(false)
	})
})

describe("native progress", () => {
	it("advances an age and its pops when the situation completes", () => {
		const state = fresh()
		const native = state.actors.primitives.find((entry) => entry.kind === "pre-ftl" && entry.age === 0 && state.galaxy.systemOwner[entry.system] === -1) ?? state.actors.primitives.find((entry) => entry.kind === "pre-ftl")!
		native.age = 0
		native.pops = 400
		native.progress = C.stageEnd - 0.1
		native.awareness = 0
		PRIMITIVES.month({ state })
		expect(native.age).toBe(1)
		expect(native.pops).toBe(400 + NATIVES.ages[1]!.growth * C.popGroupSize)
		expect(native.progress).toBe(0)
	})

	it("reads the 1 / 2 / 4 rates and the 0.5 / 1 / 1.5 / 2 awareness adds from the files", () => {
		expect(NATIVES.ages.map((age) => age.rate)).toEqual([1, 1, 1, 1, 2, 2, 2, 2, 4, 4])
		expect([0, 10, 40, 80, 100].map((awareness) => NATIVE_AWARENESS.progressAdd({ awareness }))).toEqual([0, C.awarenessLow, C.awarenessPartial, C.awarenessHigh, C.awarenessFull])
	})

	it("fires the gatekeeper at about 5 % breakthrough and 5 % setback over 5000 months", () => {
		const state = fresh()
		const native = state.actors.primitives.find((entry) => entry.kind === "pre-ftl")!
		native.age = 0
		let idle = 0
		let breakthroughs = 0
		let setbacks = 0
		for (let month = 0; month < 5000; month++) {
			native.progress = 500
			native.awareness = 0
			const wasIdle = native.modifier === "none"
			PRIMITIVES.month({ state })
			if (!wasIdle) continue
			idle += 1
			if (native.modifier === "breakthrough") breakthroughs += 1
			if (native.modifier === "setback") setbacks += 1
		}
		expect(breakthroughs / idle).toBeGreaterThan(0.05 * 0.8)
		expect(breakthroughs / idle).toBeLessThan(0.05 * 1.2)
		expect(setbacks / idle).toBeGreaterThan(0.05 * 0.8)
		expect(setbacks / idle).toBeLessThan(0.05 * 1.2)
	})

	it("becomes an empire when an early space civilisation completes and nobody owns the system", () => {
		const state = fresh()
		const native = state.actors.primitives.find((entry) => entry.kind === "pre-ftl" && state.galaxy.systemOwner[entry.system] === -1)!
		const before = state.galaxy.homes.length
		native.age = LAST_AGE
		native.progress = C.stageEnd - 0.1
		PRIMITIVES.month({ state })
		expect(native.status).toBe("empire")
		expect(state.galaxy.homes.length).toBe(before + 1)
		expect(state.galaxy.systemOwner[native.system]).toBe(native.owner)
		expect(state.colonies.some((colony) => colony.body === native.body && colony.empire === native.owner)).toBe(true)
	}, 60_000)
})

describe("awareness", () => {
	it("gains by era chance and decays above ten", () => {
		const state = fresh()
		const native = state.actors.primitives.find((entry) => entry.kind === "pre-ftl")!
		native.age = LAST_AGE
		let gained = 0
		for (let i = 0; i < 2000; i++) {
			native.awareness = 0
			NATIVE_AWARENESS.gain({ state, native, amount: 1 })
			gained += native.awareness
		}
		expect(gained / 2000).toBeGreaterThan(C.gainPerEra.modern! * 0.9)
		expect(gained / 2000).toBeLessThan(C.gainPerEra.modern! * 1.1)
		native.age = 0
		native.awareness = 50
		let steps = 0
		for (let i = 0; i < 4000; i++) {
			const was = native.awareness
			NATIVE_AWARENESS.month({ state })
			if (native.awareness < was) steps += 1
			native.awareness = 50
		}
		expect(steps / 4000).toBeGreaterThan(C.decayPerEra.ancient! * 0.9)
	})
})

describe("observation posts", () => {
	it("are built by a construction ship and then yield 8 x 0.5 society and cost 1 energy", () => {
		const state = fresh()
		const empire = regular(state)
		const native = own({ state, empire, kind: "pre-ftl" })
		const fleet = ship(state, empire, native.system)
		state.stockpiles[empire]!.resources.minerals = 1000
		const command = { kind: "build-observation-post", empire, ship: fleet, primitive: native.id, mission: "passive-observation" } as const
		expect(COMMANDS.apply({ state, command }).accepted).toBe(true)
		installQuiet({ sources: [] })
		TICK.advance({ state, days: 150 + FLIGHT_DAYS })
		REGISTRY.installAll()
		expect(native.posts.map((post) => post.empire)).toContain(empire)
		const stock = state.stockpiles[empire]!.resources
		const society = stock.society
		const energy = stock.energy
		const post = native.posts.find((entry) => entry.empire === empire)!
		post.insight = 0
		months(state, 1)
		expect(stock.society - society).toBeCloseTo(8 * C.spyNetworkBase)
		expect(energy - stock.energy).toBe(C.stationUpkeepEnergy)
		expect(post.insight).toBe(0.5)
	}, 120_000)

	it("grant an insight tech when 100 insight accumulates", () => {
		const state = fresh()
		const empire = regular(state)
		const native = own({ state, empire, kind: "pre-ftl" })
		native.awareness = 0
		native.posts.push({ empire, mission: "passive-observation", months: 0, insight: 99.75 })
		months(state, 1)
		expect(native.posts[0]!.insight).toBeCloseTo(0.25)
		expect(Object.keys(state.research[empire]!.banked).length).toBeGreaterThan(0)
	})

	it("reject specimen collection below active interference", () => {
		const state = fresh()
		const empire = regular(state)
		PERSONALITY.assign({ state, empire, id: "fallback" })
		const native = own({ state, empire, kind: "pre-ftl" })
		state.stockpiles[empire]!.resources.minerals = 1000
		const result = COMMANDS.validate({ state, command: { kind: "build-observation-post", empire, ship: ship(state, empire, native.system), primitive: native.id, mission: "specimen-collection" } })
		expect(result).toEqual({ accepted: false, reason: "interference-too-low" })
	})
})

describe("uplift", () => {
	it("costs 3000 society research, pays 50 influence and founds a colony of the new species", () => {
		const state = fresh()
		const empire = regular(state)
		const native = own({ state, empire, kind: "pre-sapient" })
		const command = { kind: "uplift-primitive", empire, primitive: native.id } as const
		expect(COMMANDS.validate({ state, command })).toEqual({ accepted: false, reason: "missing-tech" })
		state.techs[empire]!.push("epigenetic-triggers")
		state.research[empire]!.areas.society.progress = C.upliftCost
		state.stockpiles[empire]!.resources.influence = 0
		expect(COMMANDS.apply({ state, command }).accepted).toBe(true)
		expect(state.research[empire]!.areas.society.progress).toBe(0)
		expect(state.stockpiles[empire]!.resources.influence).toBe(C.upliftInfluence)
		expect(native.status).toBe("uplifted")
		const colony = state.colonies.find((entry) => entry.body === native.body)!
		expect(colony.empire).toBe(empire)
		expect(state.species[colony.groups[0]!.speciesId]!.name).toBe(native.species.name)
	})
})

describe("integration and invasion", () => {
	it("integrates an early space native through a post under active interference", () => {
		const state = fresh()
		const empire = regular(state)
		const native = own({ state, empire, kind: "pre-ftl" })
		native.age = LAST_AGE
		native.posts.push({ empire, mission: "passive-observation", months: 0, insight: 0 })
		const speciesBefore = state.species.length
		const command = { kind: "integrate-primitive", empire, primitive: native.id } as const
		PERSONALITY.assign({ state, empire, id: "fallback" })
		expect(COMMANDS.validate({ state, command })).toEqual({ accepted: false, reason: "interference-too-low" })
		PERSONALITY.assign({ state, empire, id: personalityWith("infiltrator") })
		expect(COMMANDS.apply({ state, command }).accepted).toBe(true)
		expect(native.status).toBe("integrated")
		expect(state.species.length).toBe(speciesBefore + 1)
		expect(state.colonies.some((colony) => colony.body === native.body && colony.empire === empire)).toBe(true)
	})

	it("invades with armies, sets awareness to 100 and souring contacts", () => {
		const state = fresh()
		const empire = regular(state)
		PERSONALITY.assign({ state, empire, id: personalityWith("dominator") })
		const native = own({ state, empire, kind: "pre-ftl" })
		native.age = 0
		native.pops = 400
		const ships = Array.from({ length: 6 }, () => SHIPS.create({ state, empire, kind: "transport", design: SHIPS.NO_DESIGN }))
		const fleet = FLEETS.spawn({ state, empire, system: native.system, role: "transport", ships })
		const mods = MODIFIERS.of({ state, scope: { kind: "empire", empire } })
		for (const entry of ships) ROSTER.create({ state, empire, kind: "assault", place: "transport", colony: ROSTER.NO_COLONY, ship: entry.id, landingLeft: 0, mods })
		expect(ARMIES.carried({ state, fleet: fleet.id })).toHaveLength(6)
		expect(COMMANDS.apply({ state, command: { kind: "invade-primitive", empire, fleet: fleet.id, primitive: native.id } }).accepted).toBe(true)
		expect(native.awareness).toBe(C.awarenessMax)
		expect(native.status).toBe("invaded")
		const colony = state.colonies.find((entry) => entry.body === native.body)!
		expect(colony.groups.reduce((total, group) => total + group.count, 0)).toBe(400 * (1 - C.nativeLossShare))
	})

	it("fails an invasion that cannot beat the native army", () => {
		const state = fresh()
		const empire = regular(state)
		PERSONALITY.assign({ state, empire, id: personalityWith("dominator") })
		const native = own({ state, empire, kind: "pre-ftl" })
		native.age = LAST_AGE
		native.pops = 2800
		const ships = [SHIPS.create({ state, empire, kind: "transport", design: SHIPS.NO_DESIGN })]
		const fleet = FLEETS.spawn({ state, empire, system: native.system, role: "transport", ships })
		ROSTER.create({ state, empire, kind: "assault", place: "transport", colony: ROSTER.NO_COLONY, ship: ships[0]!.id, landingLeft: 0, mods: MODIFIERS.of({ state, scope: { kind: "empire", empire } }) })
		COMMANDS.apply({ state, command: { kind: "invade-primitive", empire, fleet: fleet.id, primitive: native.id } })
		expect(native.status).toBe("native")
		expect(ARMIES.carried({ state, fleet: fleet.id })).toHaveLength(0)
	})
})

describe("pre-FTL situations", () => {
	it("completes the new world order situation in 50 months and disarms the natives", () => {
		const state = fresh()
		const empire = regular(state)
		const native = own({ state, empire, kind: "pre-ftl" })
		native.age = 3
		native.posts.push({ empire, mission: "passive-observation", months: 0, insight: 0 })
		expect(NATIVE_SITUATIONS.start({ state, native, empire, type: "pre-ftl-nwo" })).toBe(true)
		months(state, 49)
		expect(native.situations).toHaveLength(1)
		months(state, 1)
		expect(native.situations).toHaveLength(0)
		expect(native.disarmed).toBe(true)
		expect(native.posts[0]!.insight).toBeGreaterThanOrEqual(1)
	})

	it("starts at most one situation per native and only with a chosen approach that exists", () => {
		const state = fresh()
		const empire = regular(state)
		const native = own({ state, empire, kind: "pre-ftl" })
		expect(NATIVE_SITUATIONS.start({ state, native, empire, type: "pre-ftl-plague" })).toBe(true)
		expect(NATIVE_SITUATIONS.start({ state, native, empire, type: "pre-ftl-singularity" })).toBe(false)
		expect(NATIVE_SITUATIONS.choose({ native, type: "pre-ftl-plague", approach: "promote-disease" })).toBe(true)
		expect(NATIVE_SITUATIONS.choose({ native, type: "pre-ftl-plague", approach: "nope" })).toBe(false)
	})
})

describe("month cadence", () => {
	it("runs through the registered tick", () => {
		const state = fresh()
		const before = state.actors.primitives.map((native) => native.progress)
		TICK.advance({ state, days: MONTH_DAYS * 2 })
		expect(state.actors.primitives.some((native, index) => native.progress !== before[index])).toBe(true)
	}, 60_000)
})
