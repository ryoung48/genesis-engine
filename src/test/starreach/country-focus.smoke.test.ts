import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest"
import { FLAG_DERIVED } from "@/model/starreach/flags/derived"
import { FLAGS } from "@/model/starreach/flags"
import { FOCUS } from "@/model/starreach/focus"
import { STARREACH_GENERATION } from "@/model/starreach/generation"
import { STATE } from "@/model/starreach/state"
import type { GameState } from "@/model/starreach/state/types"
import { TABLES } from "@/model/starreach/tables"
import type { Predicate } from "@/model/starreach/tables/types"
import { REGISTRY } from "@/model/starreach/tick/registry"
import type { DomainRegistration } from "@/model/starreach/tick/registry/types"
import { defaultEmpire, resetRegistry } from "@/test/starreach/economy-fixture"

const SEED = "country-focus-1"
const TABLE = TABLES.focus()
const MINIMUM_CARDS = 80
const STOCKPILE_GOAL = 1000
const TIER_ONE_EXPLORATION = ["first_anomaly_finished", "first_system_survey_finished", "first_special_project_finished", "research_option_added", "hired_scientist"]

let base: ArrayBuffer

function installQuiet(): void {
	REGISTRY.install({ domains: Object.values(REGISTRY.REGISTRATIONS).map((domain): DomainRegistration => ({ ...domain, aiSteps: [] })) })
}

function game(): GameState {
	return STATE.deserialize(base.slice(0))
}

function metricNames(predicate: Predicate): string[] {
	if (predicate.op === "focus-metric") return [predicate.name]
	if (predicate.op === "and" || predicate.op === "or") return predicate.args.flatMap(metricNames)
	if (predicate.op === "not") return metricNames(predicate.arg)
	return []
}

beforeAll(() => {
	installQuiet()
	base = STATE.serialize(STARREACH_GENERATION.create({ seed: SEED, shape: "spiral_2" }))
})

afterEach(() => {
	installQuiet()
})

afterAll(() => {
	resetRegistry()
})

describe("flag ledger", () => {
	it("keeps at least 80 cards and gives every flag a card reads a provider", () => {
		expect(TABLE.cards.length).toBeGreaterThanOrEqual(MINIMUM_CARDS)
		const provided = new Set(TABLE.flagProviders.map((row) => row.flag))
		const completions = new Set(TABLE.cards.flatMap((card) => card.raises))
		for (const card of TABLE.cards) {
			for (const name of [...metricNames(card.achievement), ...metricNames(card.possible)]) expect(provided.has(name) || completions.has(name), `${card.id} reads ${name}`).toBe(true)
		}
	})

	it("implements every derived provider the table lists and nothing else", () => {
		const listed = TABLE.flagProviders.filter((row) => row.kind === "derived").map((row) => row.flag)
		expect([...listed].sort()).toEqual([...FLAG_DERIVED.NAMES].sort())
	})

	it("raises, counts and keeps the larger of two values", () => {
		const state = game()
		const empire = defaultEmpire({ state, kind: "regular" })
		FLAGS.raise({ state, empire, flag: "x" })
		FLAGS.add({ state, empire, flag: "n", amount: 2 })
		FLAGS.add({ state, empire, flag: "n", amount: 3 })
		FLAGS.atLeast({ state, empire, flag: "n", amount: 1 })
		expect(FLAGS.value({ state, empire, flag: "x" })).toBe(1)
		expect(FLAGS.value({ state, empire, flag: "n" })).toBe(5)
		expect(FLAGS.value({ state, empire, flag: "missing" })).toBe(0)
	})
})

describe("derived flags", () => {
	it("flip when the state they read changes and stay raised", () => {
		const state = game()
		const empire = defaultEmpire({ state, kind: "regular" })
		FOCUS.ensure({ state })
		FOCUS.month({ state })
		expect(FLAGS.value({ state, empire, flag: "focus_goal_stockpile_energy" })).toBe(state.stockpiles[empire]!.resources.energy >= STOCKPILE_GOAL ? 1 : 0)
		state.stockpiles[empire]!.resources.minerals = STOCKPILE_GOAL
		state.edicts[empire]!.active.push("any-edict")
		FOCUS.month({ state })
		expect(FLAGS.value({ state, empire, flag: "focus_goal_stockpile_minerals" })).toBe(1)
		expect(FLAGS.value({ state, empire, flag: "has_activated_edict" })).toBe(1)
		state.stockpiles[empire]!.resources.minerals = 0
		state.edicts[empire]!.active = []
		FOCUS.month({ state })
		expect(FLAGS.value({ state, empire, flag: "focus_goal_stockpile_minerals" })).toBe(1)
		expect(FLAGS.value({ state, empire, flag: "has_activated_edict" })).toBe(1)
	})
})

describe("counters read by cards", () => {
	it("complete a ship-count card when the yard hook has counted enough corvettes", () => {
		const state = game()
		const empire = defaultEmpire({ state, kind: "regular" })
		const civics = state.governments[empire]!.civics
		FOCUS.ensure({ state })
		state.focus[empire]!.category = "conquest"
		FLAGS.add({ state, empire, flag: "focus_built_corvettes", amount: 5 })
		state.governments[empire]!.civics = ["beastmasters"]
		FOCUS.month({ state })
		expect(state.focus[empire]!.done).not.toContain("conquest-110")
		FLAGS.add({ state, empire, flag: "focus_built_corvettes", amount: -5 })
		state.governments[empire]!.civics = civics.filter((civic) => civic !== "beastmasters")
		FOCUS.month({ state })
		expect(state.focus[empire]!.done).not.toContain("conquest-110")
		FLAGS.add({ state, empire, flag: "focus_built_corvettes", amount: 5 })
		FOCUS.month({ state })
		expect(state.focus[empire]!.done).toContain("conquest-110")
	})

	it("raises the completion flag of a finished card for the cards that need it", () => {
		const state = game()
		const empire = defaultEmpire({ state, kind: "regular" })
		FOCUS.ensure({ state })
		state.focus[empire]!.category = "exploration"
		for (const flag of TIER_ONE_EXPLORATION) FLAGS.raise({ state, empire, flag })
		FLAGS.raise({ state, empire, flag: "scientist_level_up" })
		FOCUS.month({ state })
		expect(state.focus[empire]!.done).toContain("exploration-205")
		expect(FLAGS.value({ state, empire, flag: "exploration_focus_205_completed" })).toBe(1)
	})
})
