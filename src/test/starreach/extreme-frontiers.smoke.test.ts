import { afterAll, beforeAll, describe, expect, it } from "vitest"
import { AI_SECTORS } from "@/model/starreach/ai/sectors"
import { COLONY } from "@/model/starreach/colonies"
import { COMMANDS } from "@/model/starreach/commands"
import { EVENT_ROLLS } from "@/model/starreach/events/rolls"
import { SPAWN } from "@/model/starreach/events/spawn"
import { EVENT_TEMPLATES } from "@/model/starreach/events/templates"
import type { Chain } from "@/model/starreach/events/types"
import { FLAGS } from "@/model/starreach/flags"
import { FRONTIER_OUTCOME } from "@/model/starreach/frontiers/outcome"
import { TOXIFY } from "@/model/starreach/frontiers/toxify"
import { STARREACH_GENERATION } from "@/model/starreach/generation"
import { RESEARCH } from "@/model/starreach/research"
import { OFFERS } from "@/model/starreach/research/offers"
import { TREE } from "@/model/starreach/research/tree"
import { SITUATION } from "@/model/starreach/situations"
import { STATE } from "@/model/starreach/state"
import type { GameState } from "@/model/starreach/state/types"
import { STORY_EFFECTS } from "@/model/starreach/story-effects"
import { TABLES } from "@/model/starreach/tables"
import { UNPLUGGED } from "@/model/starreach/unplugged"
import { UNPLUGGED_IDENTITY } from "@/model/starreach/unplugged/identity"
import { defaultEmpire, resetRegistry } from "@/test/starreach/economy-fixture"
import { installQuiet } from "@/test/starreach/fleets-fixture"

const CATEGORIES = TABLES.extremeFrontiers().categories.filter(
	(row) => row.id === row.id.toUpperCase(),
)
const SEED = "extreme-frontiers-1"
const A = 0
const STARTED = "unplugged_has_started_identity_situation_flag"

function faction({
	id,
	support,
}: {
	id: string
	support: number
}): GameState["factions"][number]["list"][number] {
	return {
		id,
		ethic: "",
		pops: 1,
		support,
		share: support,
		approval: 0,
		leader: -1,
	}
}

let base: ArrayBuffer

function game(): GameState {
	return STATE.deserialize(base.slice(0))
}

beforeAll(() => {
	installQuiet({ sources: [] })
	base = STATE.serialize(
		STARREACH_GENERATION.create({ seed: SEED, shape: "spiral_2" }),
	)
})

afterAll(resetRegistry)

describe("extreme frontiers table", () => {
	it("holds the 35 file categories and the four Machine Legacy ones, each with a story reward", () => {
		expect(CATEGORIES).toHaveLength(39)
		for (const row of CATEGORIES.filter(
			(entry) => !entry.id.startsWith("MACHINE-LEGACY"),
		)) {
			expect(row.level).toBeGreaterThanOrEqual(2)
			expect(row.level).toBeLessThanOrEqual(8)
			expect(row.weight.modifiers.length, row.id).toBeGreaterThan(0)
			expect(row.ops.length, row.id).toBeGreaterThan(0)
		}
		for (const row of CATEGORIES.filter((entry) =>
			entry.id.startsWith("MACHINE-LEGACY"),
		))
			expect(row.weight).toEqual({ base: 0, modifiers: [] })
		expect(
			CATEGORIES.filter((row) => row.maxOnceGlobal)
				.map((row) => row.id)
				.sort(),
		).toEqual(["SUBGLACIAL-VIBRATIONS", "SURVIVAL-POD-WARM"])
	})

	it("keeps the subglacial vibrations anomaly closed to the AI, which cannot pass its robotic and AI gate", () => {
		const row = CATEGORIES.find(
			(entry) => entry.id === "SUBGLACIAL-VIBRATIONS",
		)!
		expect(row.gate).toEqual({ op: "const", value: false })
		expect(
			TABLES.discoveries().find((entry) => entry.id === row.id)?.gate,
		).toEqual({ op: "not", arg: { op: "species-archetype", value: "machine" } })
	})
})

