import { afterEach, describe, expect, it, vi } from "vitest"
import { OUTBREAK_FRAME } from "@/model/history/record/disease"
import type { OutbreakFrameParams } from "@/model/history/record/disease/types"
import type { OutbreakRecord } from "@/model/history/record/types"
import { STATE } from "@/model/history/sim/engine/state"
import type { HistoryState } from "@/model/history/sim/engine/state/types"
import { DISEASE_CATALOG } from "@/model/society/disease"
import { ROUTES } from "@/model/society/infrastructure/trade/routing/network"
import type { RouteState } from "@/model/society/infrastructure/trade/routing/types"
import { DISEASE_FIXTURE } from "@/test/history-run/fixtures/disease"

const PLAGUE = 0

const FLUX = 2

const MINOR = 0

const MAJOR = 1

const APOCALYPTIC = 2

const { archetypes, tiers } = DISEASE_CATALOG

function fixture(): HistoryState {
	return DISEASE_FIXTURE.create({ count: 5, seed: 7 })
}

function infected(state: HistoryState, province: number, disease: number) {
	return state.disease.active.has(province * archetypes.length + disease)
}

function runOut(state: HistoryState): void {
	DISEASE_FIXTURE.spreadRoll({ state, random: 0.99 })
	while (DISEASE_FIXTURE.pendingTicks({ state }))
		DISEASE_FIXTURE.tick({ state })
}

afterEach(() => vi.restoreAllMocks())

describe("outbreak introduction", () => {
	it("infects one province, notes it and queues the monthly tick", () => {
		const state = fixture()
		DISEASE_FIXTURE.introduce({
			state,
			disease: PLAGUE,
			tier: MAJOR,
			origin: 2,
		})
		expect(state.disease.active.size).toBe(1)
		expect(infected(state, 2, PLAGUE)).toBe(true)
		const [note] = state.events
		expect(note.tag).toBe("outbreak")
		expect(note.data).toMatchObject({
			province: 2,
			disease: PLAGUE,
			tier: MAJOR,
			mortality: 0.25,
			end: STATE.deltaMonth(6),
		})
		expect(DISEASE_FIXTURE.pendingTicks({ state })).toBe(true)
	})

	it("draws the origin among provinces by urban population", () => {
		const state = fixture()
		DISEASE_FIXTURE.introduce({ state, disease: FLUX, tier: MAJOR, origin: 4 })
		expect(infected(state, 4, FLUX)).toBe(true)
		expect(infected(state, 0, FLUX)).toBe(false)
	})
})

describe("outbreak course", () => {
	it("removes the Major mortality over the outbreak and ends it", () => {
		const state = fixture()
		DISEASE_FIXTURE.introduce({
			state,
			disease: PLAGUE,
			tier: MAJOR,
			origin: 2,
		})
		runOut(state)
		expect(state.popRuralCurrent[2]).toBeCloseTo(
			DISEASE_FIXTURE.rural * 0.75,
			0,
		)
		expect(state.popUrbanCurrent[2]).toBeCloseTo(
			DISEASE_FIXTURE.urban * 0.75,
			0,
		)
		expect(state.popRuralCurrent[1]).toBe(DISEASE_FIXTURE.rural)
		expect(state.disease.active.size).toBe(0)
		expect(DISEASE_FIXTURE.pendingTicks({ state })).toBe(false)
	})

	it.each([
		{ tier: MINOR, months: 5, mortality: 0.25 * tiers[MINOR].mortality },
		{ tier: MAJOR, months: 6, mortality: 0.25 },
		{
			tier: APOCALYPTIC,
			months: 8,
			mortality: 0.25 * tiers[APOCALYPTIC].mortality,
		},
	])("scales a plague by its $tier tier", ({ tier, months, mortality }) => {
		const state = fixture()
		DISEASE_FIXTURE.introduce({ state, disease: PLAGUE, tier, origin: 2 })
		expect(state.events[0].data.end).toBe(STATE.deltaMonth(months))
		runOut(state)
		expect(state.popRuralCurrent[2]).toBeCloseTo(
			DISEASE_FIXTURE.rural * (1 - mortality),
			0,
		)
	})

	it("protects a recovered province until its immunity ends", () => {
		const state = fixture()
		DISEASE_FIXTURE.introduce({ state, disease: FLUX, tier: MAJOR, origin: 2 })
		runOut(state)
		const slot = 2 * archetypes.length + FLUX
		const end = state.disease.endMs[slot]
		expect(state.disease.immuneUntilMs[slot]).toBe(
			end + STATE.deltaYear(archetypes[FLUX].immunityYears),
		)
		state.time = state.disease.immuneUntilMs[slot] - 1
		DISEASE_FIXTURE.introduce({ state, disease: FLUX, tier: MAJOR, origin: 2 })
		expect(state.disease.active.size).toBe(0)
		state.time = state.disease.immuneUntilMs[slot]
		DISEASE_FIXTURE.introduce({ state, disease: FLUX, tier: MAJOR, origin: 2 })
		expect(infected(state, 2, FLUX)).toBe(true)
	})
})

