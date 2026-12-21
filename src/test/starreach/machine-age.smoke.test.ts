import { afterAll, beforeAll, describe, expect, it } from "vitest"
import { STARREACH_GENERATION } from "@/model/starreach/generation"
import { SITUATION } from "@/model/starreach/situations"
import { MACHINE_AGE } from "@/model/starreach/situations/machine-age"
import { SITUATION_NATIVES } from "@/model/starreach/situations/natives"
import { CONVERSION } from "@/model/starreach/pops/conversion"
import { STATE } from "@/model/starreach/state"
import type { GameState } from "@/model/starreach/state/types"
import { TABLES } from "@/model/starreach/tables"
import { REGISTRY } from "@/model/starreach/tick/registry"
import { defaultEmpire, resetRegistry } from "./economy-fixture"

const SITUATIONS = [
	"situation_cybernetic_creed_cyberization",
	"situation_synthetic_fertility_digitization",
	"situation_synthetic_fertility_synthesization",
	"situation_cyberization",
	"situation_cyberization_hive",
	"situation_digitization",
	"situation_transformation",
	"situation_nanotech_consume_planet",
]

let base: ArrayBuffer
let empire = -1

function fresh(): GameState {
	return STATE.deserialize(base.slice(0))
}

function adopt(state: GameState, mark: string): void {
	state.traditions[empire]!.marks.push(mark)
}

function delta(state: GameState, type: string): number {
	const situation = state.situations.active.find((entry) => entry.type === type)!
	return SITUATION.monthlyDelta({ row: SITUATION.row({ type }), native: { ...SITUATION_NATIVES.of({ state, situation }), scope: SITUATION.scopeOf({ state, situation }) } })
}