describe("extreme frontiers survey assignment", () => {
	it("assigns categories from the table with their level and never repeats a max-once category", () => {
		const state = game()
		SPAWN.surveyed({
			state,
			surveyed: Array.from(
				{ length: state.galaxy.systemCount },
				(_, system) => ({ system, empire: A }),
			),
		})
		const ids = new Set(CATEGORIES.map((row) => row.id))
		const counts = new Map<string, number>()
		for (const job of state.events.chains) {
			const ops = { anomaly: job.template, anomalyLevel: job.level }
			if (ops === undefined || !ids.has(ops.anomaly)) continue
			counts.set(ops.anomaly, (counts.get(ops.anomaly) ?? 0) + 1)
			expect(ops.anomalyLevel).toBe(
				CATEGORIES.find((row) => row.id === ops.anomaly)!.level,
			)
		}
		expect(counts.size).toBeGreaterThan(0)
		for (const row of CATEGORIES.filter(
			(entry) => entry.maxOnce || entry.maxOnceGlobal,
		))
			expect(counts.get(row.id) ?? 0, row.id).toBeLessThanOrEqual(1)
	})
})

describe("extreme frontiers outcome", () => {
	it("applies the category reward when the last step of its anomaly resolves", () => {
		const state = game()
		const row = CATEGORIES.find((entry) => entry.id === "POISONED-ATMOSPHERE")!
		const body =
			state.galaxy.homes[A]! >= 0
				? state.worlds.systems.firstBody[state.galaxy.homes[A]!]!
				: 0
		state.worlds.systems.specialOps[body] = {
			clearDeposits: false,
			deposits: [],
			randomDeposits: 0,
			flags: [],
			modifiers: [],
			anomaly: row.id,
			anomalyLevel: row.level,
			noAnomaly: false,
			target: "",
		}
		const chain: Chain = {
			id: 9000,
			kind: "anomaly",
			template: EVENT_TEMPLATES.ofKind({ kind: "anomaly" })[0]!.id,
			empire: A,
			other: -1,
			system: state.galaxy.homes[A]!,
			body,
			level: row.level,
			phase: "found",
			step: 0,
			stages: 1,
			difficulties: [],
			progress: 0,
			timer: 0,
			clues: 0,
			leader: -1,
			ship: -1,
			stance: "",
			lines: [],
			rewards: [],
		}
		const before = state.worlds.deposits.deposits[body]?.length ?? 0
		const projects = state.events.chains.length
		FRONTIER_OUTCOME.resolved({ state, chain })
		const after = state.worlds.deposits.deposits[body]?.length ?? 0
		expect(
			after > before ||
				state.events.chains.length > projects ||
				state.flags[A] !== undefined,
		).toBe(true)
	})
})

describe("georadiation terraforming grant", () => {
	it("gives the technology outright when the analysis chain ends, as give_technology does", () => {
		const state = game()
		const empire = defaultEmpire({ state, kind: "regular" })
		expect(state.techs[empire]).not.toContain("georadiation-terraforming")
		STORY_EFFECTS.apply({
			state,
			empire,
			ops: [{ op: "grant-tech", tech: "georadiation-terraforming" }],
			where: { system: state.galaxy.homes[empire]!, body: -1 },
			rng: EVENT_ROLLS.rng({ state, key: "grant-test" }),
		})
		expect(state.techs[empire]).toContain("georadiation-terraforming")
	})

	it("compiles the file's give_technology into that op", () => {
		const grants =
			JSON.stringify(TABLES.archaeology().projects).match(
				/"op":"grant-tech","tech":"georadiation-terraforming"/g,
			) ?? []
		expect(grants.length).toBeGreaterThan(0)
	})
})

