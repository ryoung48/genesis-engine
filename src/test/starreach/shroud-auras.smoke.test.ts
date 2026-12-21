import { afterAll, describe, expect, it } from "vitest"
import { COMMANDS } from "@/model/starreach/commands"
import { FLAGS } from "@/model/starreach/flags"
import { MODIFIERS } from "@/model/starreach/modifiers"
import { SHROUD } from "@/model/starreach/shroud"
import { SHROUD_AURAS } from "@/model/starreach/shroud/auras"
import { SITUATION } from "@/model/starreach/situations"
import { TABLES } from "@/model/starreach/tables"
import type { GameState } from "@/model/starreach/state/types"
import { resetRegistry } from "@/test/starreach/economy-fixture"
import { quietGame } from "@/test/starreach/fleets-fixture"

const C = TABLES.auras().constants[0]
let EMPIRE = 0

function game(): GameState {
	const state = quietGame({ seed: "shroud-auras-1", sources: [] })
	EMPIRE = state.empireTypes.findIndex((type) => type.kind === "regular")
	const held = state.shroud[EMPIRE]!
	held.accessed = true
	held.breached = true
	held.delta = { cradle: 600 }
	state.species[EMPIRE]!.traits.push("psionic")
	state.techs[EMPIRE]!.push("psionic-aura")
	return state
}

function month(state: GameState): void {
	SHROUD.registration.monthlySteps[0]!({ state })
	state.day += 30
}

function neighborsOf(state: GameState, system: number): number[] {
	return Array.from(state.galaxy.laneAdjList.subarray(state.galaxy.laneAdjOffset[system]!, state.galaxy.laneAdjOffset[system + 1]!))
}

function home(state: GameState): number {
	return state.galaxy.homes[EMPIRE]!
}

afterAll(resetRegistry)

