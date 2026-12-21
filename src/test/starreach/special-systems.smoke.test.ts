import { beforeAll, describe, expect, it } from "vitest"
import { GRAPH } from "@/model/shared/graph"
import { ACTOR_ROSTER } from "@/model/starreach/actors/roster"
import { COMMANDS } from "@/model/starreach/commands"
import { SPAWN } from "@/model/starreach/events/spawn"
import { FLAGS } from "@/model/starreach/flags"
import { STARREACH_GENERATION } from "@/model/starreach/generation"
import { KNOWLEDGE } from "@/model/starreach/knowledge"
import { MEGASTRUCTURES } from "@/model/starreach/megastructures"
import type { GameState } from "@/model/starreach/state/types"
import { SITUATION } from "@/model/starreach/situations"
import { TABLES } from "@/model/starreach/tables"
import type { TemplateEntry, TemplateSatellite } from "@/model/starreach/tables/types"
import { TICK } from "@/model/starreach/tick"
import { REGISTRY } from "@/model/starreach/tick/registry"

const DAYS_PER_MONTH = 30
const SEEDS = ["m24-a", "m24-b", "m24-c", "m24-d", "m24-e", "m24-f"]
const SPECIAL = TABLES.specialSystems()
const IDS = new Set(SPECIAL.spawns.map((row) => row.id))
const states = new Map<string, GameState>()

function homeJumps(state: GameState): Int32Array {
	const { galaxy } = state
	return GRAPH.bfs({ graph: { adjOffset: galaxy.laneAdjOffset, adjList: galaxy.laneAdjList }, sources: [...galaxy.homes.slice(0, TABLES.galaxySize().scenario[0].numEmpireDefault)], maxHops: Number.MAX_SAFE_INTEGER }).dist
}

function systemsOf(state: GameState, id: string): number[] {
	return state.worlds.systems.template.flatMap((template, system) => (template === id ? [system] : []))
}

beforeAll(() => {
	REGISTRY.installAll()
	for (const seed of SEEDS) states.set(seed, STARREACH_GENERATION.create({ seed, shape: "spiral_2" }))
}, 300_000)

describe("special-systems table", () => {
	it("gives every spawn row a body template and every monster a ship class", () => {
		const templates = new Set([...TABLES.systemTemplates().templates, ...SPECIAL.templates].map((row) => row.id))
		const classes = new Set([...TABLES.actors().shipClasses, ...TABLES.fauna().shipClasses, ...SPECIAL.shipClasses, ...SPECIAL.hullClasses].map((row) => row.id))
		for (const spawn of SPECIAL.spawns) expect(templates.has(spawn.id), spawn.id).toBe(true)
		for (const row of [...TABLES.systemTemplates().templates.filter((entry) => entry.group === "guardian"), ...SPECIAL.templates]) {
			for (const monster of row.monsters ?? []) expect(classes.has(monster.design), `${row.id} ${monster.design}`).toBe(true)
		}
	})

	it("references only known planet classes and deposits", () => {
		const planetClasses = new Set(TABLES.planetClasses().classes.map((row) => row.id))
		const deposits = new Set(TABLES.deposits().deposits.map((row) => row.id))
		const check = (entries: readonly (TemplateEntry | TemplateSatellite)[], id: string): void => {
			for (const entry of entries) {
				if (entry.kind === "change-orbit" || entry.kind === "neighbor") continue
				if (entry.class !== "" && !/^(star|random.*|ideal.*|list)$/.test(entry.class)) expect(planetClasses.has(entry.class), `${id} ${entry.class}`).toBe(true)
				for (const deposit of entry.ops?.deposits ?? []) expect(deposits.has(deposit), `${id} ${deposit}`).toBe(true)
				if (entry.kind === "planet") check(entry.satellites, id)
			}
		}
		for (const row of SPECIAL.templates) {
			check(row.sequence, row.id)
			for (const deposit of row.starDeposits) expect(deposits.has(deposit), `${row.id} ${deposit}`).toBe(true)
		}
	})

	it("carries the file spawn odds", () => {
		const byId = new Map(SPECIAL.spawns.map((row) => [row.id, row]))
		expect(byId.get("trappist")!.scaledSpawnChance).toBe(10)
		expect(byId.get("crystal-manufactory")!.spawnChance).toBe(25)
		expect(byId.get("unique-1")!.spawnChance).toBe(25)
		expect(byId.get("stewarts-resolve")!.scaledSpawnChance).toBe(9)
		expect(byId.get("guardians-stellarites")!.scaledSpawnChance).toBe(8)
		expect(SPECIAL.spawns.filter((row) => row.maxInstances > 1 && row.group !== "distant-stars")).toEqual([])
	})
})

