import { ACTOR_ROSTER } from "@/model/starreach/actors/roster"
import { beforeAll, describe, expect, it } from "vitest"
import { COLONY } from "@/model/starreach/colonies"
import { GROWTH } from "@/model/starreach/colonies/growth"
import { RELATIONS } from "@/model/starreach/diplomacy/relations"
import { ECONOMY } from "@/model/starreach/economy"
import { RESOURCE_STOCK } from "@/model/starreach/economy/resources"
import { GESTALT } from "@/model/starreach/empire-types/gestalt"
import { EXPLAIN } from "@/model/starreach/explain"
import type { ExplainKey } from "@/model/starreach/explain/types"
import { FOG } from "@/model/starreach/fog"
import { STARREACH_GENERATION } from "@/model/starreach/generation"
import { BODIES } from "@/model/starreach/generation/bodies"
import { HISTORY } from "@/model/starreach/history"
import { KEYFRAMES } from "@/model/starreach/history/keyframes"
import { HISTORY_LOG } from "@/model/starreach/history/log"
import type { LogEntry } from "@/model/starreach/history/log/types"
import { HISTORY_MONTHLY } from "@/model/starreach/history/monthly"
import { HISTORY_RECORDS } from "@/model/starreach/history/records"
import type { HistoryMeasure } from "@/model/starreach/history/types"
import { MODIFIERS } from "@/model/starreach/modifiers"
import type { ExplainLine, JobId, ModifierKey } from "@/model/starreach/modifiers/types"
import { OUTLINER } from "@/model/starreach/outliner"
import { RESEARCH } from "@/model/starreach/research"
import { COST } from "@/model/starreach/research/cost"
import { STABILITY } from "@/model/starreach/stability"
import { NAVAL } from "@/model/starreach/starbases/naval"
import { STATE } from "@/model/starreach/state"
import type { GameState } from "@/model/starreach/state/types"
import { TICK } from "@/model/starreach/tick"
import { REGISTRY } from "@/model/starreach/tick/registry"
import { WAR_SUMMARY } from "@/model/starreach/war/summary"
import type { War } from "@/model/starreach/war/types"
import { WORKER_MESSAGES } from "@/model/starreach/worker-protocol/messages"

const YEARS = 8
const DAYS_PER_YEAR = 360
const EMPIRE = 0
const GROUP_CLAMP_MARGIN = 0.1
let base: ArrayBuffer

function fresh(): GameState {
	return STATE.deserialize(base.slice(0))
}

function total(lines: readonly ExplainLine[]): number {
	return lines.reduce((sum, line) => sum + line.value, 0)
}

function clampMagnitude(lines: readonly ExplainLine[]): number {
	return lines.filter((line) => line.kind === "clamp").reduce((sum, line) => sum + Math.abs(line.value), 0)
}

function explained(state: GameState, scope: Parameters<typeof EXPLAIN.lines>[0]["scope"], key: ExplainKey): ExplainLine[] {
	return EXPLAIN.lines({ state, scope, key })
}

function busiest(state: GameState, empire: number) {
	return state.colonies.filter((colony) => colony.empire === empire).sort((a, b) => b.report.pops - a.report.pops)[0]!
}

beforeAll(() => {
	REGISTRY.installAll()
	const state = STARREACH_GENERATION.create({ seed: "observer-a", shape: "spiral_2" })
	TICK.advance({ state, days: YEARS * DAYS_PER_YEAR })
	base = STATE.serialize(state)
}, 240_000)