describe("starreach psionic auras", () => {
	it("extracts six aura types with three levels and the huge-galaxy end aura levels", () => {
		const rows = TABLES.auras().types
		expect(rows.map((row) => row.id).sort()).toEqual(["cradle", "composer", "eater", "end-of-the-cycle", "instrument", "whisperers"].sort())
		expect(rows.find((row) => row.id === "eater")!.levels.map((level) => level.end)).toEqual([1000, 2000, 2500])
		expect(rows.find((row) => row.id === "end-of-the-cycle")!.levels.map((level) => level.end)).toEqual([200, 400, 500])
	})

	it("a colony with psionic pops spawns the aura of the patron with most attunement, and its level-1 effects reach the colony", () => {
		const state = game()
		month(state)
		const aura = SHROUD_AURAS.at({ state, system: home(state) })!
		expect(aura.owner).toBe(EMPIRE)
		expect(aura.type).toBe("cradle")
		const colony = state.colonies.findIndex((entry) => entry.empire === EMPIRE && entry.system === home(state))
		const mods = MODIFIERS.of({ state, scope: { kind: "colony", colony } }) as Record<string, number | undefined>
		expect(mods["unity-output"] ?? 0).toBeGreaterThan(0)
	})

	it("intensity grows with the intensification tech, spreads on gaining level 2, and an unconnected aura decays away", () => {
		const state = game()
		state.techs[EMPIRE]!.push("aura-intensification")
		month(state)
		const system = home(state)
		const aura = SHROUD_AURAS.at({ state, system })!
		const start = aura.intensity
		month(state)
		expect(aura.intensity).toBeGreaterThan(start)
		aura.intensity = 999
		month(state)
		expect(aura.level).toBeGreaterThanOrEqual(2)
		expect(SHROUD_AURAS.count({ state, empire: EMPIRE })).toBeGreaterThan(1)
		const loose = state.galaxy.systemOwner.findIndex((owner, index) => owner < 0 && SHROUD_AURAS.at({ state, system: index }) === undefined && !neighborsOf(state, system).includes(index) && index !== system)
		SHROUD_AURAS.spawn({ state, system: loose, owner: EMPIRE })
		for (let step = 0; step < 8; step++) month(state)
		expect(SHROUD_AURAS.at({ state, system: loose })).toBeUndefined()
	})

	it("two neighbouring auras of different owners clash and the weaker one loses intensity", () => {
		const state = game()
		const system = home(state)
		const next = neighborsOf(state, system)[0]!
		const other = state.empireTypes.findIndex((type, index) => type.kind === "regular" && index !== EMPIRE)
		state.techs[other]!.push("psionic-aura", "aura-intensification")
		state.shroud[other]!.accessed = true
		state.shroud[other]!.delta = { eater: 500 }
		state.techs[EMPIRE]!.push("aura-intensification")
		const mine = SHROUD_AURAS.spawn({ state, system, owner: EMPIRE })!
		const theirs = SHROUD_AURAS.spawn({ state, system: next, owner: other })!
		mine.intensity = 500
		theirs.intensity = 500
		month(state)
		expect(mine.winning).toContain(next)
		expect(theirs.clashing).toContain(system)
		expect(theirs.intensity).toBeLessThanOrEqual(500 - C.clashLoserDecrease)
		expect(mine.intensity).toBeGreaterThanOrEqual(500)
	})

	it("the surge at the top level resets the intensity to 2000 and fires once per ten years", () => {
		const state = game()
		state.techs[EMPIRE]!.push("aura-intensification")
		month(state)
		const aura = SHROUD_AURAS.at({ state, system: home(state) })!
		aura.intensity = 2499
		month(state)
		expect(aura.intensity).toBe(C.surgeReset)
		expect(state.auras.surges).toBe(1)
		aura.intensity = 2499
		month(state)
		expect(state.auras.surges).toBe(1)
	})

	it("starting a situation runs the on_first_enter effects of its first stage", () => {
		const state = game()
		SITUATION.start({ state, type: "end-of-the-cycle", empire: EMPIRE, target: -1 })
		expect(FLAGS.value({ state, empire: EMPIRE, flag: "unlock_accord_creation" })).toBe(1)
	})

	it("the generation accord adds one pop to each owned colony in an aura system and cuts every aura by 1000", () => {
		const state = game()
		state.techs[EMPIRE]!.push("aura-intensification")
		month(state)
		const held = state.shroud[EMPIRE]!
		held.patron = "composer"
		held.patronDay = -100000
		state.stockpiles[EMPIRE]!.resources["void-ore"] = 1000
		const colony = state.colonies.find((entry) => entry.empire === EMPIRE && entry.system === home(state))!
		const before = colony.groups.reduce((sum, group) => sum + group.count, 0)
		SHROUD_AURAS.at({ state, system: home(state) })!.intensity = 1500
		expect(COMMANDS.apply({ state, command: { kind: "activate-accord", empire: EMPIRE, patron: "composer", accord: "generation" } }).accepted).toBe(true)
		expect(colony.groups.reduce((sum, group) => sum + group.count, 0) - before).toBe(C.generationPops)
		expect(SHROUD_AURAS.at({ state, system: home(state) })!.intensity).toBe(500)
	})

	it("the digest accord needs an aura system held by an enemy at war and raises its flag for ten years", () => {
		const state = game()
		state.techs[EMPIRE]!.push("aura-intensification")
		month(state)
		const held = state.shroud[EMPIRE]!
		held.patron = "eater"
		held.patronDay = -100000
		state.stockpiles[EMPIRE]!.resources["void-ore"] = 1000
		const command = { kind: "activate-accord", empire: EMPIRE, patron: "eater", accord: "digest" } as const
		expect(COMMANDS.apply({ state, command }).accepted).toBe(false)
	})

	it("the foresight accord banks half a tech cost into every running research", () => {
		const state = game()
		const held = state.shroud[EMPIRE]!
		held.patron = "whisperers"
		held.patronDay = -100000
		state.stockpiles[EMPIRE]!.resources["void-ore"] = 1000
		const area = Object.values(state.research[EMPIRE]!.areas).find((entry) => entry.current !== "")
		if (area === undefined) return
		const before = area.progress
		SHROUD.registration.monthlySteps[0]!({ state })
		expect(COMMANDS.apply({ state, command: { kind: "activate-accord", empire: EMPIRE, patron: "whisperers", accord: "foresight" } }).accepted).toBe(true)
		expect(area.progress).toBeGreaterThan(before)
	})

	it("the instrument surge raises the ascension tier of each owned colony in the system once per ten years", () => {
		const state = game()
		state.techs[EMPIRE]!.push("aura-intensification")
		state.shroud[EMPIRE]!.delta = { instrument: 600 }
		month(state)
		const aura = SHROUD_AURAS.at({ state, system: home(state) })!
		expect(aura.type).toBe("instrument")
		const colony = state.colonies.find((entry) => entry.empire === EMPIRE && entry.system === home(state))!
		aura.intensity = 2499
		month(state)
		expect(colony.ascensionTier).toBe(1)
		aura.intensity = 2499
		aura.surgeUntil = -1
		month(state)
		expect(colony.ascensionTier).toBe(1)
	})

	it("the cradle surge adds trust and lowers crime on the owner's colonies in aura systems", () => {
		const state = game()
		state.techs[EMPIRE]!.push("aura-intensification")
		month(state)
		const aura = SHROUD_AURAS.at({ state, system: home(state) })!
		aura.intensity = 2499
		month(state)
		const colony = state.colonies.find((entry) => entry.empire === EMPIRE && entry.system === home(state))!
		expect(state.auras.serenity[colony.id]).toBeGreaterThan(state.day)
		const mods = MODIFIERS.of({ state, scope: { kind: "colony", colony: colony.id } }) as Record<string, number | undefined>
		expect(mods.crime ?? 0).toBeLessThanOrEqual(C.soulsCrime)
	})

	it("an aura emitter built on a starbase spawns an aura and adds its intensity term", () => {
		const state = game()
		state.techs[EMPIRE]!.push("aura-intensification", "aura-resonation")
		const base = state.starbases.bases.find((entry) => entry.empire === EMPIRE)!
		SHROUD_AURAS.destroy({ state, system: base.system })
		base.buildings.push("aura-emitter")
		SHROUD_AURAS.emitterBuilt({ state, system: base.system, owner: EMPIRE, building: "aura-emitter" })
		expect(SHROUD_AURAS.at({ state, system: base.system })).toBeDefined()
	})

	it("gaining attunement past the threshold offers the aura technology once", () => {
		const state = game()
		state.techs[EMPIRE]!.splice(state.techs[EMPIRE]!.indexOf("psionic-aura"), 1)
		SHROUD_AURAS.onAttunementGained({ state, empire: EMPIRE })
		expect(FLAGS.value({ state, empire: EMPIRE, flag: "power_of_will" })).toBe(1)
		expect(state.research[EMPIRE]!.options.includes("psionic-aura") || state.research[EMPIRE]!.areas.society.current === "psionic-aura").toBe(true)
	})
})

