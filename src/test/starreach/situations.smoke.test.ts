import { afterAll, beforeAll, describe, expect, it } from "vitest"
import { CONDITIONS } from "@/model/starreach/conditions"
import { STARREACH_GENERATION } from "@/model/starreach/generation"
import { MODIFIERS } from "@/model/starreach/modifiers"
import { SHORTAGES } from "@/model/starreach/shortages"
import type { NativeProgress } from "@/model/starreach/situations/types"
import { STATE } from "@/model/starreach/state"
import type { GameState } from "@/model/starreach/state/types"
import { TABLES } from "@/model/starreach/tables"
import type { SituationOpRow, SituationRow } from "@/model/starreach/tables/types"
import { REGISTRY } from "@/model/starreach/tick/registry"
import { defaultEmpire, resetRegistry } from "./economy-fixture"

const TRUE = { op: "const", value: true } as const
const FALSE = { op: "const", value: false } as const

function op(kind: SituationOpRow["op"], name: string, amount = 0): SituationOpRow {
	return { op: kind, name, amount, scaled: false, days: 0, floor: 0, cap: 0, guard: TRUE, group: 0, branch: 0, weight: 0, target: false }
}

const FIXTURE: SituationRow = {
	id: "fixture-engine",
	key: "fixture_engine",
	file: "fixture",
	line: 0,
	status: "fixture",
	scope: "country",
	startValue: 0,
	initialProgress: 10,
	bidirectional: false,
	permanent: false,
	sectionWeights: false,
	potential: TRUE,
	abortWhen: FALSE,
	monthly: { base: 5, native: "", terms: [{ desc: "needs-check", op: "add", amount: 100, value: "", checks: ["never"], when: TRUE }] },
	stages: [
		{ id: "one", end: 25, sectionWeight: 0, onFirstEnter: [], effects: [], resources: [] },
		{ id: "two", end: 50, sectionWeight: 0, onFirstEnter: [op("set-flag", "entered-two")], effects: [{ when: TRUE, archetype: "", target: false, modifiers: [{ key: "happiness", value: -0.1 }] }], resources: [] },
		{ id: "three", end: 70, sectionWeight: 0, onFirstEnter: [], effects: [], resources: [] },
	],
	approaches: [
		{ id: "wait", isDefault: true, potential: TRUE, aiBase: 1, aiStageBonus: [], effects: [], allow: TRUE, aiWeight: { base: 0, modifiers: [] }, resources: [] },
		{ id: "push", isDefault: false, potential: TRUE, aiBase: 0, aiStageBonus: [{ stage: 1, add: 3 }], effects: [{ when: TRUE, archetype: "", target: false, modifiers: [{ key: "happiness", value: -0.05 }] }], allow: TRUE, aiWeight: { base: 0, modifiers: [] }, resources: [] },
		{ id: "hidden", isDefault: false, potential: FALSE, aiBase: 9, aiStageBonus: [], effects: [{ when: TRUE, archetype: "", target: false, modifiers: [{ key: "happiness", value: 1 }] }], allow: TRUE, aiWeight: { base: 0, modifiers: [] }, resources: [] },
	],
	monthlyEvents: [],
	monthlyNull: 0,
	lostTarget: false,
	effects: [],
	onStart: [op("set-flag", "started")],
	onComplete: [op("add-resource", "energy", 100), op("set-flag", "completed"), op("destroy", "")],
	onFail: [op("set-flag", "failed"), op("destroy", "")],
	onAbort: [op("set-flag", "aborted")],
}

TABLES.situations().situations.push(FIXTURE)
const { SITUATION } = await import("@/model/starreach/situations")
const { AI_SITUATIONS } = await import("@/model/starreach/ai/situations")

let base: ArrayBuffer
let empire = -1

function fresh(): GameState {
	return STATE.deserialize(base.slice(0))
}