describe("history records", () => {
	it("samples every empire once a year and keeps the event log typed", () => {
		const state = fresh()
		const empires = state.stockpiles.length
		expect(state.history.series.economy.length).toBe(YEARS)
		for (const measure of HISTORY_RECORDS.MEASURES) {
			expect(state.history.series[measure].length).toBe(YEARS)
			for (const row of state.history.series[measure]) expect(row.length).toBe(empires)
		}
		const colonies = state.history.series.colonies[YEARS - 1]!
		expect(colonies.reduce((sum, count) => sum + count, 0)).toBeGreaterThan(0)
		expect(state.history.events.some((event) => event.kind === "colony-founded")).toBe(true)
		const first = state.history.series.systems[0]!
		expect(first.every((count) => Number.isInteger(count))).toBe(true)
		const series = HISTORY.series({ state, measure: "score" })
		expect(series.samples.length).toBe(series.years * series.empires)
		expect(series.years).toBe(state.score.history.length)
	})

	it("records a sample from live values on a year boundary", () => {
		const state = fresh()
		state.day = (YEARS + 1) * DAYS_PER_YEAR
		HISTORY.month({ state })
		const row = state.history.series.pops[YEARS]!
		const live = state.colonies.filter((colony) => colony.empire === EMPIRE).reduce((sum, colony) => sum + COLONY.totalPops({ groups: colony.groups }), 0)
		expect(row[EMPIRE]).toBeCloseTo(live, 9)
		const mean = state.colonies.filter((colony) => colony.empire === EMPIRE)
		expect(state.history.series.stability[YEARS]![EMPIRE]).toBeCloseTo(mean.reduce((sum, colony) => sum + colony.stability.value, 0) / mean.length, 9)
		expect(state.history.series.energy[YEARS]![EMPIRE]).toBe(state.stockpiles[EMPIRE]!.resources.energy)
	})

	it("drops the oldest yearly row and event once a cap is reached", () => {
		const history = HISTORY_RECORDS.empty()
		const rows = Object.fromEntries(HISTORY_RECORDS.MEASURES.map((measure) => [measure, [1, 2]])) as Record<HistoryMeasure, number[]>
		for (let year = 0; year < 7; year++) HISTORY_RECORDS.recordYear({ history, rows, yearCap: 5 })
		expect(history.series.economy.length).toBe(5)
		expect(history.firstYear).toBe(3)
		for (let index = 0; index < HISTORY_RECORDS.EVENT_MAX + 5; index++) {
			HISTORY_RECORDS.recordEvent({ history, event: { day: index, kind: "colony-founded", empire: 0, other: -1, ref: index, detail: "" } })
		}
		expect(history.events.length).toBe(HISTORY_RECORDS.EVENT_MAX)
		expect(history.events[0]!.day).toBe(5)
	})

	it("detects colony, ruler, federation, pact and megastructure changes between months", () => {
		const state = fresh()
		const before = state.history.events.length
		const colony = state.colonies.find((entry) => entry.empire === 1)!
		const previousOwner = colony.empire
		colony.empire = 2
		state.governments[3]!.rulerId += 100
		state.federations.list.push({ id: 900, type: "trade_federation", members: [4, 5], president: 4, presidentSince: 0, served: [], cohesion: 0, experience: 0, founded: state.day, laws: {}, cooldowns: {}, flags: {}, rules: {}, blocked: {} })
		state.relations.relations.push({ kind: "nap", from: 6, to: 7, day: state.day })
		state.megastructures.sites.push({ id: 901, empire: 1, family: "dyson-sphere", stage: "complete", target: "", system: 0, body: 0, ship: -1, remaining: 0 })
		HISTORY.month({ state })
		const added = state.history.events.slice(before)
		const kinds = added.map((event) => event.kind)
		expect(kinds).toEqual(expect.arrayContaining(["colony-taken", "ruler-changed", "federation-formed", "pact-formed", "megastructure-built"]))
		expect(added.find((event) => event.kind === "colony-taken")).toMatchObject({ empire: 2, other: previousOwner, ref: colony.id })
		state.federations.list.pop()
		state.relations.relations.pop()
		const mid = state.history.events.length
		HISTORY.month({ state })
		expect(state.history.events.slice(mid).map((event) => event.kind).sort()).toEqual(["federation-dissolved", "pact-ended"])
	})

	it("merges recorded events with the existing war, revolt, chain and resolution records in date order", () => {
		const state = fresh()
		state.wars.records.push({ id: 77, attacker: 1, defender: 2, casusBelli: "cb_humiliate" as never, attackerGoal: "conquest" as never, defenderGoal: "status_quo" as never, start: 100, end: 200, members: [], battles: [], samples: [], outcome: "status-quo", how: "agreed", systemsTransferred: 0, systemsReturned: 0, coloniesTransferred: 0, subjugated: false, released: false })
		state.community.history.push({ id: "test-resolution", proposer: 3, day: 150, outcome: "passed", target: -1, support: 1, oppose: 0, abstain: 0, vetoer: -1 })
		const entries = HISTORY_LOG.all({ state })
		expect(entries.map((entry) => entry.day)).toEqual([...entries.map((entry) => entry.day)].sort((a, b) => a - b))
		const kinds = new Set(entries.map((entry) => entry.kind))
		expect(kinds.has("war-declared")).toBe(true)
		expect(kinds.has("war-ended")).toBe(true)
		expect(entries.find((entry) => entry.kind === "resolution")).toMatchObject({ day: 150, empire: 3 })
		expect(WAR_SUMMARY.detail({ state, war: 77 })!.outcome).toBe("status-quo")
		expect(WAR_SUMMARY.list({ state }).summaries.some((summary) => summary.id === 77)).toBe(true)
	})

	it("logs a mutual pact once, in either direction and across months", () => {
		const state = fresh()
		state.relations.relations = state.relations.relations.filter((relation) => relation.from < 6 && relation.to < 6)
		HISTORY.month({ state })
		const before = state.history.events.length
		state.relations.relations.push({ kind: "embassy", from: 6, to: 7, day: state.day }, { kind: "embassy", from: 7, to: 6, day: state.day })
		HISTORY.month({ state })
		state.relations.relations.push({ kind: "nap", from: 8, to: 9, day: state.day })
		HISTORY.month({ state })
		state.relations.relations.push({ kind: "nap", from: 9, to: 8, day: state.day + 1 })
		HISTORY.month({ state })
		const formed = state.history.events.slice(before).filter((event) => event.kind === "pact-formed" && event.empire >= 6)
		expect(formed.map((event) => event.detail)).toEqual(["embassy", "nap"])
		state.relations.relations = state.relations.relations.filter((relation) => relation.from < 6)
		const mid = state.history.events.length
		HISTORY.month({ state })
		const ended = state.history.events.slice(mid).filter((event) => event.kind === "pact-ended")
		expect(ended.map((event) => event.detail).sort()).toEqual(["embassy", "nap"])
		expect(RELATIONS.pactName({ kind: "nap" })).toBe("a non-aggression pact")
	})

	it("writes event chains and resolutions as readable sentences without ids", () => {
		const state = fresh()
		state.events.records.push({
			day: 10, empire: 0, other: -1, kind: "anomaly", template: "lantern-field", level: 1, system: 0, body: -1, outcome: "completed", rewards: [],
			text: ["Anomaly \u00b7 Difficulty 1 \u00b7 120 days \u00b7 50 XP \u00b7 55 unity"],
		})
		state.community.history.push({ id: "galactic-market-form", proposer: 3, day: 11, outcome: "passed", target: -1, support: 1, oppose: 0, abstain: 0, vetoer: -1 })
		const entries = HISTORY_LOG.all({ state })
		const chain = entries.find((entry) => entry.kind === "event-chain" && entry.day === 10)!
		expect(chain.detail).toContain("Anomaly \u00b7 Difficulty 1 \u00b7 120 days \u00b7 50 XP \u00b7 55 unity")
		expect(chain.detail).not.toContain("lantern-field")
		expect(entries.find((entry) => entry.kind === "resolution" && entry.day === 11)!.detail).toBe("Galactic market form: passed")
	})

	it("keeps actor empires out of the yearly series", () => {
		const state = fresh()
		state.actors.records = [{ empire: 2, kind: "fallen", type: "test", cluster: 0, awakenedDay: -1, decadence: 0, nextDay: 0 }]
		const series = HISTORY.series({ state, measure: "economy" })
		expect(series.ids).not.toContain(2)
		expect(series.empires).toBe(series.ids.length)
		expect(series.samples.length).toBe(series.years * series.empires)
	})

	it("pages the log newest first and flags that older entries remain", () => {
		const entries: LogEntry[] = Array.from({ length: 450 }, (_, day) => ({ day, kind: "colony-founded", empire: 0, other: -1, ref: day, detail: "" }))
		const page = HISTORY_LOG.page({ entries, before: 450, limit: HISTORY_LOG.PAGE_SIZE })
		expect(page.entries.length).toBe(HISTORY_LOG.PAGE_SIZE)
		expect(page.entries[0]!.day).toBe(449)
		expect(page.more).toBe(true)
		const older = HISTORY_LOG.page({ entries, before: page.entries.at(-1)!.day, limit: HISTORY_LOG.PAGE_SIZE })
		expect(older.entries[0]!.day).toBe(page.entries.at(-1)!.day - 1)
		const sameDay: LogEntry[] = Array.from({ length: 10 }, (_, index) => ({ day: Math.floor(index / 5), kind: "colony-founded", empire: 0, other: -1, ref: index, detail: "" }))
		const split = HISTORY_LOG.page({ entries: sameDay, before: 5, limit: 7 })
		expect(split.entries.length).toBe(10)
		expect(split.more).toBe(false)
		expect(HISTORY_LOG.page({ entries, before: 100, limit: 500 }).more).toBe(false)
	})

	it("keeps at most KEYFRAME_MAX keyframes, thinning every other one when full, and finds the latest at or before a day", () => {
		const store = KEYFRAMES.empty()
		const state = STATE.createEmpty({ seed: "keyframes" })
		const step = KEYFRAMES.KEYFRAME_YEARS * DAYS_PER_YEAR
		for (let index = 0; index < 40; index++) {
			state.day = index * step
			KEYFRAMES.record({ store, state })
			expect(store.frames.length).toBeLessThanOrEqual(KEYFRAMES.KEYFRAME_MAX)
		}
		state.day = 39 * step
		KEYFRAMES.record({ store, state })
		expect(store.frames.filter((frame) => frame.day === 39 * step).length).toBe(1)
		expect(store.frames[0]!.day).toBe(0)
		const days = store.frames.map((frame) => frame.day)
		expect(days).toEqual([...days].sort((a, b) => a - b))
		expect(KEYFRAMES.nearest({ store, day: 5 * step + 3 })!.day).toBeLessThanOrEqual(5 * step + 3)
		KEYFRAMES.dropAfter({ store, day: 10 * step })
		expect(Math.max(...store.frames.map((frame) => frame.day))).toBeLessThanOrEqual(10 * step)
		expect(KEYFRAMES.bytes(store)).toBeGreaterThan(0)
	})

	it("a keyframe restore re-simulates to the identical state", () => {
		const store = KEYFRAMES.empty()
		const start = fresh()
		start.day = Math.ceil(start.day / (KEYFRAMES.KEYFRAME_YEARS * DAYS_PER_YEAR)) * KEYFRAMES.KEYFRAME_YEARS * DAYS_PER_YEAR
		const direct = STATE.deserialize(STATE.serialize(start))
		KEYFRAMES.record({ store, state: start })
		expect(store.frames.length).toBe(1)
		TICK.advance({ state: direct, days: 90 })
		const restored = STATE.deserialize(KEYFRAMES.nearest({ store, day: start.day + 90 })!.buffer.slice(0))
		TICK.advance({ state: restored, days: 90 })
		expect(STATE.hash(restored)).toBe(STATE.hash(direct))
	}, 120_000)

	it("caps the monthly top-bar series", () => {
		const state = fresh()
		const store = HISTORY_MONTHLY.empty()
		for (let month = 0; month < HISTORY_MONTHLY.MONTHLY_MAX + 10; month++) {
			state.day += 30
			HISTORY_MONTHLY.record({ store, state, empire: EMPIRE })
		}
		expect(store.rows.length).toBe(HISTORY_MONTHLY.MONTHLY_MAX)
		expect(store.firstDay).toBe(fresh().day + 30 * 11)
		const series = HISTORY_MONTHLY.series({ store })
		expect(series.samples.length).toBe(HISTORY_MONTHLY.MONTHLY_MAX * series.width)
		HISTORY_MONTHLY.record({ store, state, empire: 3 })
		expect(store.rows.length).toBe(1)
	})
})