describe("outbreak spread", () => {
	it("passes to adjacent provinces with the source tier", () => {
		const state = fixture()
		DISEASE_FIXTURE.introduce({
			state,
			disease: PLAGUE,
			tier: APOCALYPTIC,
			origin: 2,
		})
		DISEASE_FIXTURE.spreadRoll({ state, random: 0 })
		DISEASE_FIXTURE.tick({ state })
		expect(infected(state, 1, PLAGUE)).toBe(true)
		expect(infected(state, 3, PLAGUE)).toBe(true)
		expect(infected(state, 0, PLAGUE)).toBe(false)
		expect(state.disease.tier[1 * archetypes.length + PLAGUE]).toBe(APOCALYPTIC)
	})

	it("keeps one epidemic id along the spread and a new one per introduction", () => {
		const state = fixture()
		DISEASE_FIXTURE.introduce({
			state,
			disease: PLAGUE,
			tier: MAJOR,
			origin: 2,
		})
		DISEASE_FIXTURE.spreadRoll({ state, random: 0 })
		DISEASE_FIXTURE.tick({ state })
		DISEASE_FIXTURE.introduce({ state, disease: FLUX, tier: MAJOR, origin: 0 })
		const epidemics = state.events.map(({ data }) => [
			data.disease,
			data.epidemic,
		])
		expect(epidemics).toEqual([
			[PLAGUE, 0],
			[PLAGUE, 0],
			[PLAGUE, 0],
			[FLUX, 1],
		])
	})

	it("does not spread when every roll misses", () => {
		const state = fixture()
		DISEASE_FIXTURE.introduce({
			state,
			disease: PLAGUE,
			tier: MAJOR,
			origin: 2,
		})
		DISEASE_FIXTURE.spreadRoll({ state, random: 0.99 })
		DISEASE_FIXTURE.tick({ state })
		expect(state.disease.active.size).toBe(1)
	})

	it("does not depend on how crowded the target province is", () => {
		const state = fixture()
		state.popRuralCurrent[1] = 5
		state.popUrbanCurrent[1] = 0
		DISEASE_FIXTURE.introduce({
			state,
			disease: PLAGUE,
			tier: MAJOR,
			origin: 2,
		})
		DISEASE_FIXTURE.spreadRoll({ state, random: 0.05 })
		DISEASE_FIXTURE.tick({ state })
		expect(infected(state, 1, PLAGUE)).toBe(true)
		expect(infected(state, 3, PLAGUE)).toBe(true)
	})

	it("carries plague along a route faster than across a border", () => {
		const state = fixture()
		state.roads = {} as RouteState
		vi.spyOn(ROUTES, "stored").mockReturnValue([
			{ fromProvince: 2, toProvince: 4, kind: 2, pathRegions: [] },
		])
		DISEASE_FIXTURE.introduce({
			state,
			disease: PLAGUE,
			tier: MAJOR,
			origin: 2,
		})
		DISEASE_FIXTURE.spreadRoll({ state, random: 0.1 })
		DISEASE_FIXTURE.tick({ state })
		expect(infected(state, 4, PLAGUE)).toBe(true)
		expect(infected(state, 1, PLAGUE)).toBe(false)
		expect(infected(state, 3, PLAGUE)).toBe(false)
	})

	it("gives pox no route advantage", () => {
		const state = fixture()
		state.roads = {} as RouteState
		vi.spyOn(ROUTES, "stored").mockReturnValue([
			{ fromProvince: 2, toProvince: 4, kind: 2, pathRegions: [] },
		])
		DISEASE_FIXTURE.introduce({ state, disease: 1, tier: MAJOR, origin: 2 })
		DISEASE_FIXTURE.spreadRoll({ state, random: 0.05 })
		DISEASE_FIXTURE.tick({ state })
		expect(infected(state, 4, 1)).toBe(infected(state, 1, 1))
	})

	it("skips desolate and empty provinces", () => {
		const state = fixture()
		state.desolate[1] = 1
		state.popRuralCurrent[3] = 0
		state.popUrbanCurrent[3] = 0
		DISEASE_FIXTURE.introduce({
			state,
			disease: PLAGUE,
			tier: MAJOR,
			origin: 2,
		})
		DISEASE_FIXTURE.spreadRoll({ state, random: 0 })
		DISEASE_FIXTURE.tick({ state })
		expect(infected(state, 1, PLAGUE)).toBe(false)
		expect(infected(state, 3, PLAGUE)).toBe(false)
	})
})

