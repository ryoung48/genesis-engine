import { afterAll, beforeAll, describe, expect, it } from "vitest"
import { AI_RIGHTS } from "@/model/starreach/ai/rights"
import { EMPIRE_TYPES } from "@/model/starreach/empire-types"
import { COLONY } from "@/model/starreach/colonies"
import { COMMANDS } from "@/model/starreach/commands"
import { POPS } from "@/model/starreach/pops"
import { REFUGEES } from "@/model/starreach/pops/refugees"
import { SPECIES_MODIFICATION } from "@/model/starreach/species/modification"
import type { GameState } from "@/model/starreach/state/types"
import { TABLES } from "@/model/starreach/tables"
import { resetRegistry } from "./economy-fixture"
import { copyOf, speciesBase } from "./species-fixture"

const C = TABLES.speciesExt().constants[0]
let base: ArrayBuffer

function founderPops(state: GameState): number {
	return SPECIES_MODIFICATION.popsOf({ state, empire: 0, species: 0 })
}

function modify(addTraits: string[], removeTraits: string[]) {
	return { kind: "modify-species", empire: 0, species: 0, addTraits, removeTraits } as const
}

function secondSpecies(state: GameState): number {
	state.species.push({ ...state.species[0]!, name: "Other", traits: [], parents: [], form: "natural" })
	const id = state.species.length - 1
	POPS.ensureRights({ state, empire: 0, species: id })
	return id
}

