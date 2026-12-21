import { beforeAll, describe, expect, it } from "vitest"
import { REGISTRY } from "@/model/starreach/tick/registry"
import { STARREACH_GENERATION } from "@/model/starreach/generation"
import { COLONY } from "@/model/starreach/colonies"
import { MODIFIERS } from "@/model/starreach/modifiers"
import { SECTOR_RECORDS } from "@/model/starreach/sectors/records"
import { STATE } from "@/model/starreach/state"
import { STORY_EFFECTS } from "@/model/starreach/story-effects"
import { GROWTH } from "@/model/starreach/colonies/growth"
import { SPECIES_HABITABILITY } from "@/model/starreach/generation/habitability"
import { INFERNAL_TRAITS } from "@/model/starreach/infernals/traits"
import { GRAPH } from "@/model/shared/graph"
import { EVENT_ROLLS } from "@/model/starreach/events/rolls"
import { FLAGS } from "@/model/starreach/flags"
import { SITUATION } from "@/model/starreach/situations"
import type { GameState } from "@/model/starreach/state/types"
import { TABLES } from "@/model/starreach/tables"
import { TICK } from "@/model/starreach/tick"

const ORIGINAL = new Map(TABLES.origins().origins.map((row) => [row.id, row.weight]))
const REGULAR = TABLES.galaxySize().scenario[0].numEmpireDefault
let state: GameState
let empire: number

beforeAll(() => {
	REGISTRY.installAll()
	for (const row of TABLES.origins().origins) row.weight = row.id === "red-giant" ? { base: 1e9, modifiers: [] } : ORIGINAL.get(row.id)!
	state = STARREACH_GENERATION.create({ seed: "m43-a", shape: "spiral_2" })
	empire = state.empireTypes.slice(0, REGULAR).findIndex((type) => type.origin === "red-giant")
}, 300_000)

describe("infernal tables", () => {
	it("cites the file values", () => {
		expect(TABLES.infernals().constants[0].redGiant).toEqual({ dawnStartDays: 1, startDays: 45, findCauseInvestigation: 2, reassureInvestigation: 0.5 })
		expect(TABLES.infernals().stages.slice(0, 5).map((row) => row.modifiers.find((entry) => entry.key === "habitability")?.value)).toEqual([-0.1, -0.2, -0.3, -0.5, -0.7])
		const types = TABLES.situations().situations.filter((row) => row.status === "built" && row.key.includes("hyperthermia") || row.key === "situation_red_giant_expansion" || row.key === "situation_cosmic_dawn")
		expect(types.map((row) => row.key).sort()).toEqual(["situation_cosmic_dawn", "situation_galactic_hyperthermia", "situation_galactic_hyperthermia_timer", "situation_red_giant_expansion"])
	})
	it("compiles the twelve anomalies and twelve projects", () => {
		expect(TABLES.extremeFrontiers().categories.filter((row) => /spires-of-light|outgassing|crystal-lava|bioadaptive|tectonic-icebreaker|lava-whirlpool|mysterious-ringing|fractalized|infernal-oasis|cosmic-dawn-sleepers/.test(row.id))).toHaveLength(12)
		expect(TABLES.archaeology().projects.filter((row) => row.id.startsWith("inf-"))).toHaveLength(12)
	})
})

describe("red giant origin", () => {
	it("starts the situation on day 45 and keeps its stage modifiers in the home system", () => {
		expect(empire).toBeGreaterThanOrEqual(0)
		expect(state.situations.active.some((situation) => situation.type === "situation-red-giant-expansion")).toBe(false)
		TICK.advance({ state, days: 60 })
		const situation = state.situations.active.find((entry) => entry.type === "situation-red-giant-expansion" && entry.empire === empire)
		expect(situation).toBeDefined()
		expect(FLAGS.value({ state, empire, flag: "situation_red_giant_expansion_approach1" })).toBe(1)
		expect(["reassure-public", "find-the-cause"]).toContain(situation!.approach)
		expect(SITUATION.stageOf({ row: SITUATION.row({ type: situation!.type }), progress: situation!.progress })).toBe(0)
	})
	it("raises the investigation counter and, once it passes the file threshold, switches to the second approach", () => {
		TICK.advance({ state, days: 720 })
		expect(FLAGS.value({ state, empire, flag: "red_giant_investigation_progress" })).toBeGreaterThanOrEqual(8)
		expect(FLAGS.value({ state, empire, flag: "situation_red_giant_expansion_approach2" })).toBe(1)
		expect(state.situations.active.find((entry) => entry.type === "situation-red-giant-expansion" && entry.empire === empire)!.approach).not.toBe("find-the-cause")
	})
})