describe("outbreak history", () => {
	function run(seed: number) {
		const state = DISEASE_FIXTURE.create({ count: 5, seed })
		DISEASE_FIXTURE.simulateYears({ state, years: 600 })
		return state.events
	}

	it("repeats exactly for the same seed", () => {
		const first = run(11)
		expect(first.length).toBeGreaterThan(0)
		expect(run(11)).toEqual(first)
	})

	it("ends every outbreak and never reinfects before immunity ends", () => {
		const events = run(11)
		const last = new Map<string, { end: number; immuneUntil: number }>()
		for (const { time, data } of events) {
			const key = `${data.province}:${data.disease}`
			const before = last.get(key)
			if (before) expect(time).toBeGreaterThanOrEqual(before.immuneUntil)
			const end = data.end as number
			expect(end).toBeGreaterThan(time)
			last.set(key, {
				end,
				immuneUntil:
					end +
					STATE.deltaYear(archetypes[data.disease as number].immunityYears),
			})
		}
	})

	it("draws every tier over many introductions", () => {
		const counts = [0, 0, 0]
		for (let seed = 1; seed <= 20; seed++)
			for (const { data } of run(seed)) counts[data.tier as number]++
		expect(counts.every((count) => count > 0)).toBe(true)
		expect(counts[MINOR]).toBeGreaterThan(counts[APOCALYPTIC])
	})
})

describe("frame fields", () => {
	const YEAR = 365 * 86_400_000

	const provinceMap = {
		realIdToCompact: new Map([
			["7", 0],
			["9", 1],
		]),
	} as unknown as OutbreakFrameParams["provinceMap"]

	function outbreak(overrides: Partial<OutbreakRecord>): OutbreakRecord {
		return {
			epidemicId: 0,
			provinceId: 7,
			diseaseId: PLAGUE,
			tier: MAJOR,
			mortality: 0.25,
			startMs: 0,
			endMs: 6 * 30 * 86_400_000,
			...overrides,
		}
	}

	function fields(outbreaks: OutbreakRecord[], timeMs: number) {
		return OUTBREAK_FRAME.frameFields({
			outbreaks,
			provinceMap,
			count: 2,
			timeMs,
		})
	}

	it("reports the active disease with its progress", () => {
		const frame = fields([outbreak({})], 3 * 30 * 86_400_000)
		expect(frame.provinceDisease[0]).toBe(PLAGUE)
		expect(frame.provinceDiseaseTier[0]).toBe(MAJOR)
		expect(frame.provinceDiseaseProgress[0]).toBeCloseTo(0.5)
		expect(frame.provinceDisease[1]).toBe(-1)
	})

	it("lists an epidemic once, from where it broke out", () => {
		const day = 86_400_000
		const frame = fields(
			[
				outbreak({ epidemicId: 4, provinceId: 9 }),
				outbreak({ epidemicId: 4, startMs: 30 * day }),
			],
			60 * day,
		)
		expect(Array.from(frame.provinceEpidemic)).toEqual([4, 4])
		expect(frame.epidemics).toEqual([
			{ id: 4, diseaseId: PLAGUE, tier: MAJOR, originProvince: 1 },
		])
	})

	it("reports nothing before the first outbreak", () => {
		const frame = fields([outbreak({ startMs: 100 })], 50)
		expect(Array.from(frame.provinceDisease)).toEqual([-1, -1])
	})

	it("fades the aftermark of a severe outbreak over five years", () => {
		const end = outbreak({}).endMs
		expect(fields([outbreak({})], end).provinceDiseaseAftermath[0]).toBeCloseTo(
			1,
		)
		expect(
			fields([outbreak({})], end + 2.5 * YEAR).provinceDiseaseAftermath[0],
		).toBeCloseTo(0.5)
		expect(
			fields([outbreak({})], end + 5 * YEAR).provinceDiseaseAftermath[0],
		).toBe(0)
	})

	it("leaves no aftermark below the mortality threshold", () => {
		const mild = outbreak({ diseaseId: FLUX, mortality: 0.03 })
		expect(fields([mild], mild.endMs).provinceDiseaseAftermath[0]).toBe(0)
	})

	it("shows no aftermark while the province is infected again", () => {
		const first = outbreak({})
		const second = outbreak({
			startMs: first.endMs + YEAR,
			endMs: first.endMs + YEAR + 6 * 30 * 86_400_000,
		})
		const frame = fields([first, second], first.endMs + YEAR + 86_400_000)
		expect(frame.provinceDisease[0]).toBe(PLAGUE)
		expect(frame.provinceDiseaseAftermath[0]).toBe(0)
	})

	it("lists the three archetypes as frame rows", () => {
		expect(OUTBREAK_FRAME.rows().map((row) => row.key)).toEqual([
			"plague",
			"pox",
			"flux",
		])
	})
})