describe("starreach species modification", () => {
	beforeAll(() => {
		base = speciesBase("m9-species")
	}, 120000)
	afterAll(resetRegistry)

	it("needs gene-tailoring for biological species and rejects invalid trait sets", () => {
		const state = copyOf(base)
		state.species[0]!.traits = []
		const command = modify(["agrarian"], [])
		expect(COMMANDS.validate({ state, command })).toEqual({ accepted: false, reason: "not-allowed" })
		state.techs[0]!.push("gene-tailoring")
		expect(COMMANDS.validate({ state, command }).accepted).toBe(true)
		expect(COMMANDS.validate({ state, command: modify(["no-such-trait"], []) })).toEqual({ accepted: false, reason: "unknown-trait" })
		expect(COMMANDS.validate({ state, command: modify([], []) })).toEqual({ accepted: false, reason: "no-change" })
		const crowded = modify(["agrarian", "docile", "intelligent", "industrious", "extremely-adaptive"], [])
		expect(COMMANDS.validate({ state, command: crowded })).toEqual({ accepted: false, reason: "invalid-traits" })
	})

	it("costs 1500 plus 5 and 10 per trait point for each pop, paid from society progress", () => {
		const state = copyOf(base)
		state.species[0]!.traits = []
		state.techs[0]!.push("gene-tailoring")
		const mods = SPECIES_MODIFICATION.cost({ state, empire: 0, species: 0, addTraits: ["agrarian"], removeTraits: [] })
		const expected = 1500 + (5 + 10 * 2) * founderPops(state)
		expect(mods).toBeCloseTo(expected, 6)
		const before = state.research[0]!.areas.society.progress
		expect(COMMANDS.apply({ state, command: modify(["agrarian"], []) }).accepted).toBe(true)
		expect(state.research[0]!.areas.society.progress).toBeCloseTo(before - expected, 6)
		expect(COMMANDS.validate({ state, command: modify(["docile"], []) })).toEqual({ accepted: false, reason: "already-modifying" })
		state.research[0]!.areas.society.progress = -1
		state.modification.projects = []
		expect(COMMANDS.validate({ state, command: modify(["docile"], []) })).toEqual({ accepted: false, reason: "research-debt" })
	})

	it("completes when its research is paid, into a subspecies that takes the whole population", () => {
		const state = copyOf(base)
		state.species[0]!.traits = []
		state.techs[0]!.push("gene-tailoring")
		const total = founderPops(state)
		COMMANDS.apply({ state, command: modify(["agrarian"], []) })
		SPECIES_MODIFICATION.month({ state })
		expect(state.modification.projects).toHaveLength(1)
		state.research[0]!.areas.society.progress = 0
		SPECIES_MODIFICATION.month({ state })
		const child = state.species.length - 1
		expect(state.modification.projects).toHaveLength(0)
		expect(state.species[child]!.parents).toEqual([0])
		expect(state.species[child]!.form).toBe("modified")
		expect(state.species[child]!.traits).toContain("agrarian")
		expect(SPECIES_MODIFICATION.popsOf({ state, empire: 0, species: child })).toBeCloseTo(total, 6)
		expect(founderPops(state)).toBeCloseTo(0, 6)
		expect(POPS.rightsOf({ state, empire: 0, species: child })).toBeDefined()
	})

	it("cross-breeds two large biological species into a hybrid with the xeno-compatibility perk", () => {
		const state = copyOf(base)
		const other = secondSpecies(state)
		const colony = state.colonies[0]!
		colony.groups = [
			{ speciesId: 0, stratum: "full", ethic: "", count: 600 },
			{ speciesId: other, stratum: "full", ethic: "", count: 600 },
		]
		SPECIES_MODIFICATION.month({ state })
		expect(state.modification.hybrids).toHaveLength(0)
		state.traditions[0]!.perks.push("xeno-compatibility")
		SPECIES_MODIFICATION.month({ state })
		expect(state.modification.hybrids).toHaveLength(1)
		const hybrid = state.modification.hybrids[0]!.child
		expect(state.species[hybrid]!.form).toBe("hybrid")
		expect(state.species[hybrid]!.parents).toEqual([0, other])
		const made = colony.groups.find((group) => group.speciesId === hybrid)!.count
		expect(made).toBeCloseTo(Math.min(C.crossbreedRate * TABLES.economy().constants[0].growthRate * 1200, COLONY.housing({ state, colony: colony.id }) - 1200), 6)
		colony.groups = colony.groups.filter((group) => group.speciesId !== other)
		colony.groups.push({ speciesId: other, stratum: "full", ethic: "", count: 100 })
		const count = state.species.length
		SPECIES_MODIFICATION.month({ state })
		expect(state.species).toHaveLength(count)
	})

	it("integrates a subspecies into its parent at the table rate", () => {
		const state = copyOf(base)
		const child = secondSpecies(state)
		state.species[child]!.parents = [0]
		state.species[child]!.form = "modified"
		const colony = state.colonies[0]!
		colony.groups = [{ speciesId: child, stratum: "full", ethic: "", count: 1000 }]
		expect(COMMANDS.apply({ state, command: { kind: "set-integration", empire: 0, species: 0, integration: "integrate-into-default" } })).toEqual({ accepted: false, reason: "not-subspecies" })
		expect(COMMANDS.apply({ state, command: { kind: "set-integration", empire: 0, species: child, integration: "integrate-into-default" } }).accepted).toBe(true)
		SPECIES_MODIFICATION.month({ state })
		const share = C.subspeciesIntegrationBase / C.integrationDivisor
		expect(SPECIES_MODIFICATION.popsOf({ state, empire: 0, species: 0 })).toBeCloseTo(1000 * share, 6)
		expect(SPECIES_MODIFICATION.popsOf({ state, empire: 0, species: child })).toBeCloseTo(1000 * (1 - share), 6)
	})

	it("shifts every stored species id when a founder is inserted", () => {
		const state = copyOf(base)
		const extra = secondSpecies(state)
		state.species[extra]!.parents = [0]
		state.modification.projects.push({ empire: 0, species: extra, addTraits: [], removeTraits: [], start: 0 })
		state.modification.hybrids.push({ empire: 0, a: 0, b: extra, child: extra })
		state.refugees.pending.push({ empire: 0, system: 0, species: extra, ethic: "", count: 1 })
		state.refugees.flows.push({ day: 0, from: 0, to: 1, species: extra, count: 1 })
		const at = 1
		const rows = state.rights.length
		const group = state.colonies[0]!.groups[0]!.speciesId
		POPS.insertFounder({ state, empire: at, species: { ...state.species[0]!, name: "Breakaway", parents: [], form: "natural" } })
		const moved = extra + 1
		expect(state.species[moved]!.parents).toEqual([0])
		expect(state.modification.projects[0]!.species).toBe(moved)
		expect(state.modification.hybrids[0]).toMatchObject({ a: 0, b: moved, child: moved })
		expect(state.refugees.pending[0]!.species).toBe(moved)
		expect(state.refugees.flows[0]!.species).toBe(moved)
		expect(state.rights.some((row) => row.species === moved)).toBe(true)
		expect(state.rights).toHaveLength(rows)
		expect(state.colonies[0]!.groups[0]!.speciesId).toBe(group >= at ? group + 1 : group)
	})

	it("settles refugees from a purge in a neighbouring empire that allows them", () => {
		const state = copyOf(base)
		const host = state.colonies.find((colony) => colony.empire > 0 && !EMPIRE_TYPES.gestalt({ empireType: state.empireTypes[colony.empire]! }))!
		host.groups[0]!.count = 2000
		const origin = state.colonies[0]!
		const species = origin.groups[0]!.speciesId
		COMMANDS.apply({ state, command: { kind: "set-citizenship", empire: 0, species, citizenship: "undesirable" } })
		const before = COLONY.totalPops({ groups: origin.groups })
		POPS.month({ state })
		const lost = before - COLONY.totalPops({ groups: origin.groups })
		const queued = state.refugees.pending.reduce((sum, entry) => sum + entry.count, 0)
		expect(queued).toBeCloseTo(lost * TABLES.rights().purges.find((row) => row.id === "normal")!.escapeChance, 6)
		for (const entry of state.refugees.pending) entry.system = host.system
		REFUGEES.month({ state })
		expect(state.refugees.pending).toHaveLength(0)
		expect(state.refugees.flows).toHaveLength(0)
		state.refugees.pending.push({ empire: 0, system: host.system, species, ethic: "", count: queued })
		state.policies[host.empire]!.flags.push("refugees-allowed")
		const hosted = host.groups.reduce((sum, group) => sum + group.count, 0)
		REFUGEES.month({ state })
		const arrived = host.groups.reduce((sum, group) => sum + group.count, 0) - hosted
		expect(arrived).toBeGreaterThan(0)
		expect(arrived).toBeLessThanOrEqual(queued + 1e-6)
		expect(state.refugees.flows[0]).toMatchObject({ from: 0, to: host.empire, species })
		const rights = POPS.rightsOf({ state, empire: host.empire, species })!
		expect(rights.citizenship).toBe(TABLES.speciesExt().defaultRights.citizenship)
	})

	it("AI rights govern conquered species and hybrids but not the founder lineage or robots", () => {
		const state = copyOf(base)
		const conquered = secondSpecies(state)
		const subspecies = secondSpecies(state)
		state.species[subspecies]!.parents = [0]
		state.species[subspecies]!.form = "modified"
		const hybrid = secondSpecies(state)
		state.species[hybrid]!.parents = [0, conquered]
		state.species[hybrid]!.form = "hybrid"
		const robots = POPS.robotSpecies({ state, empire: 0 })
		state.relations.personalities[0] = "exterminators"
		AI_RIGHTS.step({ state })
		const held = (species: number) => POPS.rightsOf({ state, empire: 0, species })!.citizenship
		expect(held(conquered)).toBe("undesirable")
		expect(held(hybrid)).toBe("undesirable")
		expect(held(subspecies)).not.toBe("undesirable")
		expect(held(0)).not.toBe("undesirable")
		expect(held(robots)).not.toBe("undesirable")
	})
})
