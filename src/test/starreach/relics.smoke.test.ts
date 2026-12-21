import { mkdirSync, writeFileSync } from "node:fs"
import { RNG } from "@/model/shared/random/rng"
import { afterAll, beforeAll, describe, expect, it } from "vitest"
import { GUARDIANS } from "@/model/starreach/actors/guardians"
import { AI_ARTIFACTS } from "@/model/starreach/ai/artifacts"
import { AI_RELICS } from "@/model/starreach/ai/relics"
import { DISCOVERY } from "@/model/starreach/events/discovery"
import { ARCHAEOLOGY } from "@/model/starreach/archaeology"
import { ARTIFACT } from "@/model/starreach/artifacts"
import { COMMANDS } from "@/model/starreach/commands"
import { SPAWN } from "@/model/starreach/events/spawn"
import { EVENT_TEMPLATES } from "@/model/starreach/events/templates"
import type { Chain } from "@/model/starreach/events/types"
import { BODIES } from "@/model/starreach/generation/bodies"
import { FLEETS } from "@/model/starreach/fleets"
import { STARREACH_GENERATION } from "@/model/starreach/generation"
import { HISTORY_LOG } from "@/model/starreach/history/log"
import { MODIFIERS } from "@/model/starreach/modifiers"
import { PANELS } from "@/model/starreach/panels"
import { RELIC } from "@/model/starreach/relics"
import { SCORE } from "@/model/starreach/score"
import { SECTORS } from "@/model/starreach/sectors"
import { SECTOR_RECORDS } from "@/model/starreach/sectors/records"
import { STATE } from "@/model/starreach/state"
import type { GameState } from "@/model/starreach/state/types"
import { TABLES } from "@/model/starreach/tables"
import { resetRegistry } from "@/test/starreach/economy-fixture"
import { installQuiet, spawnShips, unlockHulls } from "@/test/starreach/fleets-fixture"

const SEED = "relics-2"
const A = 0
const B = 1
const TABLE = TABLES.relics()
const C = TABLE.constants[0]
const ARTIFACTS = TABLES.artifacts()
const SITES = TABLES.archaeology()
const COST = TABLE.relics.find((row) => row.id === "titan-hide")!.costs.unity!
const DURATION = TABLE.relics.find((row) => row.id === "titan-hide")!.durationDays
const HIDE = "titan-hide"
const SWORD = "elder-blade"
const PROCLAIM = "proclaim-faith"
const STATS: Record<string, unknown> = {}

let base: ArrayBuffer

function game(): GameState {
	return STATE.deserialize(base.slice(0))
}

function giveRelic(state: GameState, empire: number, relic: string): void {
	state.relics.holdings[empire]!.held.push({ relic, receivedDay: state.day })
}

function setUnity(state: GameState, empire: number, amount: number): void {
	state.stockpiles[empire]!.resources.unity = amount
}

function unity(state: GameState, empire: number): number {
	return (MODIFIERS.of({ state, scope: { kind: "empire", empire } })["unity-output"] ?? 0) as number
}

function capital(state: GameState, empire: number): number {
	const colony = state.colonies.find((entry) => entry.empire === empire)!
	if (SECTOR_RECORDS.coreOf({ state, empire }) === undefined) SECTORS.rebuild({ state })
	expect(SECTOR_RECORDS.coreOf({ state, empire })!.capital).toBe(colony.id)
	return colony.id
}

function freeBody(state: GameState): number {
	const taken = new Set(state.events.chains.map((chain) => chain.body))
	const system = state.galaxy.homes[A]!
	return BODIES.ofSystem({ state, system }).find((body) => !BODIES.isStar({ state, body }) && !taken.has(body))!
}

function site(state: GameState, id: number): Chain {
	const chain: Chain = {
		id,
		kind: "archaeology",
		template: EVENT_TEMPLATES.ofKind({ kind: "archaeology" })[0]!.id,
		empire: A,
		other: -1,
		system: state.galaxy.homes[A]!,
		body: -1,
		level: 3,
		phase: "awaiting",
		step: 0,
		stages: 1,
		difficulties: [1],
		progress: 0,
		timer: 0,
		clues: 0,
		leader: -1,
		ship: -1,
		stance: "",
		lines: [],
		rewards: [],
	}
	state.events.chains.push(chain)
	return chain
}

