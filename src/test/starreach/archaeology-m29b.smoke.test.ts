import { beforeAll, describe, expect, it } from "vitest"
import { ACTOR_EMPIRES } from "@/model/starreach/actors/empire"
import { ACTOR_ROSTER } from "@/model/starreach/actors/roster"
import { ARTIFACT } from "@/model/starreach/artifacts"
import { COMMANDS } from "@/model/starreach/commands"
import { CONDITIONS } from "@/model/starreach/conditions"
import { EVENT_CHAINS } from "@/model/starreach/events"
import { EVENT_TEMPLATES } from "@/model/starreach/events/templates"
import type { Chain } from "@/model/starreach/events/types"
import { FLAGS } from "@/model/starreach/flags"
import { STARREACH_GENERATION } from "@/model/starreach/generation"
import { OFFERS } from "@/model/starreach/research/offers"
import { PRECURSORS } from "@/model/starreach/relics/precursors"
import { RNG } from "@/model/shared/random/rng"
import { STATE } from "@/model/starreach/state"
import type { GameState } from "@/model/starreach/state/types"
import { STORY_EFFECTS } from "@/model/starreach/story-effects"
import { TABLES } from "@/model/starreach/tables"
import { defaultEmpire } from "@/test/starreach/economy-fixture"
import { installQuiet } from "@/test/starreach/fleets-fixture"

const ARCH = TABLES.archaeology()
const LIMIT = 6000
let base: ArrayBuffer
let A = 0

function game(): GameState {
	return STATE.deserialize(base.slice(0))
}

function regular(state: GameState): number {
	return defaultEmpire({ state, kind: "regular" })
}

function runToAwaiting(state: GameState, chain: Chain): void {
	for (let days = 0; chain.phase !== "awaiting" && days < LIMIT; days++) {
		state.day += 1
		EVENT_CHAINS.day({ state, surveyed: [] })
	}
}

beforeAll(() => {
	installQuiet({ sources: [] })
	const state = STARREACH_GENERATION.create({ seed: "m29b-1", shape: "spiral_2" })
	A = regular(state)
	base = STATE.serialize(state)
}, 120_000)