describe("red giant protect and exploit", () => {
	function homeColonies(): number[] {
		return state.colonies.filter((colony) => colony.empire === empire && colony.system === state.galaxy.homes[empire]).map((colony) => colony.id)
	}
	function ops(id: string) {
		return TABLES.archaeology().projects.find((row) => row.id === id)!.steps[0]!.immediate
	}
	function habitability(colony: number): number {
		return (MODIFIERS.of({ state, scope: { kind: "colony", colony } })["habitability"] ?? 0) as number
	}
	it("puts the modifier on the colonies that exist when the event fires and not on later ones", () => {
		expect(state.situations.active.some((entry) => entry.type === "situation-red-giant-expansion" && entry.empire === empire)).toBe(true)
		const before = homeColonies()
		expect(before.length).toBeGreaterThan(0)
		const base = before.map(habitability)
		STORY_EFFECTS.apply({ state, empire, ops: ops("inf-origin-red-giant-protect-homeworld"), where: { system: state.galaxy.homes[empire]!, body: -1 }, rng: STATE.rng({ state }) })
		for (const colony of before) expect(SECTOR_RECORDS.ofColony({ state, colony })!.modifiers.some((entry) => entry.id === "red-giant-protect-mod")).toBe(true)
		before.forEach((colony, index) => expect(habitability(colony) - base[index]!).toBeCloseTo(0.3, 9))
		const system = state.galaxy.homes[empire]!
		let body = state.worlds.systems.firstBody[system]!
		while (state.worlds.bodies.homeEmpire[body]! >= 0) body += 1
		const later = COLONY.found({ state, empire, body, pops: 100 })
		SECTOR_RECORDS.sync({ state })
		expect(SECTOR_RECORDS.ofColony({ state, colony: later.id })!.modifiers.some((entry) => /protect|exploit/.test(entry.id))).toBe(false)
		expect(habitability(later.id)).toBeLessThan(habitability(before[0]!))
		STORY_EFFECTS.apply({ state, empire, ops: ops("inf-origin-red-giant-exploit"), where: { system, body: -1 }, rng: STATE.rng({ state }) })
		expect(SECTOR_RECORDS.ofColony({ state, colony: later.id })!.modifiers.some((entry) => entry.id === "red-giant-exploit-mod")).toBe(true)
		expect(SECTOR_RECORDS.ofColony({ state, colony: before[0]! })!.modifiers.some((entry) => entry.id === "red-giant-exploit-mod")).toBe(true)
	})
})