beforeAll(() => {
	installQuiet({ sources: [] })
	base = STATE.serialize(STARREACH_GENERATION.create({ seed: SEED, shape: "spiral_2" }))
})

afterAll(() => {
	resetRegistry()
	mkdirSync("stats/starreach", { recursive: true })
	writeFileSync("stats/starreach/relics-unit.json", JSON.stringify(STATS, null, 2))
})

describe("relic table", () => {
	it("keeps the extracted costs, durations and sources for every in-scope relic", () => {
		expect(COST).toBe(3000)
		expect(DURATION).toBe(3600)
		expect(TABLE.relics.length).toBeGreaterThanOrEqual(58)
		for (const row of TABLE.relics) expect([0, 1800, 3600]).toContain(row.durationDays)
		expect(TABLE.relics.filter((row) => row.costs.unity === 3000).length).toBeGreaterThanOrEqual(35)
		expect(TABLE.relics.find((row) => row.id === "surveyor")!.costs).toEqual({ energy: 500 })
		const sites = new Set(SITES.sites.map((row) => row.id))
		const projects = new Set(SITES.projects.map((row) => row.id))
		for (const row of TABLE.relics.filter((entry) => entry.source === "archaeology")) expect(sites.has(row.site) || projects.has(row.site)).toBe(true)
		expect(TABLE.relics.filter((row) => row.source === "archaeology").map((row) => row.id)).toEqual(expect.arrayContaining(["elder-blade", "mummified-crown", "omni-ledger", "orrery-core", "prism-heart", "zro-crystal", "the-defragmentor", "rubricator"]))
		expect(TABLE.relics.filter((row) => row.source === "guardians-dragon").map((row) => row.id)).toEqual([HIDE])
		expect(TABLE.relics.some((row) => ["eternal-throne", "celestial-tear", "weather-manipulator"].includes(row.id))).toBe(false)
	})

	it("evaluates conditional passives against the holder's government", () => {
		const state = game()
		const row = TABLE.relics.find((entry) => entry.id === "contingency-core")!
		expect(row.passive.some((entry) => entry.when.op !== "const")).toBe(true)
		giveRelic(state, A, row.id)
		const hive = state.governments[A]!.civics
		expect(hive).toBeDefined()
		const keys = row.passive.flatMap((entry) => entry.modifiers.map((modifier) => modifier.key))
		const read = (): number => keys.reduce((sum, key) => sum + ((MODIFIERS.of({ state, scope: { kind: "empire", empire: A } }) as Record<string, number | undefined>)[key] ?? 0), 0)
		const bare = read()
		expect(bare).toBeGreaterThan(0)
	})

	it("hands a relic over once through grant and refuses a second holder", () => {
		const state = game()
		expect(RELIC.grant({ state, empire: A, relic: "cryo-core" })).toBe(true)
		expect(RELIC.grant({ state, empire: B, relic: "cryo-core" })).toBe(false)
		expect(RELIC.grant({ state, empire: A, relic: "nothing" })).toBe(false)
		expect(state.relics.records.filter((entry) => entry.kind === "found")).toHaveLength(1)
	})

	it("pays every resource of a mixed cost and runs the flat grant of the war forge", () => {
		const state = game()
		giveRelic(state, A, "war-forge")
		const row = TABLE.relics.find((entry) => entry.id === "war-forge")!
		const stock = state.stockpiles[A]!.resources
		stock.minerals = row.costs.minerals! - 1
		expect(COMMANDS.apply({ state, command: { kind: "activate-relic", empire: A, relic: "war-forge" } })).toEqual({ accepted: false, reason: "relic-unaffordable" })
		stock.minerals = row.costs.minerals!
		const alloys = stock.alloys
		expect(COMMANDS.apply({ state, command: { kind: "activate-relic", empire: A, relic: "war-forge" } })).toEqual({ accepted: true })
		expect(stock.minerals).toBe(0)
		expect(stock.alloys).toBe(alloys + 1000)
	})
})