describe("MODIFIERS.explain", () => {
	it("lines per source sum to MODIFIERS.of for every key a source gives", () => {
		const state = fresh()
		const scope = { kind: "empire", empire: EMPIRE } as const
		const set = MODIFIERS.of({ state, scope }) as Record<string, number>
		const keys = Object.keys(set) as ModifierKey[]
		expect(keys.length).toBeGreaterThan(3)
		for (const key of keys) {
			const lines = MODIFIERS.explain({ state, scope, key })
			expect(lines.every((line) => line.kind === "modifier" && line.value !== 0)).toBe(true)
			expect(total(lines)).toBeCloseTo(set[key]!, 9)
		}
	})
})

describe("tooltip breakdowns sum to the displayed number", () => {
	it("income of every resource equals the stored net, and its live lines equal what the next month settles", () => {
		for (const empire of [0, 5]) {
			const state = fresh()
			for (const colony of state.colonies) colony.queue = []
			const settled = STATE.deserialize(STATE.serialize(state))
			ECONOMY.month({ state: settled })
			let checked = 0
			for (const resource of RESOURCE_STOCK.RESOURCES) {
				const lines = explained(state, { kind: "empire", empire }, `income:${resource}`)
				expect(total(lines)).toBeCloseTo(state.stockpiles[empire]!.net[resource], 6)
				const live = lines.filter((line) => line.source !== "Change since last month")
				expect(total(live)).toBeCloseTo(settled.stockpiles[empire]!.net[resource], 6)
				if (settled.stockpiles[empire]!.net[resource] !== 0) checked++
			}
			expect(checked).toBeGreaterThan(3)
		}
	})

	it("stability, happiness, amenities and amenity use equal the colony report", () => {
		const state = fresh()
		STABILITY.month({ state })
		let checked = 0
		let unclamped = 0
		for (const colony of state.colonies.filter((entry) => [EMPIRE, 4, 5].includes(entry.empire))) {
			const scope = { kind: "colony", colony: colony.id } as const
			const report = colony.stability
			const stability = explained(state, scope, "stability")
			const happiness = explained(state, scope, "happiness")
			const amenities = explained(state, scope, "amenities")
			const use = explained(state, scope, "amenities-use")
			expect(total(stability)).toBeCloseTo(report.value, 6)
			expect(total(happiness)).toBeCloseTo(report.happiness, 6)
			expect(total(amenities)).toBeCloseTo(report.amenities, 6)
			expect(total(use)).toBeCloseTo(report.use, 6)
			expect(clampMagnitude(amenities)).toBeLessThan(1e-6)
			expect(clampMagnitude(use)).toBeLessThan(1e-6)
			if (report.value > 0 && report.value < 100) expect(clampMagnitude(stability)).toBeLessThan(1e-6)
			if (report.groupHappiness.every((value) => value > GROUP_CLAMP_MARGIN && value < 1 - GROUP_CLAMP_MARGIN)) {
				expect(clampMagnitude(happiness)).toBeLessThan(1e-6)
				unclamped++
			}
			expect(stability.some((line) => line.kind === "base" && line.value === 50)).toBe(true)
			checked++
		}
		expect(checked).toBeGreaterThan(1)
		expect(unclamped).toBeGreaterThan(0)
	})

	it("habitability equals the growth habitability of the group", () => {
		const state = fresh()
		let checked = 0
		for (const colony of state.colonies.slice(0, 12)) {
			for (const group of colony.groups) {
				const scope = { kind: "group", empire: colony.empire, colony: colony.id, species: group.speciesId, ethic: group.ethic } as const
				const lines = explained(state, scope, "habitability")
				const value = GROWTH.habitability({ state, colony, group })
				expect(total(lines)).toBeCloseTo(value, 9)
				if (value > 0 && value < 1) expect(clampMagnitude(lines)).toBeLessThan(1e-9)
				checked++
			}
		}
		expect(checked).toBeGreaterThan(3)
	})

	it("job output equals base output times the group multiplier, with no flat deficit halving", () => {
		const state = fresh()
		const colony = busiest(state, EMPIRE)
		const group = colony.groups[0]!
		const scope = { kind: "group", empire: EMPIRE, colony: colony.id, species: group.speciesId, ethic: group.ethic } as const
		const kind = state.empireTypes[EMPIRE]!.kind
		const mods = COLONY.groupMods({ state, colony, group, base: COLONY.modifiers({ state, colony: colony.id }) })
		let checked = 0
		for (const [id, row] of ECONOMY.JOBS) {
			if (colony.report.filled[id as keyof typeof colony.report.filled] <= 0) continue
			const [resource, amount] = Object.entries(GESTALT.jobTerms({ kind, row }).produces)[0] ?? []
			if (resource === undefined || amount === undefined) continue
			const expected = amount * ECONOMY.outputMult({ mods, job: id, resource })
			const lines = explained(state, scope, `job-output:${id as JobId}`)
			expect(total(lines)).toBeCloseTo(expected, 9)
			expect(lines.some((line) => line.kind === "base" && line.value === amount)).toBe(true)
			checked++
		}
		expect(checked).toBeGreaterThan(1)
		state.stockpiles[EMPIRE]!.deficits.minerals = true
		state.stockpiles[EMPIRE]!.deficits["consumer-goods"] = true
		for (const [id, row] of ECONOMY.JOBS) {
			const produced = Object.entries(GESTALT.jobTerms({ kind, row }).produces)[0]
			if (produced === undefined) continue
			const lines = explained(state, scope, `job-output:${id as JobId}`)
			expect(total(lines)).toBeCloseTo(produced[1] * ECONOMY.outputMult({ mods, job: id, resource: produced[0] }), 9)
			expect(lines.some((line) => line.source === "Resource deficit")).toBe(false)
		}
	})

	it("research speed, naval capacity, empire size and fleet power equal the model values", () => {
		const state = fresh()
		RELATIONS.month({ state })
		for (const empire of [EMPIRE, 2, 7]) {
			for (const area of RESEARCH.AREAS) {
				const lines = explained(state, { kind: "area", empire, area }, "research-speed")
				expect(total(lines)).toBeCloseTo(RESEARCH.speed({ state, empire, area }), 9)
				expect(clampMagnitude(lines)).toBeLessThan(1e-9)
			}
			const scope = { kind: "empire", empire } as const
			const cap = explained(state, scope, "naval-cap")
			expect(total(cap)).toBeCloseTo(NAVAL.cap({ state, empire }), 9)
			expect(clampMagnitude(cap)).toBeLessThan(1e-9)
			const size = explained(state, scope, "empire-size")
			expect(total(size)).toBeCloseTo(COST.empireSize({ state, empire }), 9)
			expect(clampMagnitude(size)).toBeLessThan(1e-9)
			const power = explained(state, scope, "fleet-power")
			expect(total(power)).toBeCloseTo(state.relations.strength[empire]!, 9)
			expect(power.some((line) => line.source === "Change since last month")).toBe(false)
		}
		expect(Math.max(...Array.from(state.relations.strength))).toBeGreaterThan(0)
	})

	it("sorts by absolute value, folds past the line limit into other and keeps the sum", () => {
		const lines: ExplainLine[] = Array.from({ length: 30 }, (_, index) => ({ source: `source ${index}`, kind: "modifier", value: (index % 2 === 0 ? 1 : -1) * (index + 1) }))
		const folded = EXPLAIN.fold({ lines, max: EXPLAIN.TOOLTIP_MAX_LINES })
		expect(folded.length).toBe(EXPLAIN.TOOLTIP_MAX_LINES)
		expect(folded.at(-1)!.source).toBe("Other")
		for (let index = 1; index < folded.length - 1; index++) expect(Math.abs(folded[index - 1]!.value)).toBeGreaterThanOrEqual(Math.abs(folded[index]!.value))
		expect(total(folded)).toBeCloseTo(total(lines), 9)
		const state = fresh()
		const answer = EXPLAIN.answer({ state, scope: { kind: "empire", empire: EMPIRE }, key: "income:energy" })
		expect(answer.lines.length).toBeLessThanOrEqual(EXPLAIN.TOOLTIP_MAX_LINES)
		expect(total(answer.lines)).toBeCloseTo(answer.total, 9)
	})

	it("answers an unknown object with no lines", () => {
		const state = fresh()
		expect(EXPLAIN.lines({ state, scope: { kind: "colony", colony: 99999 }, key: "stability" })).toEqual([])
		expect(EXPLAIN.lines({ state, scope: { kind: "empire", empire: 99999 }, key: "income:energy" })).toEqual([])
	})
})

