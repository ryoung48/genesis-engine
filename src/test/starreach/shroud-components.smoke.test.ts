import { afterAll, describe, expect, it } from "vitest"
import { GALACTIC_FLAGS } from "@/model/starreach/diplomacy/community/flags"
import { BODIES } from "@/model/starreach/generation/bodies"
import { COMMANDS } from "@/model/starreach/commands"
import { COMPONENTS } from "@/model/starreach/designs/components"
import { CONDITIONS } from "@/model/starreach/conditions"
import { FLAGS } from "@/model/starreach/flags"
import { MODIFIERS } from "@/model/starreach/modifiers"
import { SHROUD } from "@/model/starreach/shroud"
import { AURA_GOVERNORS } from "@/model/starreach/shroud/auras/governors"
import { SHROUD_CYCLE } from "@/model/starreach/shroud/cycle"
import { SHROUD_DELVE } from "@/model/starreach/shroud/delve"
import { TABLES } from "@/model/starreach/tables"
import type { GameState } from "@/model/starreach/state/types"
import { resetRegistry } from "@/test/starreach/economy-fixture"
import { quietGame } from "@/test/starreach/fleets-fixture"

let EMPIRE = 0

function cycle(): GameState {
	const state = quietGame({ seed: "shroud-components-1", sources: [] })
	EMPIRE = state.empireTypes.findIndex((type) => type.kind === "regular")
	const held = state.shroud[EMPIRE]!
	held.accessed = true
	held.breached = true
	held.patron = "eater"
	held.contacts = { eater: "completed", cradle: "completed", animator: "completed" }
	SHROUD_CYCLE.offered({ state, empire: EMPIRE })
	state.stockpiles[EMPIRE]!.resources.energy = 100000
	return state
}

function activate(state: GameState, accord: string): boolean {
	return COMMANDS.apply({ state, command: { kind: "activate-accord", empire: EMPIRE, patron: "end-of-the-cycle", accord } }).accepted
}

afterAll(resetRegistry)

describe("starreach psionic components", () => {
	it("extracts the psionic weapons, craft, shield, computers and jump drive behind their techs", () => {
		const ships = TABLES.ships()
		const by = (id: string) => ships.weapons.find((row) => row.id === id)!
		expect(by("psionic-lightning-large-1").prerequisites).toEqual(["psionic-lightning"])
		expect(by("psionic-disruptor-small-1").size).toBe("small")
		expect(by("zro-launcher-1").size).toBe("launcher")
		expect(by("zro-launcher-1").cost["void-ore"]).toBeGreaterThan(0)
		expect(ships.craft.find((row) => row.id === "psionic-bombers")!.prerequisites).toEqual(["psionic-bombers"])
		expect(ships.utilities.find((row) => row.id === "shield-large-6")!.prerequisites).toEqual(["psionic-shield"])
		expect(ships.utilities.find((row) => row.id === "psi-jump-drive-1")!.jumpRange).toBe(0.5)
		expect(ships.computers.filter((row) => row.id.endsWith("-precognitive")).length).toBeGreaterThan(0)
		for (const tech of ["psionic-lightning", "psionic-disruptor", "zro-launcher", "psionic-bombers", "psionic-shield", "precognition-interface", "psi-jump-drive-1", "materiality-engine"]) expect(TABLES.technology().techs.some((row) => row.id === tech)).toBe(true)
	})

	it("a tech opens its component only while the zro cost is supplied", () => {
		const state = quietGame({ seed: "shroud-components-2", sources: [] })
		const empire = state.empireTypes.findIndex((type) => type.kind === "regular")
		state.techs[empire]!.push("zro-launcher")
		state.stockpiles[empire]!.resources["void-ore"] = 0
		state.stockpiles[empire]!.net["void-ore"] = 0
		expect(COMPONENTS.available({ state, empire }).weapons.some((row) => row.id === "zro-launcher-1")).toBe(false)
		state.stockpiles[empire]!.resources["void-ore"] = 100
		expect(COMPONENTS.available({ state, empire }).weapons.some((row) => row.id === "zro-launcher-1")).toBe(true)
	})

	it("the component delve events are pooled and weigh in the failed-delve counter", () => {
		const events = TABLES.shroud().delve.events
		for (const id of ["3100", "3105", "3110", "3115"]) expect(TABLES.shroud().delve.pool.some((entry) => entry.event === id)).toBe(true)
		const row = events.find((event) => event.id === "3100")!
		const state = quietGame({ seed: "shroud-components-3", sources: [] })
		const empire = state.empireTypes.findIndex((type) => type.kind === "regular")
		FLAGS.add({ state, empire, flag: "non_component_delve_count", amount: 5 })
		const context = CONDITIONS.empire({ flags: FLAGS.of({ state, empire }) })
		expect(CONDITIONS.weight({ weight: row.weight, context })).toBeCloseTo(2, 5)
		expect(SHROUD_DELVE.EVENTS.has("3100")).toBe(true)
	})

	it("creation spawns a gaia world with its colony, fractalization counts and grants, distortion widens the jump range", () => {
		const state = cycle()
		const colonies = state.colonies.length
		const bodies = state.worlds.bodies.count
		expect(activate(state, "creation")).toBe(true)
		expect(state.colonies.length).toBe(colonies + 1)
		expect(state.worlds.bodies.count).toBe(bodies + 1)
		expect(state.techs[EMPIRE]).toContain("precognition-interface")
		const situation = state.situations.active.find((entry) => entry.type === "end-of-the-cycle")!
		situation.progress = TABLES.shroud().constants[0].cycleStage3End
		SHROUD.scriptedRule({ state, empire: EMPIRE, name: "update_eotc_accords" })
		expect(activate(state, "fractalization")).toBe(true)
		expect(FLAGS.value({ state, empire: EMPIRE, flag: "fractalization_accord_activation" })).toBe(1)
		expect(state.techs[EMPIRE]).toContain("psionic-shield")
		MODIFIERS.invalidate()
		const before = (MODIFIERS.of({ state, scope: { kind: "empire", empire: EMPIRE } }) as Record<string, number | undefined>)["jumpdrive-range"] ?? 0
		expect(activate(state, "distortion")).toBe(true)
		MODIFIERS.invalidate()
		const after = (MODIFIERS.of({ state, scope: { kind: "empire", empire: EMPIRE } }) as Record<string, number | undefined>)["jumpdrive-range"] ?? 0
		expect(after - before).toBeCloseTo(1, 5)
		expect(state.techs[EMPIRE]).toContain("psi-jump-drive-1")
	})
})