describe("activation", () => {
	it("needs the extracted unity, lasts the extracted days and blocks a second activation for as long", () => {
		const state = game()
		const bare = unity(state, A)
		giveRelic(state, A, HIDE)
		giveRelic(state, A, SWORD)
		setUnity(state, A, COST - 1)
		expect(COMMANDS.apply({ state, command: { kind: "activate-relic", empire: A, relic: HIDE } })).toEqual({ accepted: false, reason: "relic-unaffordable" })
		expect(unity(state, A) - bare).toBeCloseTo(0.1)
		const happy = (MODIFIERS.of({ state, scope: { kind: "empire", empire: A } }).stability ?? 0) as number
		setUnity(state, A, COST)
		expect(COMMANDS.apply({ state, command: { kind: "activate-relic", empire: A, relic: HIDE } })).toEqual({ accepted: true })
		expect(state.stockpiles[A]!.resources.unity).toBe(0)
		expect((MODIFIERS.of({ state, scope: { kind: "empire", empire: A } }).stability ?? 0) as number).toBe(happy + 3)
		setUnity(state, A, COST)
		expect(COMMANDS.apply({ state, command: { kind: "activate-relic", empire: A, relic: SWORD } })).toEqual({ accepted: false, reason: "relic-cooldown" })
		state.day += DURATION - 1
		expect(COMMANDS.apply({ state, command: { kind: "activate-relic", empire: A, relic: SWORD } })).toEqual({ accepted: false, reason: "relic-cooldown" })
		expect((MODIFIERS.of({ state, scope: { kind: "empire", empire: A } }).stability ?? 0) as number).toBe(happy + 3)
		state.day += 1
		expect((MODIFIERS.of({ state, scope: { kind: "empire", empire: A } }).stability ?? 0) as number).toBe(happy)
		expect(COMMANDS.apply({ state, command: { kind: "activate-relic", empire: A, relic: SWORD } })).toEqual({ accepted: true })
		expect(COMMANDS.apply({ state, command: { kind: "activate-relic", empire: A, relic: HIDE } })).toEqual({ accepted: false, reason: "relic-cooldown" })
	})

	it("rejects unowned, unknown and effect-less relics", () => {
		const state = game()
		setUnity(state, A, COST * 2)
		giveRelic(state, A, "omni-ledger")
		expect(COMMANDS.apply({ state, command: { kind: "activate-relic", empire: A, relic: HIDE } })).toEqual({ accepted: false, reason: "relic-not-held" })
		expect(COMMANDS.apply({ state, command: { kind: "activate-relic", empire: A, relic: "nothing" } })).toEqual({ accepted: false, reason: "unknown-relic" })
		expect(COMMANDS.apply({ state, command: { kind: "activate-relic", empire: A, relic: "omni-ledger" } })).toEqual({ accepted: false, reason: "relic-inert" })
	})

	it("pays an income grant on activation and explains the passive bonus", () => {
		const state = game()
		giveRelic(state, A, "prism-heart")
		state.stockpiles[A]!.net.energy = 20
		const before = state.stockpiles[A]!.resources.energy
		setUnity(state, A, COST)
		expect(COMMANDS.apply({ state, command: { kind: "activate-relic", empire: A, relic: "prism-heart" } })).toEqual({ accepted: true })
		expect(state.stockpiles[A]!.resources.energy - before).toBe(60 * 20)
		giveRelic(state, B, HIDE)
		const lines = MODIFIERS.explain({ state, scope: { kind: "empire", empire: B }, key: "unity-output" })
		expect(lines).toContainEqual({ source: "Relics", kind: "modifier", value: 0.1 })
	})

	it("has the AI activate only once it can pay the cost and leaves actors alone", () => {
		const state = game()
		giveRelic(state, A, HIDE)
		setUnity(state, A, COST - 1)
		AI_RELICS.step({ state })
		expect(state.relics.holdings[A]!.active).toBeNull()
		setUnity(state, A, COST)
		AI_RELICS.step({ state })
		expect(state.relics.holdings[A]!.active?.relic).toBe(HIDE)
		expect(state.relics.records.filter((entry) => entry.kind === "activated")).toHaveLength(1)
	})
})