describe("special-system placement", () => {
	it("places each template at most once, away from the homes", () => {
		for (const [seed, state] of states) {
			const jumps = homeJumps(state)
			const guardianMin = TABLES.actors().constants[0].guardianSystemMinJumps
			for (const spawn of SPECIAL.spawns) {
				const found = systemsOf(state, spawn.id)
				expect(found.length, `${seed} ${spawn.id}`).toBeLessThanOrEqual(Math.max(1, spawn.maxInstances + (spawn.spawnChance > 0 && spawn.maxInstances > 1 ? 1 : 0)))
				for (const system of found.filter((entry) => jumps[entry]! >= 0 || !spawn.id.startsWith("lcluster"))) expect(jumps[system]!, `${seed} ${spawn.id}`).toBeGreaterThanOrEqual(spawn.group === "guardian" ? guardianMin : SPECIAL.constants[0].avoidHomeJumps + 1)
			}
		}
	})

	it("places a plausible number of special systems per galaxy", () => {
		for (const state of states.values()) {
			const count = state.worlds.systems.template.filter((id) => IDS.has(id)).length
			expect(count).toBeGreaterThanOrEqual(10)
			expect(count).toBeLessThanOrEqual(80)
		}
	})

	it("builds the template's bodies and deposits", () => {
		const state = [...states.values()].find((entry) => systemsOf(entry, "stewarts-resolve").length > 0)!
		const [system] = systemsOf(state, "stewarts-resolve")
		expect(state.worlds.systems.starClass[system!]).toBe("quaternary-1")
		const first = state.worlds.systems.firstBody[system!]!
		const stars = Array.from({ length: state.worlds.systems.bodyCount[system!]! }, (_, offset) => first + offset).filter((body) => state.worlds.bodies.primaryStar[body] === 1)
		expect(stars.length).toBe(4)
		for (const star of stars) expect(state.worlds.deposits.deposits[star]!.some((id) => id.startsWith("energy-"))).toBe(true)
	})
})

describe("guardians and monsters", () => {
	it("holds a guardian actor in every monster-bearing special system", () => {
		const withMonsters = new Set([...TABLES.systemTemplates().templates.filter((row) => row.group === "guardian"), ...SPECIAL.templates].filter((row) => (row.monsters?.length ?? 0) > 0).map((row) => row.id))
		for (const [seed, state] of states) {
			const records = ACTOR_ROSTER.ofKind({ state, kind: "guardian" })
			const expected = state.worlds.systems.template.filter((id) => withMonsters.has(id)).length
			expect(records.length, seed).toBe(expected)
			for (const record of records) expect(state.worlds.systems.template[state.galaxy.homes[record.empire]!], seed).toBe(record.type)
		}
	})

	it("holds the leviathans the event files spawn on first entry", () => {
		const designs = new Set(states.size === 0 ? [] : [...states.values()].flatMap((state) => state.fleets.fleets.filter((fleet) => ACTOR_ROSTER.kindOf({ state, empire: fleet.empire }) === "guardian").map((fleet) => state.worlds.systems.template[fleet.system]!)))
		expect([...designs].some((id) => id.startsWith("guardians-"))).toBe(true)
	})
})

describe("anomaly study chains", () => {
	it("starts a guaranteed chain at the flagged body on survey", () => {
		for (const state of states.values()) {
			const entry = Object.entries(state.worlds.systems.specialOps).find(([, ops]) => ops.anomaly !== "")
			if (entry === undefined) continue
			const body = Number(entry[0])
			const system = state.worlds.bodies.system[body]!
			SPAWN.surveyed({ state, surveyed: [{ empire: 0, system }] })
			const chain = state.events.chains.find((row) => row.body === body)!
			expect(chain.kind).toBe("anomaly")
			expect(chain.level).toBe(entry[1].anomalyLevel)
			return
		}
		throw new Error("no seed rolled an anomaly system")
	})
})