describe("starreach situation engine", () => {
	beforeAll(() => {
		REGISTRY.install({ domains: [REGISTRY.REGISTRATIONS.empire, REGISTRY.REGISTRATIONS.economy, REGISTRY.REGISTRATIONS.shortages, REGISTRY.REGISTRATIONS.situations] })
		const state = STARREACH_GENERATION.create({ seed: "situations-a", shape: "spiral_2" })
		empire = defaultEmpire({ state, kind: "regular" })
		base = STATE.serialize(state)
	})

	afterAll(() => {
		resetRegistry()
	})

	it("lists every definition of the 4.6.2 situation files with a status", () => {
		const rows = TABLES.situations().situations.filter((row) => row.file !== "fixture")
		expect(rows).toHaveLength(92)
		expect(rows.filter((row) => row.status === "built").map((row) => row.key).sort()).toEqual(expect.arrayContaining([
			"situation_alloys_deficit",
			"situation_consumer_goods_deficit",
			"situation_energy_deficit",
			"situation_exotic_gases_deficit",
			"situation_food_deficit",
			"situation_machine_uprising",
			"situation_mineral_deficit",
			"situation_planetary_revolt",
			"situation_rare_crystals_deficit",
			"situation_volatile_motes_deficit",
		]))
		expect(rows.filter((row) => row.status === "excluded").map((row) => row.file)).toEqual(expect.arrayContaining(["06_astral_planes_situations.txt", "07_cosmic_storms_situations.txt", "16_forceofwill_situations.txt"]))
		expect(rows.every((row) => row.stages.length > 0)).toBe(true)
		expect(rows.filter((row) => !row.sectionWeights && SITUATION.completeAt({ row }) <= 0).map((row) => row.key)).toEqual(["evolutionary_predators_situation"])
		expect(rows.filter((row) => row.sectionWeights).map((row) => row.key)).toEqual(["situation_nomad_economy", "situation_spirit_cultivation"])
	})

	it("reads the file schema values of the built rows", () => {
		const energy = SITUATION.row({ type: "situation-energy-deficit" })
		expect(energy.initialProgress).toBe(15)
		expect(energy.stages.map((stage) => stage.end)).toEqual([25, 50, 75, 100])
		expect(energy.monthly.terms.map((term) => [term.op, term.amount, term.value])).toEqual([["add", 0, "deficit_situation_progress_value"], ["subtract", 5, ""], ["subtract", 1, ""]])
		const revolt = SITUATION.row({ type: "situation-planetary-revolt" })
		expect(revolt.scope).toBe("colony")
		expect(revolt.stages.map((stage) => stage.end)).toEqual([25, 50, 75, 100])
		expect(SITUATION.firstEnterStage({ row: revolt, event: "unrest.4000" })).toBe(2)
		const uprising = SITUATION.row({ type: "situation-machine-uprising" })
		expect([uprising.initialProgress, uprising.monthly.base, SITUATION.completeAt({ row: uprising })]).toEqual([20, -2, 100])
	})

	it("finds stages, advances progress and ends at the bounds", () => {
		const record = { progress: 10, peak: 10 }
		expect(SITUATION.stageOf({ row: FIXTURE, progress: 24.9 })).toBe(0)
		expect(SITUATION.stageOf({ row: FIXTURE, progress: 25 })).toBe(1)
		expect(SITUATION.stageOf({ row: FIXTURE, progress: 400 })).toBe(2)
		expect(SITUATION.advance({ row: FIXTURE, record, delta: 20 })).toBe("running")
		expect(record).toEqual({ progress: 30, peak: 30 })
		expect(SITUATION.advance({ row: FIXTURE, record, delta: -40 })).toBe("fail")
		expect(record.peak).toBe(30)
		expect(SITUATION.advance({ row: FIXTURE, record: { progress: 60, peak: 60 }, delta: 10 })).toBe("complete")
		const permanent = { ...FIXTURE, permanent: true }
		const held = { progress: 60, peak: 60 }
		expect(SITUATION.advance({ row: permanent, record: held, delta: 50 })).toBe("running")
		expect(held.progress).toBe(70)
	})

	it("sums the monthly base with the terms whose checks hold", () => {
		const none: NativeProgress = { total: null, checks: {}, values: {} }
		expect(SITUATION.monthlyDelta({ row: FIXTURE, native: none })).toBe(5)
		expect(SITUATION.monthlyDelta({ row: FIXTURE, native: { ...none, checks: { never: () => true } } })).toBe(105)
		const native = SITUATION.row({ type: "situation-machine-uprising" })
		expect(SITUATION.monthlyDelta({ row: native, native: { total: () => 7, checks: {}, values: {} } })).toBe(7)
	})

	it("offers the approaches whose potential holds and lets the AI pick the heaviest by stage", () => {
		const state = fresh()
		const context = SITUATION.context({ state, empire })
		const available = SITUATION.available({ row: FIXTURE, context })
		expect(available.map((row) => row.id)).toEqual(["wait", "push"])
		expect(SITUATION.best({ candidates: available, stage: 0 }).id).toBe("wait")
		expect(SITUATION.best({ candidates: available, stage: 1 }).id).toBe("push")
		expect(CONDITIONS.evaluate({ predicate: FIXTURE.approaches[2]!.potential, context })).toBe(false)
	})

	it("runs a started situation through stage entries, approach effects and the complete ending", () => {
		const state = fresh()
		const before = state.stockpiles[empire]!.resources.energy
		const situation = SITUATION.start({ state, type: FIXTURE.id, empire, target: -1 })
		expect(situation).toMatchObject({ progress: 10, approach: "wait", flags: ["started"], entered: 0 })
		SITUATION.month({ state })
		SITUATION.month({ state })
		expect(situation.progress).toBe(20)
		expect(situation.flags).toEqual(["started"])
		SITUATION.month({ state })
		expect(situation.flags).toEqual(["started", "entered-two"])
		expect(SITUATION.listing({ state })).toEqual([{ id: `situation:${situation.id}`, type: FIXTURE.id, empire, target: -1, stage: 1, progress: 25, approach: "wait" }])
		const staged = MODIFIERS.of({ state, scope: { kind: "empire", empire } }) as Record<string, number>
		AI_SITUATIONS.step({ state })
		expect(situation.approach).toBe("push")
		const pushed = MODIFIERS.of({ state, scope: { kind: "empire", empire } }) as Record<string, number>
		expect(pushed["happiness"]! - staged["happiness"]!).toBeCloseTo(-0.05, 9)
		for (let month = 0; month < 9; month++) SITUATION.month({ state })
		expect(state.situations.active).toEqual([])
		expect(state.situations.records).toEqual([{ id: situation.id, type: FIXTURE.id, empire, target: -1, start: state.day, end: state.day, peak: situation.peak, outcome: "complete" }])
		expect(situation.flags).toEqual(["started", "entered-two", "completed"])
		expect(state.stockpiles[empire]!.resources.energy).toBe(Math.min(TABLES.economy().constants[0].stockpileCaps.energy ?? Number.POSITIVE_INFINITY, before + 100))
	})

	it("fails at 0, aborts when its trigger holds and drops silently when its potential stops holding", () => {
		const state = fresh()
		const failing = SITUATION.start({ state, type: FIXTURE.id, empire, target: -1 })
		failing.progress = 1
		FIXTURE.monthly.base = -5
		SITUATION.month({ state })
		FIXTURE.monthly.base = 5
		expect(state.situations.records.map((record) => record.outcome)).toEqual(["fail"])
		expect(failing.flags).toContain("failed")
		const aborted = SITUATION.start({ state, type: FIXTURE.id, empire, target: -1 })
		FIXTURE.abortWhen = TRUE
		SITUATION.month({ state })
		FIXTURE.abortWhen = FALSE
		expect(state.situations.records.map((record) => record.outcome)).toEqual(["fail", "abort"])
		expect(aborted.flags).toContain("aborted")
		SITUATION.start({ state, type: FIXTURE.id, empire, target: -1 })
		FIXTURE.potential = FALSE
		SITUATION.month({ state })
		FIXTURE.potential = TRUE
		expect(state.situations.active).toEqual([])
		expect(state.situations.records).toHaveLength(2)
	})

	it("validates approach changes", () => {
		const state = fresh()
		const situation = SITUATION.start({ state, type: FIXTURE.id, empire, target: -1 })
		expect(SITUATION.validate({ state, id: 99, empire, approach: "push" })).toEqual({ accepted: false, reason: "no-situation" })
		expect(SITUATION.validate({ state, id: situation.id, empire: empire + 1, approach: "push" })).toEqual({ accepted: false, reason: "not-owner" })
		expect(SITUATION.validate({ state, id: situation.id, empire, approach: "wait" })).toEqual({ accepted: false, reason: "already-approach" })
		expect(SITUATION.validate({ state, id: situation.id, empire, approach: "hidden" })).toEqual({ accepted: false, reason: "unavailable-approach" })
		expect(SITUATION.validate({ state, id: situation.id, empire, approach: "push" })).toEqual({ accepted: true })
	})

	it("starts another situation from a start-situation op and runs the add-resource op with its scale", () => {
		const state = fresh()
		const target = SITUATION.row({ type: "situation-energy-deficit" })
		const before = state.stockpiles[empire]!.resources.energy
		SITUATION.run({ state, ops: [{ ...op("start-situation", target.key), guard: TRUE }, { ...op("add-resource", "energy", 10), scaled: true }], empire, scale: 3, handlers: SITUATION.handlers({}) })
		expect(state.situations.active.map((entry) => entry.type)).toEqual([target.id])
		expect(state.stockpiles[empire]!.resources.energy).toBe(Math.min(TABLES.economy().constants[0].stockpileCaps.energy ?? Number.POSITIVE_INFINITY, before + 30))
	})

	it("keeps shortages and revolts in their own domains with the file's stage and ending rows", () => {
		const state = fresh()
		state.shortages.active.push({ empire, resource: "energy", progress: 60, approach: "do-nothing", start: state.day, peak: 60 })
		const row = SITUATION.row({ type: "situation-energy-deficit" })
		expect(SHORTAGES.stageOf({ shortage: state.shortages.active[0]! })).toBe(SITUATION.stageOf({ row, progress: 60 }))
		expect(row.onComplete.map((entry) => entry.name)).toEqual(["country_defaulted_in_situation_tooltip", "deficit.110"])
		expect(row.onAbort[0]).toMatchObject({ op: "add-resource", name: "energy", amount: 1000, scaled: true })
	})
})