describe("outliner", () => {
	it("lists only the selected empire's objects in the plan's group order, with positions", () => {
		const state = fresh()
		for (const empire of [EMPIRE, 3]) {
			const outliner = OUTLINER.of({ state, empire })
			expect(outliner.groups.map((group) => group.id)).toEqual(["colonies", "fleets", "starbases", "leaders", "ships", "activity"])
			const byId = new Map(outliner.groups.map((group) => [group.id, group]))
			const colonies = state.colonies.filter((colony) => colony.empire === empire)
			expect(byId.get("colonies")!.total).toBe(colonies.length)
			for (const row of byId.get("colonies")!.rows) {
				const colony = state.colonies[Number(row.id.split(":")[1])]!
				expect(colony.empire).toBe(empire)
				expect(row.system).toBe(colony.system)
				expect(row.x).toBe(state.galaxy.positions[colony.system * 2])
				expect(row.y).toBe(state.galaxy.positions[colony.system * 2 + 1])
				expect(row.section).toMatch(/^(Sector \d+|No sector)$/)
			}
			const fleets = state.fleets.fleets.filter((fleet) => fleet.empire === empire)
			const fleetRows = byId.get("fleets")!.rows.length + byId.get("ships")!.rows.length
			expect(fleetRows).toBe(fleets.length)
			for (const row of [...byId.get("fleets")!.rows, ...byId.get("ships")!.rows]) {
				expect(state.fleets.fleets.find((fleet) => fleet.id === Number(row.id.split(":")[1]))!.empire).toBe(empire)
			}
			expect(byId.get("leaders")!.total).toBe(state.leaders[empire]!.roster.length)
			expect(byId.get("starbases")!.total).toBe(state.starbases.bases.filter((base) => base.empire === empire).length)
		}
		const first = OUTLINER.of({ state, empire: EMPIRE })
		const second = OUTLINER.of({ state, empire: 3 })
		const ids = new Set(first.groups.flatMap((group) => group.rows.map((row) => row.id)))
		const colonyIds = (outliner: typeof first) => outliner.groups[0]!.rows.map((row) => row.id)
		expect(colonyIds(second).some((id) => ids.has(id))).toBe(false)
	})

	it("shows wars, projects, events and revolts in progress for that empire only", () => {
		const state = fresh()
		const war = { id: 4242, attacker: EMPIRE, defender: 1, casusBelli: "cb_humiliate", attackerGoal: "conquest", defenderGoal: "status_quo", start: 0, participants: [{ empire: EMPIRE, side: "attackers" }, { empire: 1, side: "defenders" }], battles: [], samples: [] } as unknown as War
		state.wars.active.push(war)
		state.megastructures.sites.push({ id: 5151, empire: EMPIRE, family: "solar-shell", stage: "solar-shell-sphere-2", target: "solar-shell-sphere-3", system: 3, body: 0, ship: -1, remaining: 12 })
		const own = OUTLINER.of({ state, empire: EMPIRE }).groups.find((group) => group.id === "activity")!
		const other = OUTLINER.of({ state, empire: 1 }).groups.find((group) => group.id === "activity")!
		expect(own.rows.map((row) => row.id)).toEqual(expect.arrayContaining(["war:4242", "site:5151"]))
		expect(other.rows.map((row) => row.id)).toContain("war:4242")
		expect(other.rows.map((row) => row.id)).not.toContain("site:5151")
		const site = own.rows.find((row) => row.id === "site:5151")!
		expect(site.system).toBe(3)
		expect(site.x).toBe(state.galaxy.positions[6])
		expect(OUTLINER.of({ state, empire: 9 }).groups.find((group) => group.id === "activity")!.rows.map((row) => row.id)).not.toContain("war:4242")
	})

	it("sends at most OUTLINER_SENT_ROWS_MAX rows per group and reports the real total", () => {
		const state = fresh()
		const source = state.fleets.fleets.find((fleet) => fleet.empire === EMPIRE && fleet.role === "military") ?? state.fleets.fleets.find((fleet) => fleet.empire === EMPIRE)!
		for (let index = 0; index < OUTLINER.OUTLINER_SENT_ROWS_MAX + 50; index++) state.fleets.fleets.push({ ...source, id: 100_000 + index, role: "military" })
		const group = OUTLINER.of({ state, empire: EMPIRE }).groups.find((entry) => entry.id === "fleets")!
		expect(group.rows.length).toBe(OUTLINER.OUTLINER_SENT_ROWS_MAX)
		expect(group.total).toBeGreaterThanOrEqual(OUTLINER.OUTLINER_SENT_ROWS_MAX + 50)
	})
})