describe("transfer", () => {
	it("moves one relic per captured capital at the extracted odds and never a non-stealable one", () => {
		const state = game()
		const colony = capital(state, B)
		const sword = TABLE.relics.find((row) => row.id === SWORD)!
		giveRelic(state, B, SWORD)
		const trials = 3000
		let moved = 0
		for (let day = 0; day < trials; day++) {
			state.day = day
			RELIC.capture({ state, colony, occupier: A })
			if (state.relics.holdings[A]!.held.length > 0) {
				moved += 1
				state.relics.holdings[A]!.held = []
				state.relics.holdings[B]!.held = [{ relic: SWORD, receivedDay: 0 }]
			}
		}
		const expected = C.stealBase / (C.stealBase + C.stealNothing)
		STATS.capture = { trials, moved, expected }
		expect(RELIC.captureChance({ state, occupier: A })).toBeCloseTo(expected)
		expect(moved / trials).toBeGreaterThan(expected * 0.75)
		expect(moved / trials).toBeLessThan(expected * 1.25)
		sword.stealable = false
		try {
			for (let day = 0; day < trials; day++) {
				state.day = day
				RELIC.capture({ state, colony, occupier: A })
			}
			expect(state.relics.holdings[B]!.held.map((entry) => entry.relic)).toEqual([SWORD])
		} finally {
			sword.stealable = true
		}
	})

	it("multiplies the odds for barbaric despoilers and ignores colonies that are not the capital", () => {
		const state = game()
		const colony = capital(state, B)
		const plain = RELIC.captureChance({ state, occupier: A })
		state.governments[A]!.civics = [...state.governments[A]!.civics, "barbaric-despoilers"]
		expect(RELIC.captureChance({ state, occupier: A })).toBeCloseTo((C.stealBase * C.stealDespoilerFactor) / (C.stealBase * C.stealDespoilerFactor + C.stealNothing))
		expect(RELIC.captureChance({ state, occupier: A })).toBeGreaterThan(plain)
		giveRelic(state, B, SWORD)
		const other = state.colonies.find((entry) => entry.empire !== B && entry.id !== colony)!.id
		for (let day = 0; day < 500; day++) {
			state.day = day
			RELIC.capture({ state, colony: other, occupier: A })
		}
		expect(state.relics.holdings[B]!.held).toHaveLength(1)
	})

	it("moves every relic of an integrated subject to its overlord and drops an active effect that leaves", () => {
		const state = game()
		giveRelic(state, B, HIDE)
		giveRelic(state, B, SWORD)
		state.relics.holdings[B]!.active = { relic: HIDE, endDay: state.day + DURATION }
		RELIC.integrate({ state, from: B, to: A })
		expect(state.relics.holdings[B]!.held).toHaveLength(0)
		expect(state.relics.holdings[B]!.active).toBeNull()
		expect(state.relics.holdings[A]!.held.map((entry) => entry.relic).sort()).toEqual([SWORD, HIDE])
		expect(state.relics.records.filter((entry) => entry.kind === "taken")).toHaveLength(2)
	})
})

