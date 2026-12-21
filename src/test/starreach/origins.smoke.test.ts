import { beforeAll, describe, expect, it } from "vitest"
import { EMPIRE_TYPES } from "@/model/starreach/empire-types"
import { STARREACH_GENERATION } from "@/model/starreach/generation"
import { SPECIES } from "@/model/starreach/species"
import type { GameState } from "@/model/starreach/state/types"
import { TABLES } from "@/model/starreach/tables"
import type { OriginStartOp } from "@/model/starreach/tables/types"
import { REGISTRY } from "@/model/starreach/tick/registry"

const SEEDS = 12
const REGULAR = TABLES.galaxySize().scenario[0].numEmpireDefault
const BASELINE_POPS = 4800

let states: GameState[] = []

function row(origin: string) {
	return TABLES.origins().origins.find((candidate) => candidate.id === origin)!
}

function applicable<K extends OriginStartOp["kind"]>(state: GameState, empire: number, kind: K): Extract<OriginStartOp, { kind: K }>[] {
	return row(state.empireTypes[empire]!.origin).start.filter(
		(op): op is Extract<OriginStartOp, { kind: K }> => op.kind === kind && EMPIRE_TYPES.holds({ state, empire, predicate: op.when }),
	)
}

beforeAll(() => {
	REGISTRY.installAll()
	states = Array.from({ length: SEEDS }, (_, index) => STARREACH_GENERATION.create({ seed: `origins-${index}`, shape: "spiral_2" }))
}, 240_000)

describe("origin table", () => {
	it("keeps the closed op list and the global flags", () => {
		const kinds = new Set(TABLES.origins().origins.flatMap((origin) => origin.start.map((op) => op.kind)))
		for (const kind of ["home-class", "home-size", "home-template", "founder-trait", "pops", "secondary-species", "districts", "building", "tech", "flag", "capital-modifier", "stockpile"]) {
			expect(kinds.has(kind as OriginStartOp["kind"]), kind).toBe(true)
		}
		expect(row("machine").maxOnce).toBe(true)
		expect(row("default").maxOnce).toBe(false)
		expect(row("shroudwalker-apprentice").blocksMachine).toBe(true)
	})

	it("gives the default origin the baseline capital plus its own districts, pops and modifier", () => {
		const ops = row("default").start
		expect(ops.filter((op) => op.kind === "pops")).toMatchObject([{ delta: 400 }])
		expect(ops.filter((op) => op.kind === "capital-modifier")).toHaveLength(2)
		expect(row("unplugged").weight.modifiers).toMatchObject([{ factor: 0 }])
	})
})

describe("origin start effects", () => {
	it("rolls every regular empire a species that stays valid", () => {
		for (const state of states) {
			for (let empire = 0; empire < REGULAR; empire++) expect(SPECIES.validate({ species: state.species[empire]! }).reasons).toEqual([])
		}
	})

	it("hands each max-once origin to at most one empire", () => {
		for (const state of states) {
			const origins = state.empireTypes.slice(0, REGULAR).map((type) => type.origin)
			for (const origin of new Set(origins)) if (row(origin).maxOnce) expect(origins.filter((candidate) => candidate === origin)).toHaveLength(1)
		}
	})

	it("sets pops, home class, home size and flags from the ops", () => {
		let checked = 0
		for (const state of states) {
			for (let empire = 0; empire < REGULAR; empire++) {
				const colony = state.colonies.find((candidate) => candidate.empire === empire)!
				const delta = applicable(state, empire, "pops").reduce((sum, op) => sum + op.delta, 0)
				expect(colony.groups.reduce((sum, group) => sum + group.count, 0)).toBe(BASELINE_POPS + delta)
				for (const op of applicable(state, empire, "home-class")) expect(state.worlds.bodies.classId[colony.body]).toBe(op.class)
				const sizes = applicable(state, empire, "home-size")
				if (sizes.length > 0) expect(state.worlds.bodies.size[colony.body]).toBe(sizes.at(-1)!.size)
				expect(state.originFlags[empire]).toEqual(applicable(state, empire, "flag").map((op) => op.id))
				const type = state.empireTypes[empire]!
				const blockers = state.worlds.deposits.blockers[colony.body]
				if (type.origin !== "default" || type.kind === "machine") {
					expect(blockers).toEqual([])
				} else if (type.kind === "hive") {
					expect(blockers).toEqual(["collapsed-burrows", "failing-infrastructure", "failing-infrastructure"])
				} else {
					expect(blockers).toEqual(["decrepit-dwellings", "failing-infrastructure", "failing-infrastructure"])
				}
				checked++
			}
		}
		expect(checked).toBe(SEEDS * REGULAR)
	})

	it("adds the districts, buildings and capital modifiers the ops name", () => {
		for (const state of states) {
			for (let empire = 0; empire < REGULAR; empire++) {
				const colony = state.colonies.find((candidate) => candidate.empire === empire)!
				for (const op of applicable(state, empire, "building")) expect(colony.buildings.some((built) => built.id === op.id), op.id).toBe(true)
				for (const op of applicable(state, empire, "capital-modifier")) {
					expect(state.sectors.colonies[colony.id]!.modifiers.some((active) => active.id === op.id), op.id).toBe(true)
				}
				const wanted = { city: 2, generator: 2, mining: 2, farming: 3 }
				for (const op of applicable(state, empire, "districts")) wanted[op.district] = Math.max(0, wanted[op.district] + op.delta)
				expect(colony.districts).toEqual(wanted)
			}
		}
	})

	it("splits out the secondary species the ops name", () => {
		let seen = 0
		for (const state of states) {
			for (let empire = 0; empire < REGULAR; empire++) {
				for (const op of applicable(state, empire, "secondary-species")) {
					const colony = state.colonies.find((candidate) => candidate.empire === empire)!
					const extra = colony.groups.filter((group) => group.speciesId !== empire)
					expect(extra.reduce((sum, group) => sum + group.count, 0)).toBe(op.pops)
					seen++
				}
			}
		}
		expect(seen).toBeGreaterThan(0)
	})

	it("rolls a spread of origins across the seeds", () => {
		const origins = new Set(states.flatMap((state) => state.empireTypes.slice(0, REGULAR).map((type) => type.origin)))
		expect(origins.size).toBeGreaterThanOrEqual(11) // M43b: the new neighbour system and trait rows shift the seeded rolls (11 distinct origins across the seeds)
		expect(origins.has("unplugged")).toBe(false)
	})
})
