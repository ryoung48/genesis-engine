import { describe, expect, it } from "vitest"
import { CHRONICLE } from "@/model/history/chronicle"
import { STEERING } from "@/model/history/chronicle/steering"
import type { Chronicle } from "@/model/history/chronicle/types"
import { STATEHOOD_DATES } from "@/model/society/migration/statehood-dates"
import { CHRONICLE_CALIBRATION } from "@/test/history-run/chronicle-calibration"
import { CHRONICLE_RULES } from "@/test/history-run/chronicle-rules"

describe("state-held land dates", () => {
	const graph = CHRONICLE_RULES.lattice({ count: 30, chord: false })
	const first = new Uint8Array(30)
	const second = new Uint8Array(30)
	for (let p = 10; p < 14; p++) first[p] = 1
	for (let p = 8; p < 18; p++) second[p] = 1
	const years = [100, 200]
	const dates = STATEHOOD_DATES.build({
		masks: [first, second],
		years,
		graph,
		seed: 7,
	})

	it("dates each province inside its anchor interval", () => {
		for (let p = 0; p < 30; p++) {
			if (first[p]) {
				expect(dates[p]).toBeGreaterThan(
					years[0] -
						STATEHOOD_DATES.settleLagYears -
						STATEHOOD_DATES.firstLeadYears,
				)
				expect(dates[p]).toBeLessThanOrEqual(
					years[0] - STATEHOOD_DATES.settleLagYears,
				)
			} else if (second[p]) {
				expect(dates[p]).toBeGreaterThan(years[0])
				expect(dates[p]).toBeLessThanOrEqual(
					years[1] - STATEHOOD_DATES.settleLagYears,
				)
			} else expect(dates[p]).toBe(Infinity)
		}
	})

	it("opens new land outward from land held earlier", () => {
		const hop = (p: number) => (p < 10 ? 10 - p : p - 13)
		const added = [8, 9, 14, 15, 16, 17]
		for (const p of added)
			for (const q of added)
				if (hop(p) < hop(q)) expect(dates[p]).toBeLessThan(dates[q])
	})

	it("keeps earlier dates when more anchors are built", () => {
		const longer = STATEHOOD_DATES.build({
			masks: [first, second, second.map(() => 1) as Uint8Array],
			years: [100, 200, 300],
			graph,
			seed: 7,
		})
		for (let p = 0; p < 30; p++)
			if (Number.isFinite(dates[p])) expect(longer[p]).toBe(dates[p])
	})
})

describe("steering", () => {
	it("computes the objective change of a hypothetical event exactly", () => {
		const graph = CHRONICLE_RULES.lattice({ count: 40, chord: true })
		const chronicle = CHRONICLE_RULES.run({ graph, seed: 3, untilYear: 600 })
		const state = CHRONICLE.stateAt({ chronicle, year: 600 })
		const targets = STEERING.targetsAt({
			anchors: chronicle.anchors,
			year: 610,
		})
		const living = [...state.realms.alive.keys()].filter(
			(realm) => state.realms.alive[realm],
		)
		living.sort((a, b) => state.realms.area[b] - state.realms.area[a])
		const [from, to] = [living[0], living[1]]
		const moved = state.realms.area[from] / 2
		const delta = STEERING.delta({
			state,
			targets,
			changes: [
				{
					before: state.realms.area[from],
					after: state.realms.area[from] - moved,
				},
				{ before: state.realms.area[to], after: state.realms.area[to] + moved },
			],
			realmDelta: 0,
		})
		const full = (areas: number[]) => {
			const hist = new Float64Array(STEERING.binCount)
			let total = 0
			for (const area of areas)
				if (area > 0) {
					hist[STEERING.binOf({ area })] += area
					total += area
				}
			return CHRONICLE_RULES.objective({
				hist,
				total,
				realms: areas.filter((area) => area > 0).length,
				targets,
			})
		}
		const areas = living.map((realm) => state.realms.area[realm])
		const after = areas.slice()
		after[0] -= moved
		after[1] += moved
		expect(delta).toBeCloseTo(full(after) - full(areas), 12)
	})
})

describe("chronicle rules", () => {
	const seeds = [1, 2, 3, 4, 5]

	it("keeps every realm connected and subjects free of subjects", () => {
		for (const seed of seeds) {
			const graph = CHRONICLE_RULES.lattice({ count: 40, chord: true })
			const chronicle = CHRONICLE_RULES.run({ graph, seed, untilYear: 1500 })
			const years = Array.from({ length: 60 }, (_, i) => 20 + i * 24)
			const check = CHRONICLE_CALIBRATION.structure({ chronicle, years })
			expect(check.disconnected).toBe(0)
			expect(check.subjectsWithSubjects).toBe(0)
			expect(check.endBeforeStart).toBe(0)
			expect(check.unmatchedEnds).toBe(0)
		}
	})

	it("produces secessions, breakups, wars and ties on a small graph", () => {
		const kinds = new Set<string>()
		for (const seed of seeds) {
			const chronicle = CHRONICLE_RULES.run({
				graph: CHRONICLE_RULES.lattice({ count: 40, chord: true }),
				seed,
				untilYear: 1500,
			})
			for (const kind of chronicle.log.kinds) kinds.add(String(kind))
		}
		expect(kinds.size).toBeGreaterThan(6)
	})

	it("replays by date to the simulated step-end state", () => {
		const chronicle = CHRONICLE_RULES.run({
			graph: CHRONICLE_RULES.lattice({ count: 40, chord: true }),
			seed: 9,
			untilYear: 900,
		})
		const end = chronicle.log.startYear + chronicle.log.stepStart.length * 10
		expect(
			CHRONICLE_CALIBRATION.stateDigest({
				state: CHRONICLE.stateAt({ chronicle, year: end }),
			}),
		).toBe(CHRONICLE_CALIBRATION.stateDigest({ state: chronicle.state }))
	})

	it("continues to exactly the run a single longer run produces", () => {
		const graph = CHRONICLE_RULES.lattice({ count: 40, chord: true })
		const whole = CHRONICLE_RULES.run({ graph, seed: 11, untilYear: 1200 })
		const part = CHRONICLE_RULES.run({ graph, seed: 11, untilYear: 600 })
		CHRONICLE.extend({
			chronicle: part,
			statehoodYear: part.statehoodYear,
			anchors: part.anchors,
			untilYear: 1200,
		})
		expect(CHRONICLE_CALIBRATION.logsEqual({ a: part.log, b: whole.log })).toBe(
			true,
		)
	})

	it("reads an earlier year from a checkpoint without disturbing the live state", () => {
		const chronicle: Chronicle = CHRONICLE_RULES.run({
			graph: CHRONICLE_RULES.lattice({ count: 40, chord: true }),
			seed: 5,
			untilYear: 1200,
		})
		const before = CHRONICLE_CALIBRATION.stateDigest({ state: chronicle.state })
		const early = CHRONICLE.stateAt({ chronicle, year: 300 })
		expect(early.year).toBe(300)
		expect(CHRONICLE_CALIBRATION.stateDigest({ state: chronicle.state })).toBe(
			before,
		)
	})
})