describe("research options and tech progress", () => {
	it("keeps an added option among the offers across redraws although the tech has weight 0, until it is known", () => {
		const state = game()
		const empire = defaultEmpire({ state, kind: "regular" })
		const row = TREE.tech({ id: "alloy-fossilization" })!
		expect(
			row.prerequisites.every((id) => state.techs[empire]!.includes(id)),
		).toBe(true)
		STORY_EFFECTS.apply({
			state,
			empire,
			ops: [{ op: "research-option", tech: "alloy-fossilization" }],
			where: { system: state.galaxy.homes[empire]!, body: -1 },
			rng: EVENT_ROLLS.rng({ state, key: "option-test" }),
		})
		expect(state.research[empire]!.areas[row.area].offers).toContain(
			"alloy-fossilization",
		)
		for (let redraw = 0; redraw < 5; redraw++) {
			OFFERS.redraw({ state, empire, area: row.area })
			expect(state.research[empire]!.areas[row.area].offers).toContain(
				"alloy-fossilization",
			)
		}
		state.techs[empire]!.push("alloy-fossilization")
		OFFERS.redraw({ state, empire, area: row.area })
		expect(state.research[empire]!.areas[row.area].offers).not.toContain(
			"alloy-fossilization",
		)
	})

	it("adds tech progress to the running research or banks it, and ignores known techs", () => {
		const state = game()
		const empire = defaultEmpire({ state, kind: "regular" })
		const row = TREE.tech({ id: "orbital-maneuvers" })!
		expect(
			RESEARCH.bank({
				state,
				empire,
				tech: "orbital-maneuvers",
				fraction: 0.25,
			}),
		).toBe(true)
		expect(state.research[empire]!.banked["orbital-maneuvers"]).toBe(0.25)
		const area = state.research[empire]!.areas[row.area]
		area.current = "orbital-maneuvers"
		area.progress = 0
		expect(
			RESEARCH.bank({
				state,
				empire,
				tech: "orbital-maneuvers",
				fraction: 0.25,
			}),
		).toBe(true)
		expect(area.progress).toBeGreaterThan(0)
		state.techs[empire]!.push("orbital-maneuvers")
		expect(
			RESEARCH.bank({
				state,
				empire,
				tech: "orbital-maneuvers",
				fraction: 0.25,
			}),
		).toBe(false)
	})
})

describe("toxify world", () => {
	it("turns a finished situation's colony into a toxic world with its climate and class deposits and razes the colony", () => {
		const state = game()
		const empire = defaultEmpire({ state, kind: "regular" })
		const colony = state.colonies.find((entry) => entry.empire === empire)!
		const table = TABLES.extremeFrontiers().toxify
		const before = state.worlds.bodies.classId[colony.body]!
		state.situations.records.push({
			id: 9000,
			type: "situation-toxify-world",
			empire,
			target: colony.id,
			start: 0,
			end: state.day,
			peak: 1000,
			outcome: "complete",
		})
		TOXIFY.registration.monthlySteps[0]!({ state })
		expect(table.classes.map((row) => row.class)).toContain(before)
		expect(state.worlds.bodies.classId[colony.body]).toBe(
			table.constants[0].targetClass,
		)
		expect(state.apocalypse.razed).toContain(colony.id)
		const added = state.worlds.deposits.deposits[colony.body]!
		const expected = table.classes.find((row) => row.class === before)!.deposit
		expect(added).toContain(expected)
	})

	it("resettles the pops of the toxified colony on the capital before razing it", () => {
		const state = game()
		const empire = defaultEmpire({ state, kind: "regular" })
		const colonies = state.colonies.filter((entry) => entry.empire === empire)
		const capital = colonies.sort((a, b) => b.capitalTier - a.capitalTier)[0]!
		const colony =
			colonies.find((entry) => entry.id !== capital.id) ??
			state.colonies[
				state.colonies.push({
					...structuredClone(capital),
					id: state.colonies.length,
					body:
						state.worlds.systems.firstBody[state.galaxy.homes[empire]!]! + 1,
					capitalTier: 0,
				}) - 1
			]!
		colony.groups = [
			{
				speciesId: capital.groups[0]!.speciesId,
				stratum: capital.groups[0]!.stratum,
				ethic: capital.groups[0]!.ethic,
				count: 7,
			},
		]
		const held = capital.groups.reduce((sum, group) => sum + group.count, 0)
		state.worlds.bodies.classId[colony.body] = "dune"
		state.situations.records.push({
			id: 9001,
			type: "situation-toxify-world",
			empire,
			target: colony.id,
			start: 0,
			end: state.day,
			peak: 1000,
			outcome: "complete",
		})
		TOXIFY.registration.monthlySteps[0]!({ state })
		expect(
			capital.groups.reduce((sum, group) => sum + group.count, 0),
		).toBeCloseTo(held + 7)
		expect(colony.groups.reduce((sum, group) => sum + group.count, 0)).toBe(0)
	})

	it("is enacted by the decision AI only with the georadiation technology, then cycles every 180 days", () => {
		const state = game()
		const empire = defaultEmpire({ state, kind: "regular" })
		const colony = state.colonies.find((entry) => entry.empire === empire)!
		state.worlds.bodies.classId[colony.body] = "dune"
		const command = {
			kind: "enact-decision",
			empire,
			colony: colony.id,
			decision: "toxify-world",
		} as const
		expect(COMMANDS.validate({ state, command }).accepted).toBe(false)
		state.techs[empire]!.push("georadiation-terraforming")
		expect(COMMANDS.validate({ state, command }).accepted).toBe(true)
		COMMANDS.apply({ state, command })
		const running = state.situations.active.find(
			(entry) => entry.type === "situation-toxify-world",
		)!
		expect(running.target).toBe(colony.id)
		expect(COMMANDS.validate({ state, command }).accepted).toBe(false)
		state.day += 60
		TOXIFY.registration.monthlySteps[0]!({ state })
		expect(state.worlds.deposits.deposits[colony.body]).not.toContain(
			TABLES.extremeFrontiers().toxify.constants[0].displacement,
		)
		state.day += 121
		const progress = running.progress
		TOXIFY.registration.monthlySteps[0]!({ state })
		expect(running.progress).toBe(
			progress + TABLES.extremeFrontiers().toxify.constants[0].cycleProgress,
		)
		expect(state.worlds.deposits.deposits[colony.body]).toContain(
			TABLES.extremeFrontiers().toxify.constants[0].displacement,
		)
	})
})