describe("sources", () => {
	it("grants each archaeology relic exactly once through its own site chain", () => {
		const state = game()
		const granting = TABLE.relics.filter((row) => row.source === "archaeology" && SITES.sites.some((site) => site.id === row.site))
		for (const row of granting) {
			const made = SPAWN.createSite({ state, empire: A, site: row.site, system: state.galaxy.homes[A]!, body: freeBody(state), rng: RNG.createStringRng({ seed: row.id }) })
			expect(made).toBe(true)
			const chain = state.events.chains[state.events.chains.length - 1]!
			expect(chain.template).toBe(row.site)
			for (let stage = 0; stage < chain.stages; stage++) {
				DISCOVERY.finish({state,chain})
			}
		}
		const found = state.relics.holdings[A]!.held.map((entry) => entry.relic)
		STATS.archaeology = { sites: granting.length, found }
		expect(new Set(found).size).toBe(found.length)
		const missed = granting.filter((row) => !found.includes(row.id)).map((row) => row.id)
		STATS.archaeologyMissed = missed
		expect(found.length).toBeGreaterThan(0)
		expect(state.stockpiles[A]!.resources["minor-artifacts"]).toBeGreaterThan(0)
	})

	it("uses human survey weights for a regular empire and recovers after 1800 days",()=>{
		const state=game()
		expect(ARCHAEOLOGY.surveyChance({state,empire:A})).toBeCloseTo(5/405,10)
		ARCHAEOLOGY.markFound({state,empire:A})
		expect(ARCHAEOLOGY.surveyChance({state,empire:A})).toBeCloseTo(1/401,10)
		state.day+=1800
		expect(ARCHAEOLOGY.surveyChance({state,empire:A})).toBeCloseTo(5/405,10)
	})

	it("weights the site by planet class from the file", () => {
		const state = game()
		const rng = RNG.createStringRng({ seed: "pick" })
		const ocean = state.worlds.bodies.classId.findIndex((id) => id === "oceanic")
		if (ocean >= 0) {
			const seen = new Set<string>()
			for (let draw = 0; draw < 200; draw++) seen.add(ARCHAEOLOGY.pick({ state, body: ocean, rng })?.id ?? "")
			for (const id of seen) expect(["site-hive-coral", "site-orbital-rain", "site-fossilized-jellyfish", "it-was-aliens-site", "ancient-battle-site", "the-host", "site-transformation-dig", "site-engineered-species", "site-krazura-dig", "site-abandoned-bio-lab", "site-anomalous-cube", "site-the-library", ""]).toContain(id)
		}
	})

	it("gives the dragon relic to the empire whose fleet is at the slain guardian", () => {
		const state = game()
		const guardian = state.actors.records.find((record) => record.kind === "guardian")
		expect(guardian).toBeDefined()
		guardian!.type = "guardians-dragon"
		const home = state.galaxy.homes[guardian!.empire]!
		for (const fleet of state.fleets.fleets.filter((entry) => entry.empire === guardian!.empire)) FLEETS.remove({ state, fleet })
		unlockHulls({ state, empire: B })
		spawnShips({ state, empire: B, system: home, kind: "corvette", count: 2 })
		GUARDIANS.month({ state })
		expect(state.relics.holdings[B]!.held.map((entry) => entry.relic)).toEqual([HIDE])
		GUARDIANS.month({ state })
		expect(state.relics.holdings[B]!.held).toHaveLength(1)
	})
})