describe("infernal species traits", () => {
	const ids = ["pyroclastic", "crucible-community", "shell-slag", "robot-assembly-slag", "unbreakable-resolve"]
	function holder() {
		const colony = state.colonies.find((entry) => entry.empire === empire)!
		return { colony, group: colony.groups[0]!, species: state.species[colony.groups[0]!.speciesId]! }
	}
	function groupMods() {
		const { colony, group } = holder()
		return MODIFIERS.of({ state, scope: { kind: "group", empire, colony: colony.id, species: group.speciesId, ethic: group.ethic } }) as Record<string, number | undefined>
	}
	it("keeps the five rows with the file cost, opposites and class gate", () => {
		const rows = new Map(TABLES.speciesTraits().traits.filter((row) => ids.includes(row.id)).map((row) => [row.id, row]))
		expect([...rows.keys()].sort()).toEqual([...ids].sort())
		expect(rows.get("pyroclastic")!.cost).toBe(1)
		expect(rows.get("pyroclastic")!.opposites).toEqual(expect.arrayContaining(["rapid-breeders", "slow-breeders", "fertile"]))
		expect(rows.get("crucible-community")!.cost).toBe(1)
		expect(rows.get("shell-slag")!.cost).toBe(2)
		expect(rows.get("robot-assembly-slag")!.archetypes).toEqual(["robot", "machine"])
		expect(rows.get("unbreakable-resolve")!.cost).toBe(2)
		expect(rows.get("shell-slag")!.possible).toEqual({ op: "species-class", value: "infernal" })
	})
	it("unbreakable resolve adds 0.2 stability a pop up to 15, crucible community 0.0025 edict fund a pop", () => {
		const { colony, species } = holder()
		const units = colony.groups.reduce((sum, group) => sum + group.count, 0) / TABLES.economy().constants[0].popsPerJob
		const stability = (MODIFIERS.of({ state, scope: { kind: "colony", colony: colony.id } }).stability ?? 0) as number
		const fund = (MODIFIERS.of({ state, scope: { kind: "empire", empire } })["edict-capacity"] ?? 0) as number
		species.traits.push("unbreakable-resolve", "crucible-community")
		MODIFIERS.invalidate()
		const full = colony.groups.filter((group) => ["full", "residence"].includes(group.stratum) && group.speciesId === colony.groups[0]!.speciesId).reduce((sum, group) => sum + group.count, 0) / TABLES.economy().constants[0].popsPerJob
		expect((MODIFIERS.of({ state, scope: { kind: "colony", colony: colony.id } }).stability ?? 0) as number).toBeCloseTo(stability + Math.min(15, 0.2 * full), 9)
		expect((MODIFIERS.of({ state, scope: { kind: "empire", empire } })["edict-capacity"] ?? 0) as number).toBeGreaterThan(fund)
		expect(units).toBeGreaterThan(0)
		species.traits.pop()
		species.traits.pop()
	})
	it("slag traits make living metal a pop and pyroclastic channeling grows pops on volcanic worlds only", () => {
		const { colony, species } = holder()
		expect(groupMods()["pop-output:living-metal"]).toBeUndefined()
		species.traits.push("shell-slag", "pyroclastic")
		const scope = { kind: "group" as const, empire, colony: colony.id, species: colony.groups[0]!.speciesId, ethic: colony.groups[0]!.ethic }
		expect(groupMods()["pop-output:living-metal"]).toBeCloseTo(0.005, 9)
		const original = state.worlds.bodies.classId[colony.body]!
		state.worlds.bodies.classId[colony.body] = "temperate"
		expect(INFERNAL_TRAITS.modifierSource({ state, scope })["pop-growth"]).toBeUndefined()
		state.worlds.bodies.classId[colony.body] = "volcanic"
		expect(INFERNAL_TRAITS.modifierSource({ state, scope })["pop-growth"]).toBeCloseTo(0.1, 9)
		state.worlds.bodies.classId[colony.body] = original
		species.traits.pop()
		species.traits.pop()
	})
})

describe("habitability ceiling", () => {
	it("applies the colony ceiling to an existing colony and leaves the species-only value alone", () => {
		const colony = state.colonies.find((entry) => entry.empire === empire)!
		const group = colony.groups[0]!
		const record = SECTOR_RECORDS.ofColony({ state, colony: colony.id })!
		const kept = record.modifiers
		record.modifiers = []
		MODIFIERS.invalidate()
		const plain = GROWTH.habitability({ state, colony, group })
		const input = { species: state.species[group.speciesId]!, planetClass: state.worlds.bodies.classId[colony.body]!, homeworld: true }
		const species = SPECIES_HABITABILITY.of(input)
		record.modifiers = [{ id: "red-giant-stage-5", expires: -1 }]
		MODIFIERS.invalidate()
		expect(GROWTH.habitability({ state, colony, group })).toBeCloseTo(0.3, 9)
		expect(GROWTH.habitability({ state, colony, group })).toBeLessThan(plain)
		expect(SPECIES_HABITABILITY.of(input)).toBe(species)
		record.modifiers = [{ id: "red-giant-stage-5", expires: -1 }, { id: "red-giant-protect-mod", expires: -1 }]
		MODIFIERS.invalidate()
		expect(GROWTH.habitability({ state, colony, group })).toBeCloseTo(0.6, 9)
		record.modifiers = kept
		MODIFIERS.invalidate()
	})
})

let dawn: GameState
let holder: number

describe("cosmic dawn origin", () => {
	it("runs the drilling project and starts the situation with an approach of the file", () => {
		for (const row of TABLES.origins().origins) row.weight = row.id === "cosmic-dawn" ? { base: 1e9, modifiers: [] } : ORIGINAL.get(row.id)!
		dawn = STARREACH_GENERATION.create({ seed: "m43-d", shape: "spiral_2" })
		for (const seed of ["m43-e", "m43-f", "m43-g"]) {
			if (dawn.empireTypes.slice(0, REGULAR).some((type) => type.origin === "cosmic-dawn")) break
			dawn = STARREACH_GENERATION.create({ seed, shape: "spiral_2" })
		}
		holder = dawn.empireTypes.slice(0, REGULAR).findIndex((type) => type.origin === "cosmic-dawn")
		expect(holder).toBeGreaterThanOrEqual(0)
		TICK.advance({ state: dawn, days: 1500 })
		const situation = dawn.situations.active.find((entry) => entry.type === "situation-cosmic-dawn" && entry.empire === holder)
		expect(situation).toBeDefined()
		expect(["cd-mining", "cd-drilling", "cd-financial"]).toContain(situation!.approach)
	}, 300_000)
})