describe("starreach shroud accords on the world", () => {
	function held(seed: string, patron: string, accord: string): { state: GameState; empire: number } {
		const state = quietGame({ seed, sources: [] })
		const empire = state.empireTypes.findIndex((type) => type.kind === "regular")
		const entry = state.shroud[empire]!
		entry.accessed = true
		entry.breached = true
		entry.patron = patron
		entry.accords[accord] = 0
		state.stockpiles[empire]!.resources["void-ore"] = 1000
		return { state, empire }
	}

	it("transformation turns an empty uninhabitable planet inside the border into a gaia world of the file's size", () => {
		const { state, empire } = held("shroud-components-5", "composer", "transformation")
		const home = state.galaxy.homes[empire]!
		const body = BODIES.ofSystem({ state, system: home }).find((id) => !BODIES.isStar({ state, body: id }) && !state.colonies.some((colony) => colony.body === id))!
		state.worlds.bodies.classId[body] = "barren"
		const command = { kind: "activate-accord", empire, patron: "composer", accord: "transformation" } as const
		const gaia = TABLES.auras().constants[0].gaiaClass
		const turned = () => BODIES.ofSystem({ state, system: home }).filter((id) => state.worlds.bodies.classId[id] === gaia)
		const before = turned().length
		expect(COMMANDS.apply({ state, command }).accepted).toBe(true)
		const after = turned()
		expect(after.length).toBe(before + 1)
		expect(after.some((id) => state.worlds.bodies.size[id] === TABLES.auras().constants[0].gaiaSize)).toBe(true)
	})

	it("hindsight needs a colony in an own aura and turns the smallest one into a relic world", () => {
		const { state, empire } = held("shroud-components-6", "whisperers", "hindsight")
		const command = { kind: "activate-accord", empire, patron: "whisperers", accord: "hindsight" } as const
		expect(COMMANDS.validate({ state, command }).accepted).toBe(false)
		const colony = state.colonies.find((entry) => entry.empire === empire)!
		state.auras.systems[colony.system] = { owner: empire, type: "whisperers", intensity: 5000, level: 2, born: 0, surgeUntil: -1, clashing: [], winning: [] }
		expect(COMMANDS.apply({ state, command }).accepted).toBe(true)
		expect(state.worlds.bodies.classId[colony.body]).toBe(TABLES.auras().constants[0].relicClass)
	})

	it("intensification disables the seals for the file's years and starts its own cooldown", () => {
		const state = cycle()
		const situation = state.situations.active.find((entry) => entry.type === "end-of-the-cycle")!
		situation.progress = TABLES.shroud().constants[0].cycleStage3End
		SHROUD.scriptedRule({ state, empire: EMPIRE, name: "update_eotc_accords" })
		expect(activate(state, "intensification")).toBe(true)
		expect(GALACTIC_FLAGS.has({ state, flag: TABLES.auras().constants[0].sealDisabledFlag })).toBe(true)
		expect(state.techs[EMPIRE]).toContain("psionic-lightning")
		state.stockpiles[EMPIRE]!.resources.energy = 100000
		expect(activate(state, "intensification")).toBe(false)
	})
})

describe("starreach aura intensity from psionic leaders", () => {
	it("a psionic sector governor adds its level, and half of it again as sector leader", () => {
		const state = quietGame({ seed: "shroud-components-4", sources: [] })
		const empire = state.empireTypes.findIndex((type) => type.kind === "regular")
		const sector = state.sectors.list.find((entry) => entry.empire === empire && entry.systems.length > 0)!
		const system = sector.systems[0]!
		const leader = state.leaders[empire]!.roster.find((entry) => !entry.isRuler)!
		leader.assignment = { kind: "sector", id: sector.id }
		leader.level = 3
		leader.traits = []
		expect(AURA_GOVERNORS.governors({ state, system, owner: empire })).toBe(0)
		leader.traits = ["psionic"]
		expect(AURA_GOVERNORS.governors({ state, system, owner: empire })).toBe(3)
		expect(AURA_GOVERNORS.sectorLeader({ state, system, owner: empire })).toBe(1.5)
		expect(AURA_GOVERNORS.governors({ state, system, owner: empire + 1 })).toBe(0)
	})
})