describe("starreach machine age I", () => {
	beforeAll(() => {
		REGISTRY.install({ domains: [REGISTRY.REGISTRATIONS.empire, REGISTRY.REGISTRATIONS.research, REGISTRY.REGISTRATIONS.economy, REGISTRY.REGISTRATIONS.situations, REGISTRY.REGISTRATIONS.robots, REGISTRY.REGISTRATIONS.traditions, REGISTRY.REGISTRATIONS.pops] })
		const state = STARREACH_GENERATION.create({ seed: "machine-age", shape: "spiral_2" })
		empire = defaultEmpire({ state, kind: "regular" })
		base = STATE.serialize(state)
	})

	afterAll(() => {
		resetRegistry()
	})

	it("builds the eight machine age situations with stages and a default approach", () => {
		const rows = new Map(TABLES.situations().situations.map((row) => [row.key, row]))
		for (const key of SITUATIONS) {
			const row = rows.get(key)!
			expect(row.status, key).toBe("built")
			expect(row.stages.length, key).toBeGreaterThan(0)
			expect(row.approaches.some((approach) => approach.isDefault), key).toBe(true)
		}
	})

	it("adds the augmentor and identity designer jobs with the file-cited research output", () => {
		const jobs = new Map(TABLES.economy().jobs.map((job) => [job.id, job]))
		expect(jobs.get("augmentor")!.upkeep.alloys).toBe(1)
		expect(jobs.get("augmentor")!.triggered.some((row) => row.produces.engineering === 1.5)).toBe(true)
		expect(jobs.get("augmentor")!.triggered.some((row) => row.produces.engineering === 1.75)).toBe(true)
		expect(jobs.get("identity-designer")!.produces.engineering).toBe(1)
		expect(TABLES.gestalt().jobs.some((job) => job.id === "augmentor-drone")).toBe(true)
		const buildings = new Map(TABLES.economy().buildings.map((building) => [building.id, building]))
		expect(buildings.get("augmentation-center")!.jobs.augmentor).toBe(200)
		expect(buildings.get("identity-complex")!.jobs["identity-designer"]).toBe(200)
		expect(buildings.get("grand-forge-of-the-fellowship")).toBeDefined()
		expect(TABLES.planetClasses().classes.some((row) => row.id === "nanotech")).toBe(true)
	})

	it("starts the cyberization situation once when the cybernetics tradition is adopted", () => {
		const state = fresh()
		MACHINE_AGE.month({ state })
		expect(state.situations.active.some((entry) => entry.empire === empire && entry.type === "situation-cyberization")).toBe(false)
		adopt(state, "cybernetics-adopt")
		MACHINE_AGE.month({ state })
		MACHINE_AGE.month({ state })
		expect(state.situations.active.filter((entry) => entry.empire === empire && entry.type === "situation-cyberization")).toHaveLength(1)
	})

	it("stalls cyberization at stage two until an augmentation center is owned and raises the center flag at stage two", () => {
		const state = fresh()
		adopt(state, "cybernetics-adopt")
		MACHINE_AGE.month({ state })
		const situation = state.situations.active.find((entry) => entry.type === "situation-cyberization")!
		expect(delta(state, "situation-cyberization")).toBeGreaterThan(0)
		situation.progress = 300
		expect(delta(state, "situation-cyberization")).toBe(0)
		const colony = state.colonies.find((entry) => entry.empire === empire)!
		colony.buildings.push({ id: "augmentation-center", slot: "government" })
		expect(delta(state, "situation-cyberization")).toBeGreaterThan(0)
		const event = TABLES.situations().events.find((entry) => entry.id === "cyber.200")!
		SITUATION.run({ state, ops: event.immediate, empire, scale: 1, handlers: SITUATION.handlers({}) })
		expect(state.flags[empire]!.augmentation_center_available).toBe(1)
	})

	function capitalOf(state: GameState) {
		return state.colonies.find((entry) => entry.empire === empire)!
	}

	function stock(state: GameState, count: number) {
		const colony = capitalOf(state)
		colony.groups = [{ speciesId: empire, stratum: "full", ethic: "", count }]
		return colony
	}

	function founderPops(state: GameState): number {
		return capitalOf(state).groups.filter((group) => group.speciesId === empire).reduce((sum, group) => sum + group.count, 0)
	}

	function running(state: GameState, mark: string, type: string, flags: string[]) {
		adopt(state, mark)
		MACHINE_AGE.month({ state })
		const situation = state.situations.active.find((entry) => entry.empire === empire && entry.type === type)!
		situation.flags.push(...flags)
		return situation
	}

	it("cyberizes 100 pops per count each month by approach and buildings, and only while the flag and a center exist", () => {
		const state = fresh()
		const colony = stock(state, 5000)
		const situation = running(state, "cybernetics-adopt", "situation-cyberization", ["cyberization_ongoing"])
		MACHINE_AGE.month({ state })
		expect(founderPops(state)).toBe(5000)
		colony.buildings.push({ id: "augmentation-center", slot: "government" })
		MACHINE_AGE.month({ state })
		expect(founderPops(state)).toBe(5000 - 300)
		situation.approach = "situation-cyberization-overdrive"
		situation.flags.push("prioritizing_cyberization")
		MACHINE_AGE.month({ state })
		expect(founderPops(state)).toBe(5000 - 300 - 700)
		situation.flags = situation.flags.filter((flag) => flag !== "cyberization_ongoing")
		MACHINE_AGE.month({ state })
		expect(founderPops(state)).toBe(5000 - 300 - 700)
		const cyborgs = colony.groups.filter((group) => state.species[group.speciesId]!.form === "cyborg").reduce((sum, group) => sum + group.count, 0)
		expect(cyborgs).toBe(1000)
	})

	it("raises the conversion flags from the stage three event and holds the cyberization standards as a country flag", () => {
		const state = fresh()
		const situation = running(state, "cybernetics-adopt", "situation-cyberization", [])
		const stage = TABLES.situations().events.find((entry) => entry.id === "cyber.300")!
		SITUATION.run({ state, ops: stage.after, empire, scale: 1, handlers: SITUATION.handlers({ owner: situation }) })
		expect(situation.flags.includes("cyberization_ongoing")).toBe(true)
		const objectors = TABLES.situations().events.find((entry) => entry.id === "cyber.305")!
		const limited = objectors.options.find((option) => option.ops.some((op) => op.op === "set-country-flag" && op.name === "cyberization-standards-limited"))!
		SITUATION.run({ state, ops: limited.ops, empire, scale: 1, handlers: SITUATION.handlers({ owner: situation }) })
		expect(state.flags[empire]!["cyberization-standards-limited"]).toBe(1)
		expect(SITUATION.context({ state, empire }).policyFlags).toContain("cyberization-standards-limited")
	})

	function inCapital(state: GameState, species: number): number {
		return capitalOf(state).groups.filter((group) => group.speciesId === species).reduce((sum, group) => sum + group.count, 0)
	}

	it("moves 100 pops of one species per count into its cyborg subspecies, and clamps to the group", () => {
		const state = fresh()
		const colony = capitalOf(state)
		colony.groups = [{ speciesId: empire, stratum: "full", ethic: "", count: 250 }]
		CONVERSION.batch({ state, empire, form: "cyborg", count: 2, within: (entry) => entry.colony === colony })
		const child = state.species.findIndex((entry) => entry.form === "cyborg" && entry.parents[0] === empire)
		expect(child).toBeGreaterThan(0)
		expect(inCapital(state, child)).toBe(200)
		CONVERSION.batch({ state, empire, form: "cyborg", count: 5, within: (entry) => entry.colony === colony })
		expect(inCapital(state, child)).toBe(250)
		expect(inCapital(state, empire)).toBe(0)
	})

	it("moves pops of every species into one synthetic species of the founder and ignores pops already converted", () => {
		const state = fresh()
		const colony = capitalOf(state)
		colony.groups = [{ speciesId: empire, stratum: "full", ethic: "", count: 150 }]
		CONVERSION.batch({ state, empire, form: "synthetic", count: 1, within: () => true })
		CONVERSION.sweep({ state, empire, form: "synthetic", within: () => true })
		const synths = state.species.map((entry, id) => ({ entry, id })).filter(({ entry }) => entry.form === "synthetic" && entry.parents[0] === empire)
		expect(synths).toHaveLength(1)
		expect(synths[0]!.entry.archetype).toBe("machine")
		expect(inCapital(state, synths[0]!.id)).toBe(150)
		expect(CONVERSION.remaining({ state, empire, form: "synthetic", within: () => true })).toBe(0)
	})

	it("finishes the monthly cyberization by dropping the flag and firing the traditionalist event flag", () => {
		const state = fresh()
		const colony = stock(state, 250)
		colony.buildings.push({ id: "augmentation-center", slot: "government" })
		const situation = running(state, "cybernetics-adopt", "situation-cyberization", ["cyberization_ongoing"])
		MACHINE_AGE.month({ state })
		expect(founderPops(state)).toBe(0)
		expect(situation.flags.includes("cyberization_ongoing")).toBe(false)
		expect(situation.flags.includes("cyber_305_fire")).toBe(true)
	})

	it("sweeps every remaining pop to cyborgs when cyberization completes, but only with a center", () => {
		for (const center of [false, true]) {
			const state = fresh()
			const colony = stock(state, 4000)
			if (center) colony.buildings.push({ id: "augmentation-center", slot: "government" })
			running(state, "cybernetics-adopt", "situation-cyberization", [])
			state.situations.active.find((entry) => entry.type === "situation-cyberization")!.progress = 999999
			state.day += 30
			SITUATION.month({ state })
			MACHINE_AGE.month({ state })
			expect(founderPops(state), String(center)).toBe(center ? 0 : 4000)
		}
	})

	it("digitizes pops into one synthetic species by approach and identity buildings, and sweeps the rest at completion", () => {
		const state = fresh()
		const colony = stock(state, 5000)
		running(state, "synthetics-adopt", "situation-digitization", ["digitization_ongoing"])
		MACHINE_AGE.month({ state })
		expect(founderPops(state)).toBe(5000)
		colony.buildings.push({ id: "identity-complex", slot: "government" })
		MACHINE_AGE.month({ state })
		expect(founderPops(state)).toBe(5000 - 300)
		state.situations.active.find((entry) => entry.type === "situation-digitization")!.progress = 999999
		state.day += 30
		SITUATION.month({ state })
		MACHINE_AGE.month({ state })
		expect(founderPops(state)).toBe(0)
		const synths = state.species.filter((entry) => entry.form === "synthetic" && entry.parents[0] === empire)
		expect(synths).toHaveLength(1)
	})

	it("synthesizes 100 pops a month on the careful approach for the synthetic fertility origin without any building", () => {
		const state = fresh()
		state.empireTypes[empire]!.origin = "synthetic-fertility"
		stock(state, 1000)
		adopt(state, "synthetics-adopt")
		MACHINE_AGE.month({ state })
		const situation = state.situations.active.find((entry) => entry.type === "situation-synthetic-fertility-synthesization")!
		situation.flags.push("digitization_ongoing")
		MACHINE_AGE.month({ state })
		expect(founderPops(state)).toBe(900)
		situation.approach = "situation-synthetic-fertility-synthesization-full-speed"
		MACHINE_AGE.month({ state })
		expect(founderPops(state)).toBe(700)
	})

	it("kills up to 15 pathogenic pops a month while the synthetic fertility digitization runs and the rest when it completes", () => {
		const state = fresh()
		state.empireTypes[empire]!.origin = "synthetic-fertility"
		const colony = stock(state, 1000)
		state.species[empire]!.traits.push("pathogenic-genes")
		MACHINE_AGE.month({ state })
		MACHINE_AGE.month({ state })
		expect(founderPops(state)).toBe(985)
		MACHINE_AGE.month({ state })
		expect(founderPops(state)).toBe(970)
		state.situations.active.find((entry) => entry.type === "situation-synthetic-fertility-digitization")!.progress = 999999
		state.day += 30
		SITUATION.month({ state })
		MACHINE_AGE.month({ state })
		expect(colony.groups.filter((group) => group.speciesId === empire)).toHaveLength(0)
	})

	it("pays the Flesh is Weak project in engineering research for an Unplugged empire and then converts every pop at once", () => {
		const state = fresh()
		state.empireTypes[empire]!.origin = "unplugged"
		stock(state, 400)
		const before = state.research[empire]!.areas.engineering.progress
		adopt(state, "cybernetics-adopt")
		MACHINE_AGE.month({ state })
		expect(state.situations.active.some((entry) => entry.empire === empire && entry.type === "situation-cyberization")).toBe(false)
		expect(state.research[empire]!.areas.engineering.progress).toBe(before - 900)
		expect(state.flags[empire]!.augmentation_center_available).toBe(1)
		expect(founderPops(state)).toBe(400)
		state.research[empire]!.areas.engineering.progress = 0
		MACHINE_AGE.month({ state })
		expect(founderPops(state)).toBe(0)
		expect(state.robots.flesh).toHaveLength(0)
	})

	it("starts the synthetic fertility digitization at once and swaps it for the synthesization on synthetics adoption", () => {
		const state = fresh()
		state.empireTypes[empire]!.origin = "synthetic-fertility"
		MACHINE_AGE.month({ state })
		const doomed = state.situations.active.find((entry) => entry.empire === empire && entry.type === "situation-synthetic-fertility-digitization")!
		expect(doomed.progress).toBe(300)
		adopt(state, "synthetics-adopt")
		MACHINE_AGE.month({ state })
		expect(doomed.ending).toBe("abort")
		expect(state.situations.active.some((entry) => entry.empire === empire && entry.type === "situation-synthetic-fertility-synthesization")).toBe(true)
	})

	it("gives the synthetic fertility founders pathogenic genes and three surrogate synths once robotic workers are researched", () => {
		const trait = TABLES.speciesTraits().traits.find((row) => row.id === "pathogenic-genes")!
		expect(trait.modifiers).toEqual([{ key: "pop-growth", value: -1 }])
		const origin = TABLES.origins().origins.find((row) => row.id === "synthetic-fertility")!
		expect(origin.start.some((op) => op.kind === "founder-trait" && op.trait === "pathogenic-genes")).toBe(true)
		const state = fresh()
		state.empireTypes[empire]!.origin = "synthetic-fertility"
		const before = state.species.length
		MACHINE_AGE.month({ state })
		expect(state.species.length).toBe(before)
		state.techs[empire] = [...(state.techs[empire] ?? []), "robotic-workers"]
		MACHINE_AGE.month({ state })
		const surrogate = state.species.at(-1)!
		expect(surrogate.form).toBe("synthetic")
		const capital = state.colonies.find((colony) => colony.empire === empire)!
		expect(capital.groups.find((group) => state.species[group.speciesId] === surrogate)!.count).toBe(3)
	})

	it("turns a consumed world into a nanotech world when the nanotech situation completes", () => {
		const state = fresh()
		const target = state.colonies.find((colony) => colony.empire === empire)!
		SITUATION.start({ state, type: "situation-nanotech-consume-planet", empire, target: target.id })
		state.situations.active.find((entry) => entry.type === "situation-nanotech-consume-planet")!.progress = 999999
		state.day += 30
		SITUATION.month({ state })
		MACHINE_AGE.month({ state })
		expect(state.worlds.bodies.classId[target.body]).toBe("nanotech")
	})
})