describe("fog view", () => {
	it("hides unsurveyed systems' owners and bodies and shows everything for the all view", () => {
		const state = fresh()
		const empire = 2
		const mask = FOG.surveyed({ state, view: { kind: "empire", empire } })
		const hidden = mask.findIndex((value) => value === 0)
		const seen = mask.findIndex((value) => value === 1)
		expect(hidden).toBeGreaterThanOrEqual(0)
		expect(seen).toBeGreaterThanOrEqual(0)
		const all = FOG.surveyed({ state, view: { kind: "all" } })
		expect(all.every((value) => value === 1)).toBe(true)
		const owners = FOG.owners({ state, view: { kind: "empire", empire } })
		for (let system = 0; system < mask.length; system++) {
			expect(owners[system]).toBe(mask[system] === 1 ? state.galaxy.systemOwner[system] : -1)
		}
		const owned = state.galaxy.systemOwner.findIndex((owner, system) => owner >= 0 && mask[system] === 0)
		if (owned >= 0) expect(owners[owned]).toBe(-1)
		const hiddenView = FOG.system({ state, view: { kind: "empire", empire }, system: hidden })
		expect(hiddenView).toMatchObject({ surveyed: false, owner: -1, bodies: [], stations: [], fleets: [] })
		const fleet = state.fleets.fleets.find(entry => entry.travelLeft === 0 && entry.ships.length > 0)!
		const local = FOG.system({ state, view: {kind: "all"}, system: fleet.system })
		expect(local.fleets).toContainEqual(expect.objectContaining({id: fleet.id, ships: fleet.ships.length}))
		const outpost = state.territory.outposts[0]!
		const built = FOG.system({ state, view: {kind: "all"}, system: outpost.system })
		expect(built.stations.some(entry => entry.body === null && entry.empire === outpost.empire)).toBe(true)
		const seenView = FOG.system({ state, view: { kind: "empire", empire }, system: seen })
		expect(seenView.surveyed).toBe(true)
		expect(seenView.bodies.length).toBe(BODIES.ofSystem({ state, system: seen }).length)
		const everything = FOG.system({ state, view: { kind: "all" }, system: hidden })
		expect(everything.surveyed).toBe(true)
		expect(everything.bodies.length).toBe(BODIES.ofSystem({ state, system: hidden }).length)
		expect(FOG.owners({ state, view: { kind: "all" } })).toEqual(state.galaxy.systemOwner.map((owner) => (owner >= 0 && ACTOR_ROSTER.listed({ state, empire: owner }) ? owner : -1)))
	})
})