describe("M29b ancient relics", () => {
	it("builds the Ancient Relics special projects as story chains with templates", () => {
		expect(ARCH.projects.length).toBe(56) // M45: 21 relic projects plus the 19 Extreme Frontiers and 4 Unplugged story projects, plus the 12 infernal projects (M43)
		for (const row of ARCH.projects) {
			expect(row.story).toBe(true)
			expect(EVENT_TEMPLATES.of({ id: row.id }).kind).toBe("project")
		}
		const ferro = ARCH.projects.find((row) => row.id === "ferrophage-cure")!
		expect(ferro.days).toBe(3600)
		expect(ARCH.projects.find((row) => row.id === "herald-repair")!.cost).toBe(25000)
	})

	it("starts a project from the story op and the project resolves through its success event", () => {
		const state = game()
		const rng = RNG.createStringRng({ seed: "op" })
		STORY_EFFECTS.apply({ state, empire: A, ops: [{ op: "project", project: "baol-colony-1" }], where: { system: state.galaxy.homes[A]!, body: -1 }, rng })
		const chain = state.events.chains.find((entry) => entry.template === "baol-colony-1")!
		expect(chain.kind).toBe("project")
		runToAwaiting(state, chain)
		expect(COMMANDS.apply({ state, command: { kind: "choose-event-option", empire: A, chain: chain.id, option: 0 } })).toEqual({ accepted: true })
		expect(state.events.chains.includes(chain)).toBe(false)
	})

	it("awards the experience op to the best scientist", () => {
		const state = game()
		const best = state.leaders[A]!.roster.filter((leader) => leader.class === "scientist").sort((a, b) => b.level - a.level || a.id - b.id)[0]!
		const xp = best.xp
		STORY_EFFECTS.apply({ state, empire: A, ops: [{ op: "experience", amount: 50 }], where: { system: 0, body: -1 }, rng: RNG.createStringRng({ seed: "xp" }) })
		expect(best.xp).toBeGreaterThan(xp)
	})

	it("evaluates has-relic and has-flag against the empire", () => {
		const state = game()
		const relic = { op: "has-relic" as const, value: "pox-sample" }
		const flag = { op: "has-flag" as const, value: "city_of_bones_completed" }
		const test = (predicate: typeof relic | typeof flag) => CONDITIONS.evaluate({ predicate, context: OFFERS.context({ state, empire: A }) })
		expect(test(relic)).toBe(false)
		expect(test(flag)).toBe(false)
		state.relics.holdings[A]!.held.push({ relic: "pox-sample", receivedDay: 0 })
		FLAGS.raise({ state, empire: A, flag: "city_of_bones_completed" })
		expect(test(relic)).toBe(true)
		expect(test(flag)).toBe(true)
	})

	it("opens a precursor research artifact action once the world flag is raised", () => {
		const state = game()
		state.stockpiles[A]!.resources["minor-artifacts"] = 1000
		const before = ARTIFACT.available({ state, empire: A }).map((row) => row.id)
		expect(before).not.toContain("yuht-research")
		FLAGS.raise({ state, empire: A, flag: "yuht_world_found" })
		const action = ARTIFACT.available({ state, empire: A }).find((row) => row.id === "yuht-research")!
		expect(action.cost).toBe(750)
		expect(COMMANDS.apply({ state, command: { kind: "artifact-action", empire: A, action: "yuht-research" } })).toEqual({ accepted: true })
		expect(state.events.chains.some((chain) => chain.template === "yuht-secrets")).toBe(true)
		expect(ARTIFACT.available({ state, empire: A }).map((row) => row.id)).not.toContain("yuht-research")
	})

	it("places the Zroni and Baol precursor systems at generation and fires the intro on the first survey", () => {
		const state = game()
		expect(state.relics.precursors.map((site) => site.id).sort()).toEqual(["baol", "zroni"])
		const zroni = state.relics.precursors.find((site) => site.id === "zroni")!
		expect(state.galaxy.systemOwner[zroni.system]).toBe(-1)
		PRECURSORS.introduce({ state, surveyed: [{ empire: A, system: zroni.system }] })
		expect(FLAGS.value({ state, empire: A, flag: "zroni_intro" })).toBeGreaterThan(0)
		expect(state.events.chains.some((chain) => chain.template === "zroni-digsite-1" && chain.system === zroni.system)).toBe(true)
		expect(state.relics.precursors.map((site) => site.id)).toEqual(["baol"])
		const other = state.relics.precursors[0]!
		PRECURSORS.introduce({ state, surveyed: [{ empire: A, system: other.system }] })
		expect(state.events.chains.some((chain) => chain.template === "grunur-digsite-1")).toBe(false)
	})

	it("opens the ex-gravitas and payback sites in the home system for their origins", () => {
		const state = game()
		const shoulders = (A + 1) % state.empireTypes.length
		const payback = (A + 2) % state.empireTypes.length
		state.empireTypes[shoulders]!.origin = "shoulders-of-giants"
		state.empireTypes[payback]!.origin = "payback"
		PRECURSORS.originSites({ state })
		const gravitas = state.events.chains.find((chain) => chain.template === "site-ex-gravitas")!
		expect(gravitas.system).toBe(state.galaxy.homes[shoulders])
		const debris = state.events.chains.find((chain) => chain.template === "payback-digsite")!
		expect(debris.system).toBe(state.galaxy.homes[payback])
	})

	it("caps actor minor artifacts at the stockpile cap instead of the actor floor", () => {
		const state = game()
		const actor = state.empireTypes.findIndex((_, empire) => ACTOR_ROSTER.kindOf({ state, empire }) !== "regular")
		const empire = actor >= 0 ? actor : state.stockpiles.length - 1
		state.stockpiles[empire]!.resources["minor-artifacts"] = 0
		ACTOR_EMPIRES.topUp({ state, empire })
		expect(state.stockpiles[empire]!.resources["minor-artifacts"]).toBe(TABLES.economy().constants[0].stockpileCaps["minor-artifacts"])
		expect(TABLES.economy().constants[0].stockpileCaps["minor-artifacts"]).toBe(2000)
	})

	it("extracts the ancient relics decisions with artifact costs", () => {
		const rows = TABLES.decisions().decisions
		const museum = rows.find((row) => row.id === "museum-exhibits")!
		expect(museum.cost[0]!.resources["minor-artifacts"]).toBe(100)
		for (const id of ["tissue-growth-stimulants", "explosive-fungifoam-housing", "manager-awards", "sanctuary-exhibits", "artifact-relays-hivemind", "artifact-relays-machine", "machine-oracle", "yuht-cleanse-planet"]) {
			expect(rows.some((row) => row.id === id)).toBe(true)
		}
	})
})