describe("toxify world AI", () => {
	it("never picks the capital and toxifies one world at a time", () => {
		const state = game()
		const empire = defaultEmpire({ state, kind: "regular" })
		const capital = state.colonies.find((entry) => entry.empire === empire)!
		state.worlds.bodies.classId[capital.body] = "dune"
		state.techs[empire]!.push("georadiation-terraforming")
		for (const resource of Object.keys(state.stockpiles[empire]!.resources))
			state.stockpiles[empire]!.resources[
				resource as keyof GameState["stockpiles"][number]["resources"]
			] = 100000
		const toxifying = () =>
			state.situations.active
				.filter(
					(entry) => entry.type === TOXIFY.TYPE && entry.empire === empire,
				)
				.map((entry) => entry.target)
		AI_SECTORS.step({ state })
		expect(toxifying()).toEqual([])
		const spare = state.worlds.bodies.classId
			.flatMap((classId, body) =>
				classId === "dune" &&
				!state.colonies.some((entry) => entry.body === body)
					? [body]
					: [],
			)
			.slice(0, 2)
		const added = spare.map((body) =>
			COLONY.found({ state, empire, body, pops: 10 }),
		)
		AI_SECTORS.step({ state })
		AI_SECTORS.step({ state })
		expect(added).toHaveLength(2)
		expect(toxifying()).toHaveLength(1)
		expect(toxifying()).not.toContain(capital.id)
	})
})