describe("worker message builders", () => {
	it("builds the monthly payloads for the selected empire only and keeps them bounded", () => {
		const state = fresh()
		expect(WORKER_MESSAGES.monthly({ state, view: { kind: "all" } })).toEqual([])
		const messages = WORKER_MESSAGES.monthly({ state, view: { kind: "empire", empire: EMPIRE } })
		expect(messages.map((message) => message.type)).toEqual(["outliner", "empire-summary"])
		const outliner = messages[0]!
		if (outliner.type !== "outliner") throw new Error("expected outliner")
		expect(outliner.outliner.empire).toBe(EMPIRE)
		for (const group of outliner.outliner.groups) expect(group.rows.length).toBeLessThanOrEqual(OUTLINER.OUTLINER_SENT_ROWS_MAX)
		expect(JSON.stringify(messages).length).toBeLessThan(250_000)
		const summary = messages[1]!
		if (summary.type !== "empire-summary") throw new Error("expected summary")
		expect(summary.summary.resources).toEqual(state.stockpiles[EMPIRE]!.resources)
		expect(summary.summary.net).toEqual(state.stockpiles[EMPIRE]!.net)
	})

	it("builds a snapshot with the fog mask and the keyframe days", () => {
		const state = fresh()
		const snapshot = WORKER_MESSAGES.snapshot({ state, view: { kind: "empire", empire: 2 }, speedIndex: 1, paused: false, mapMode: "ownership", keyframeDays: [0, 7200] })
		expect(snapshot.systemOwner.length).toBe(state.galaxy.systemCount)
		expect(snapshot.surveyed.length).toBe(state.galaxy.systemCount)
		expect(snapshot.keyframeDays).toEqual([0, 7200])
		expect(snapshot.surveyed.includes(0)).toBe(true)
	})

	it("builds history, event log, score, war and system replies with bounded sizes", () => {
		const state = fresh()
		const history = WORKER_MESSAGES.history({ state, measure: "pops" })
		if (history.type !== "history") throw new Error("expected history")
		expect(history.series.samples.length).toBe(history.series.years * history.series.empires)
		expect(history.series.years).toBeLessThanOrEqual(YEARS)
		const log = WORKER_MESSAGES.eventLog({ state, before: state.day + 1 })
		if (log.type !== "event-log") throw new Error("expected log")
		expect(log.page.entries.length).toBeLessThanOrEqual(2 * HISTORY_LOG.PAGE_SIZE)
		expect(log.page.entries.length).toBeGreaterThan(0)
		const score = WORKER_MESSAGES.score({ state })
		if (score.type !== "score") throw new Error("expected score")
		expect(score.score.latest.length).toBeGreaterThan(0)
		const wars = WORKER_MESSAGES.wars({ state })
		if (wars.type !== "wars") throw new Error("expected wars")
		expect(wars.list.summaries.length).toBeLessThanOrEqual(WAR_SUMMARY.WAR_SUMMARY_MAX)
		expect(WORKER_MESSAGES.war({ state, id: 987_654 })).toEqual({ type: "war", war: 987_654, detail: null })
		const system = WORKER_MESSAGES.system({ state, view: { kind: "all" }, system: 0 })
		if (system.type !== "system") throw new Error("expected system")
		expect(system.view.bodies.length).toBeGreaterThan(0)
		const explain = WORKER_MESSAGES.explain({ state, request: { scope: { kind: "empire", empire: EMPIRE }, key: "income:energy" } })
		if (explain.type !== "explain") throw new Error("expected explain")
		expect(explain.answer.lines.length).toBeLessThanOrEqual(EXPLAIN.TOOLTIP_MAX_LINES)
		expect(JSON.stringify([history, log, score, wars, system, explain]).length).toBeLessThan(400_000)
	})
})