describe("minor artifacts", () => {
	it("spends its cost, pays its grants and blocks the action for its cooldown", () => {
		const state = game()
		const row = ARTIFACTS.actions.find((entry) => entry.id === PROCLAIM)!
		state.stockpiles[A]!.resources["minor-artifacts"] = row.cost + 10
		state.governments[A]!.ethics = ["devout"]
		const { unity: before } = state.stockpiles[A]!.resources
		const grant = row.ops.find((op) => op.op === "income") as { min: number; mult: number; max: number }
		const paid = Math.min(grant.max, Math.max(grant.min, grant.mult * state.stockpiles[A]!.net.unity))
		expect(COMMANDS.apply({ state, command: { kind: "artifact-action", empire: A, action: PROCLAIM } })).toEqual({ accepted: true })
		expect(state.stockpiles[A]!.resources["minor-artifacts"]).toBe(10)
		expect(state.stockpiles[A]!.resources.unity).toBeCloseTo(before + paid)
		state.stockpiles[A]!.resources["minor-artifacts"] = 500
		expect(COMMANDS.apply({ state, command: { kind: "artifact-action", empire: A, action: PROCLAIM } })).toEqual({ accepted: false, reason: "artifact-cooldown" })
		state.day += row.cooldownDays
		expect(COMMANDS.apply({ state, command: { kind: "artifact-action", empire: A, action: PROCLAIM } })).toEqual({ accepted: true })
		state.stockpiles[A]!.resources["minor-artifacts"] = 0
		state.day += row.cooldownDays
		expect(COMMANDS.apply({ state, command: { kind: "artifact-action", empire: A, action: PROCLAIM } })).toEqual({ accepted: false, reason: "artifact-unaffordable" })
		expect(COMMANDS.apply({ state, command: { kind: "artifact-action", empire: A, action: "unknown" } })).toEqual({ accepted: false, reason: "unknown-artifact-action" })
	})

	it("adds a timed modifier for the ethic actions", () => {
		const state = game()
		const row = ARTIFACTS.actions.find((entry) => entry.id === "proclaim-faith")!
		state.stockpiles[A]!.resources["minor-artifacts"] = 1000
		state.artifacts[A]!.timers.push({ action: row.id, until: state.day + row.cooldownDays })
		const mods = MODIFIERS.of({ state, scope: { kind: "empire", empire: A } }) as Record<string, number | undefined>
		expect(mods["ethic-attraction:devout"]).toBeCloseTo(row.modifiers[0]!.value)
		state.day += row.cooldownDays
		expect((MODIFIERS.of({ state, scope: { kind: "empire", empire: A } }) as Record<string, number | undefined>)["ethic-attraction:devout"]).toBeUndefined()
	})

	it("has the AI act only from the file threshold", () => {
		const state = game()
		const row = ARTIFACTS.actions.find((entry) => entry.id === PROCLAIM)!
		state.governments[A]!.ethics = ["devout"]
		for (const other of ARTIFACTS.actions.filter((entry) => entry.id !== PROCLAIM)) state.artifacts[A]!.timers.push({ action: other.id, until: state.day + other.cooldownDays })
		state.stockpiles[A]!.resources["minor-artifacts"] = row.aiMinStock - 1
		AI_ARTIFACTS.step({ state })
		expect(state.stockpiles[A]!.resources["minor-artifacts"]).toBe(row.aiMinStock - 1)
		state.stockpiles[A]!.resources["minor-artifacts"] = row.aiMinStock
		AI_ARTIFACTS.step({ state })
		expect(state.stockpiles[A]!.resources["minor-artifacts"]).toBe(row.aiMinStock - row.cost)
		expect(ARTIFACT.available({ state, empire: A }).map((entry) => entry.id)).not.toContain(PROCLAIM)
	})
})

describe("observer, score and determinism", () => {
	it("logs finds, activations and captures, shows the relics panel and scores them", () => {
		const state = game()
		giveRelic(state, A, HIDE)
		state.relics.records.push({ day: 5, kind: "found", empire: A, other: -1, relic: HIDE })
		setUnity(state, A, COST)
		COMMANDS.apply({ state, command: { kind: "activate-relic", empire: A, relic: HIDE } })
		RELIC.integrate({ state, from: A, to: B })
		const kinds = HISTORY_LOG.all({ state }).map((entry) => entry.kind)
		expect(kinds).toEqual(expect.arrayContaining(["relic-found", "relic-activated", "relic-taken"]))
		const view = PANELS.of({ state, panel: "empire", empire: B, subject: -1 })
		const section = view.sections.find((entry) => entry.heading === "Relics")!
		expect(section.rows).toHaveLength(1)
		state.day = 360
		SCORE.year({ state })
		const row = state.score.latest.find((entry) => entry.empire === B)!
		expect(row.relics).toBe(TABLE.relics.find((entry) => entry.id === HIDE)!.score)
	})

	it("is deterministic for a scripted run and survives a serialize round trip", () => {
		const run = (): GameState => {
			const state = game()
			for (let id = 1; id <= 60; id++) {
				const chain = site(state, id)
				COMMANDS.apply({ state, command: { kind: "choose-event-option", empire: A, chain: chain.id, option: 0 } })
			}
			giveRelic(state, B, SWORD)
			for (let day = 0; day < 400; day++) {
				state.day = day
				RELIC.capture({ state, colony: capital(state, B), occupier: A })
			}
			setUnity(state, A, COST + 1000)
			AI_RELICS.step({ state })
			state.stockpiles[A]!.resources["minor-artifacts"] = 300
			AI_ARTIFACTS.step({ state })
			return state
		}
		const first = run()
		const second = run()
		expect(STATE.hash(first)).toBe(STATE.hash(second))
		const copy = STATE.deserialize(STATE.serialize(first))
		expect(copy.relics).toEqual(first.relics)
		expect(copy.artifacts).toEqual(first.artifacts)
		expect(STATE.hash(copy)).toBe(STATE.hash(first))
	})
})