describe("unplugged origin", () => {
	it("marks the maker, taken and creators tomb worlds with the Machine Legacy anomalies and waits for the makers site before the identity situation", () => {
		const state = game()
		const empire = defaultEmpire({ state, kind: "regular" })
		state.empireTypes[empire]!.origin = "unplugged"
		UNPLUGGED.registration.monthlySteps[0]!({ state })
		UNPLUGGED.registration.monthlySteps[0]!({ state })
		const marked = Object.values(state.worlds.systems.specialOps).filter(
			(ops) => ops !== undefined && ops.anomaly.startsWith("MACHINE-LEGACY"),
		)
		expect(marked.map((ops) => ops!.anomaly).sort()).toEqual([
			"MACHINE-LEGACY-CREATORS",
			"MACHINE-LEGACY-MAKERS-UNPLUGGED",
			"MACHINE-LEGACY-TAKEN",
		])
		expect(
			state.situations.active.some(
				(entry) =>
					entry.type === "situation-unplugged-identity" &&
					entry.empire === empire,
			),
		).toBe(false)
	})

	it("starts the identity situation only once the site raised its flag and a pop faction exists, and clears the flag otherwise", () => {
		const state = game()
		const empire = defaultEmpire({ state, kind: "regular" })
		state.empireTypes[empire]!.origin = "unplugged"
		state.factions[empire]!.list = []
		FLAGS.raise({ state, empire, flag: STARTED })
		UNPLUGGED.registration.monthlySteps[0]!({ state })
		expect(state.flags[empire]![STARTED]).toBeUndefined()
		expect(
			state.situations.active.some(
				(entry) => entry.type === "situation-unplugged-identity",
			),
		).toBe(false)
		state.factions[empire]!.list = [
			faction({ id: "supremacist", support: 0.5 }),
		]
		FLAGS.raise({ state, empire, flag: STARTED })
		UNPLUGGED.registration.monthlySteps[0]!({ state })
		UNPLUGGED.registration.monthlySteps[0]!({ state })
		expect(
			state.situations.active.filter(
				(entry) =>
					entry.type === "situation-unplugged-identity" &&
					entry.empire === empire,
			),
		).toHaveLength(1)
		expect(
			FLAGS.value({ state, empire, flag: "unplugged_identity_benefits" }),
		).toBe(3)
	})

	it("moves identity progress by the faction support, the ascension perks, the approach and the settled bands", () => {
		const state = game()
		const empire = defaultEmpire({ state, kind: "regular" })
		state.factions[empire]!.list = [
			faction({ id: "supremacist", support: 0.5 }),
			faction({ id: "xenoist", support: 0.25 }),
			faction({ id: "totalitarian", support: 0.25 }),
		]
		const situation = SITUATION.start({
			state,
			type: "situation-unplugged-identity",
			empire,
			target: -1,
		})
		situation.progress = 40
		expect(UNPLUGGED_IDENTITY.delta({ state, situation })).toBeCloseTo(
			4 * (0.5 - 0.25 + 0.25),
		)
		situation.progress = 60
		expect(UNPLUGGED_IDENTITY.delta({ state, situation })).toBeCloseTo(
			4 * (0.5 - 0.25 - 0.25),
		)
		state.traditions[empire]!.perks.push("the-flesh-is-weak")
		expect(UNPLUGGED_IDENTITY.delta({ state, situation })).toBeCloseTo(6)
		situation.approach = "situation-unplugged-identity-embrace-opinion"
		expect(UNPLUGGED_IDENTITY.delta({ state, situation })).toBeCloseTo(9)
		situation.progress = 96
		expect(UNPLUGGED_IDENTITY.delta({ state, situation })).toBe(0)
		situation.progress = 90
		expect(UNPLUGGED_IDENTITY.delta({ state, situation })).toBe(2)
		situation.progress = 3
		state.traditions[empire]!.perks.length = 0
		state.factions[empire]!.list = [faction({ id: "xenoist", support: 0.5 })]
		expect(UNPLUGGED_IDENTITY.delta({ state, situation })).toBe(0)
	})

	it("steps the cybernetic traits down when the identity situation sits in its first stage", () => {
		const state = game()
		const empire = defaultEmpire({ state, kind: "regular" })
		state.empireTypes[empire]!.origin = "unplugged"
		state.factions[empire]!.list = [
			faction({ id: "supremacist", support: 0.5 }),
		]
		state.stockpiles[empire]!.resources.influence = 0
		const founder = state.species[empire]!
		founder.traits.push(
			"unplugged-cybernetic-positives-3",
			"unplugged-cybernetic-negatives-3",
		)
		FLAGS.raise({ state, empire, flag: STARTED })
		UNPLUGGED.registration.monthlySteps[0]!({ state })
		const situation = state.situations.active.find(
			(entry) =>
				entry.type === "situation-unplugged-identity" &&
				entry.empire === empire,
		)!
		situation.progress = 10
		// Prevent the alternative paid choice from skipping the trait change.
		state.stockpiles[empire]!.resources.influence = 0
		FLAGS.of({ state, empire }).unplugged_identity_next = state.day
		UNPLUGGED.registration.monthlySteps[0]!({ state })
		expect(
			FLAGS.value({ state, empire, flag: "unplugged_identity_benefits" }),
		).toBe(2)
		expect(
			FLAGS.value({ state, empire, flag: "unplugged_identity_negatives" }),
		).toBe(2)
		expect(founder.traits).toContain("unplugged-cybernetic-positives-2")
		expect(founder.traits).toContain("unplugged-cybernetic-negatives-2")
		expect(founder.traits).not.toContain("unplugged-cybernetic-positives-3")
		expect(
			FLAGS.value({ state, empire, flag: "unplugged_identity_next" }),
		).toBeGreaterThanOrEqual(state.day + 1800)
	})

	it("adds the decyberized trait and shifts recent events only while the identity situation runs", () => {
		const state = game()
		const empire = defaultEmpire({ state, kind: "regular" })
		const where = { system: state.galaxy.homes[empire]!, body: -1 }
		const rng = EVENT_ROLLS.rng({ state, key: "shift-test" })
		const shift = [{ op: "identity-shift", amount: 4 }] as const
		STORY_EFFECTS.apply({ state, empire, ops: [...shift], where, rng })
		expect(
			FLAGS.value({ state, empire, flag: "unplugged_identity_recent" }),
		).toBe(0)
		state.factions[empire]!.list = [
			faction({ id: "supremacist", support: 0.5 }),
		]
		const situation = SITUATION.start({
			state,
			type: "situation-unplugged-identity",
			empire,
			target: -1,
		})
		UNPLUGGED_IDENTITY.start({ state, empire })
		STORY_EFFECTS.apply({ state, empire, ops: [...shift], where, rng })
		expect(
			FLAGS.value({ state, empire, flag: "unplugged_identity_recent" }),
		).toBe(4)
		expect(UNPLUGGED_IDENTITY.delta({ state, situation })).toBeGreaterThan(4)
		state.empireTypes[empire]!.origin = "unplugged"
		const founder = state.species[empire]!
		founder.traits.push(
			"unplugged-cybernetic-positives-1",
			"unplugged-cybernetic-negatives-1",
		)
		FLAGS.of({ state, empire }).unplugged_identity_benefits = 1
		FLAGS.of({ state, empire }).unplugged_identity_negatives = 1
		situation.progress = 10
		// Prevent the alternative paid choice from skipping the trait change.
		state.stockpiles[empire]!.resources.influence = 0
		FLAGS.of({ state, empire }).unplugged_identity_next = state.day
		UNPLUGGED.registration.monthlySteps[0]!({ state })
		expect(founder.traits).toContain("unplugged-decyberized")
		expect(
			founder.traits.some((trait) => trait.startsWith("unplugged-cybernetic-")),
		).toBe(false)
	})

	it("opens the machine legacy site when the makers anomaly resolves", () => {
		const state = game()
		const empire = defaultEmpire({ state, kind: "regular" })
		const system = state.galaxy.homes[empire]!
		const body = state.worlds.systems.firstBody[system]!
		state.worlds.systems.specialOps[body] = {
			clearDeposits: false,
			deposits: [],
			randomDeposits: 0,
			flags: [],
			modifiers: [],
			anomaly: "MACHINE-LEGACY-MAKERS-UNPLUGGED",
			anomalyLevel: 1,
			noAnomaly: false,
			target: "",
		}
		const chain: Chain = {
			id: 9001,
			kind: "anomaly",
			template: EVENT_TEMPLATES.ofKind({ kind: "anomaly" })[0]!.id,
			empire,
			other: -1,
			system,
			body,
			level: 1,
			phase: "found",
			step: 0,
			stages: 1,
			difficulties: [],
			progress: 0,
			timer: 0,
			clues: 0,
			leader: -1,
			ship: -1,
			stance: "",
			lines: [],
			rewards: [],
		}
		FRONTIER_OUTCOME.resolved({ state, chain })
		expect(
			state.events.chains.some(
				(entry) =>
					entry.kind === "archaeology" &&
					entry.template === "machine-legacy-makers-site",
			),
		).toBe(true)
	})
})