describe("ruins", () => {
	function withRuin(): { state: GameState; site: GameState["megastructures"]["sites"][number] } {
		for (const state of states.values()) {
			const site = state.megastructures.sites.find((row) => row.stage.endsWith("-ruined"))
			if (site === undefined) continue
			const copy = structuredClone(state)
			return { state: copy, site: copy.megastructures.sites.find((row) => row.id === site.id)! }
		}
		throw new Error("no seed rolled a ruins system")
	}

	it("places ruined sites unowned, outside the build path", () => {
		const { site } = withRuin()
		expect(site.empire).toBe(-1)
		expect(site.target).toBe("")
		const entries = MEGASTRUCTURES.entryStages(site.family).map((stage) => stage.id)
		expect(entries).not.toContain(site.stage)
	})

	it("lets only the system owner restore a ruin, and only with the tech", () => {
		const { state, site } = withRuin()
		expect(MEGASTRUCTURES.upgradesOf(site.stage).length).toBeGreaterThan(0)
		const command = { kind: "upgrade-megastructure", empire: 0, site: site.id, stage: MEGASTRUCTURES.upgradesOf(site.stage)[0]!.id } as const
		state.galaxy.systemOwner[site.system] = 1
		expect(COMMANDS.validate({ state, command })).toEqual({ accepted: false, reason: "not-owner" })
		state.galaxy.systemOwner[site.system] = 0
		expect(COMMANDS.validate({ state, command })).toEqual({ accepted: false, reason: "missing-tech" })
	})

	it("claims the site on restoration, takes the file's days and then yields the restored stage", () => {
		const { state, site } = withRuin()
		const stage = MEGASTRUCTURES.upgradesOf(site.stage)[0]!
		state.galaxy.systemOwner[site.system] = 0
		MEGASTRUCTURES.apply({ state, command: { kind: "upgrade-megastructure", empire: 0, site: site.id, stage: stage.id } })
		expect(site.empire).toBe(0)
		expect(site.target).toBe(stage.id)
		expect(site.remaining).toBe(MEGASTRUCTURES.daysOf({ state, empire: 0, stage }))
		for (let day = 0; day < stage.buildDays; day++) MEGASTRUCTURES.day({ state })
		expect(site.stage).toBe(stage.id)
		const income = MEGASTRUCTURES.income({ state, empire: 0 })
		for (const [resource, amount] of Object.entries(stage.produces)) expect(income[resource as keyof typeof income]).toBeGreaterThanOrEqual(amount - (stage.upkeep[resource] ?? 0))
	})
})

describe("guardian kills", () => {
	it("has the celebration situation the slain-guardian hook starts", () => {
		expect(SITUATION.row({ type: "leviathan-celebration-opportunity" }).id).toBe("leviathan-celebration-opportunity")
	})
})

describe("country focus flags", () => {
	it("raises encountered_leviathan on surveying a leviathan system and curator flags from deals", () => {
		const state = structuredClone([...states.values()].find((entry) => entry.worlds.systems.template.some((id) => id === "guardians-dragon" || id === "guardians-horror" || id === "guardians-wraith" || id === "guardians-hive" || id === "guardians-stellarites"))!)
		const leviathan = ACTOR_ROSTER.ofKind({ state, kind: "guardian" }).find((record) => ["guardians-dragon", "guardians-horror", "guardians-wraith", "guardians-hive", "guardians-stellarites"].includes(record.type))!
		expect(FLAGS.value({ state, empire: 0, flag: "encountered_leviathan" })).toBe(0)
		KNOWLEDGE.markSurveyed({ state, empire: 0, system: state.galaxy.homes[leviathan.empire]! })
		TICK.advance({ state, days: DAYS_PER_MONTH })
		expect(FLAGS.value({ state, empire: 0, flag: "encountered_leviathan" })).toBe(1)
		expect(FLAGS.value({ state, empire: 0, flag: "curator_insight_obtained" })).toBe(0)
		state.actors.enclaves.deals.push({ empire: 0, enclave: 0, offer: "curator-insight", until: 1000 })
		TICK.advance({ state, days: DAYS_PER_MONTH })
		expect(FLAGS.value({ state, empire: 0, flag: "curator_insight_obtained" })).toBe(1)
	})
})