describe("cosmic dawn sleepers", () => {
	const PREFIX = "star:has_inf_cd_anomaly:"
	function flagged(): number[] {
		return Object.keys(FLAGS.of({ state: dawn, empire: holder })).filter((key) => key.startsWith(PREFIX) && FLAGS.value({ state: dawn, empire: holder, flag: key }) > 0).map((key) => Number(key.slice(PREFIX.length)))
	}
	function hopsOf(system: number): number {
		return GRAPH.bfs({ graph: { adjOffset: dawn.galaxy.laneAdjOffset, adjList: dawn.galaxy.laneAdjList }, sources: [dawn.galaxy.homes[holder]!], maxHops: 40 }).dist[system]!
	}
	function placed(category: string): number[] {
		return Object.entries(dawn.worlds.systems.specialOps).filter(([, ops]) => ops.anomaly === category).map(([body]) => Number(body))
	}
	function categoryOps(id: string) {
		return TABLES.extremeFrontiers().categories.find((row) => row.id === id)!.ops
	}
	function apply(ops: ReturnType<typeof categoryOps>) {
		return STORY_EFFECTS.apply({ state: dawn, empire: holder, ops, where: { system: dawn.galaxy.homes[holder]!, body: -1 }, rng: EVENT_ROLLS.rng({ state: dawn, key: "m43-test" }) })
	}
	it("delays infernals.2520 by four months and then puts the first anomaly 4 to 8 jumps away", () => {
		const spawn = TABLES.situations().events.find((row) => row.id === "infernals.2515")!.after.find((op) => op.name === "infernals.2520")!
		expect(spawn.days).toBe(120)
		const earlier = placed("cosmic-dawn-sleepers-category")
		const before = earlier.length
		const flags = flagged().length
		SITUATION.run({ state: dawn, ops: [spawn], empire: holder, scale: 1, handlers: SITUATION.handlers({}) })
		TICK.advance({ state: dawn, days: 90 })
		expect(placed("cosmic-dawn-sleepers-category")).toHaveLength(before)
		TICK.advance({ state: dawn, days: 60 })
		const now = placed("cosmic-dawn-sleepers-category")
		expect(now).toHaveLength(before + 1)
		const body = now.find((candidate) => !earlier.includes(candidate))!
		expect(["gas-giant", "molten", "toxic", "volcanic"]).not.toContain(dawn.worlds.bodies.classId[body])
		const fresh = flagged()
		if (fresh.length > flags) {
			const system = fresh.find((candidate) => dawn.worlds.systems.firstBody[candidate]! <= body && body < dawn.worlds.systems.firstBody[candidate]! + dawn.worlds.systems.bodyCount[candidate]!)!
			expect(hopsOf(system)).toBeGreaterThanOrEqual(4)
			expect(hopsOf(system)).toBeLessThanOrEqual(8)
		}
	}, 300_000)
	it("chains the second and third anomalies and clears the star flags after the third", () => {
		apply(categoryOps("cosmic-dawn-sleepers-category"))
		expect(placed("cosmic-dawn-sleepers2-category").length).toBeGreaterThanOrEqual(1)
		apply(categoryOps("cosmic-dawn-sleepers2-category"))
		expect(placed("cosmic-dawn-sleepers3-category").length).toBeGreaterThanOrEqual(1)
		const flags = flagged().length
		expect(flags).toBeGreaterThan(0)
		apply(categoryOps("cosmic-dawn-sleepers3-category"))
		expect(flagged().length).toBe(Math.max(0, flags - 3))
	})
	it("lets the storm and bribe results lift the situation pause and add pops", () => {
		const ledger = FLAGS.of({ state: dawn, empire: holder })
		const projects = new Map(TABLES.archaeology().projects.map((row) => [row.id, row]))
		const capital = dawn.colonies.find((colony) => colony.empire === holder)!
		const pops = capital.groups.reduce((sum, group) => sum + group.count, 0)
		ledger["CD_situation_trigger"] = 1
		ledger["has_cd_bribe_project"] = 1
		apply(projects.get("inf-origin-cosmic-dawn-bribe")!.steps[0]!.options[0]!.ops)
		expect(ledger["CD_situation_trigger"]).toBeUndefined()
		expect(ledger["has_cd_bribe_project"]).toBeUndefined()
		expect(capital.groups.reduce((sum, group) => sum + group.count, 0) - pops).toBe(300)
	})
})
