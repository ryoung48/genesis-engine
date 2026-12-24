import { describe, expect, it } from "vitest"
import { HISTORY } from "@/model/history/record"
import { PROVINCE_STATUS } from "@/model/history/record/status"
import { HISTORY_RNG } from "@/model/history/sim/engine/history-rng"
import { JOURNAL } from "@/model/history/sim/engine/journal"
import { SIM_ENGINE } from "@/model/history/sim/engine/simulation"
import { STATE } from "@/model/history/sim/engine/state"
import type { HistoryState } from "@/model/history/sim/engine/state/types"
import { FORAGER_LIMIT } from "@/model/history/sim/forager-limit"
import { SIM_RECORD } from "@/model/history/sim/record"
import { TARGET_PROFILE } from "@/model/history/sim/targets"
import { MIGRATION } from "@/model/society/migration"
import { TECH_LEVEL } from "@/model/society/tech-level"
import type { SerializedGenesisWorld } from "@/model/worker-protocol/types"
import { HISTORY_RUN } from "@/test/history-run"

const POINTS = 204000

function create() {
	return HISTORY_RUN.createEngine({
		seed: 14963991,
		leaderLevel: 3.15,
		numPoints: POINTS,
	})
}

function stepTo(state: HistoryState, year: number, seed = 14963991) {
	SIM_ENGINE.simulateUntil({
		state,
		targetTimeMs: year * STATE.yearMs,
		rng: HISTORY_RNG.createHistoryRng(seed + 99999),
		validate: false,
	})
}

function held(state: HistoryState, p: number) {
	return !state.desolate[p] && !state.stateless[p]
}

describe("target profile", () => {
	it("rises from the isolated to the connected held share with contact age", () => {
		const share = (years: number) => TARGET_PROFILE.contactShare({ years })
		expect(share(-100)).toBeCloseTo(0.28, 10)
		expect(share(0)).toBeCloseTo(0.28, 10)
		expect(share(1200)).toBeCloseTo(0.28 + 0.667 * (1 - Math.exp(-1)), 10)
		expect(share(1e9)).toBeCloseTo(0.947, 10)
	})

	it("sums every size row to one hundred percent", () => {
		for (const leaderLevel of [0, 0.84, 2.5, 3.15, 4.662, 6.19, 7.8])
			expect(
				TARGET_PROFILE.at({
					leaderLevel,
					habitableProvinces: 10974,
				}).sizeShares.reduce((sum, share) => sum + share, 0),
			).toBeCloseTo(1, 10)
	})

	it("reads the state-held and size shares from the leading TL tables", () => {
		for (const leaderLevel of [0, 0.84, 1.76, 3.15, 4.662, 7.8]) {
			const profile = TARGET_PROFILE.at({
				leaderLevel,
				habitableProvinces: 10974,
			})
			const plan = TECH_LEVEL.sizePlan({ leaderLevel })
			expect(profile.stateHeld).toBe(TECH_LEVEL.stateHeld({ leaderLevel }))
			;[...plan.percentages]
				.reverse()
				.forEach((share, b) => expect(profile.sizeShares[b]).toBe(share))
		}
		expect(
			TARGET_PROFILE.at({ leaderLevel: 3.15, habitableProvinces: 10974 })
				.stateHeld,
		).toBeCloseTo(0.4635, 4)
	})

	it("steps the size ceiling by leading TL and scales it with habitable provinces", () => {
		const at = (leaderLevel: number, habitableProvinces = 10974) =>
			TARGET_PROFILE.at({ leaderLevel, habitableProvinces }).ceiling
		expect(at(2.8)).toBe(500)
		expect(at(2.855)).toBe(809)
		expect(at(3.3)).toBe(1870)
		expect(at(4.662)).toBe(2014)
		expect(at(6.19)).toBe(2189)
		expect(at(4.662, 5487)).toBe(1007)
	})
})

describe("generated land status", () => {
	it("holds the target share of habitable provinces, all settled, with cradles apart", () => {
		const { engine, generated } = create()
		let heldCount = 0
		let habitable = 0
		let uninhabited = 0
		for (let p = 0; p < engine.P; p++) {
			if (engine.desolate[p]) continue
			habitable++
			if (engine.uninhabited[p]) uninhabited++
			if (!held(engine, p)) continue
			heldCount++
			expect(engine.settledYear[p]).toBeLessThanOrEqual(engine.startYear)
		}
		const target = TARGET_PROFILE.at({
			leaderLevel: TECH_LEVEL.defaultTarget,
			habitableProvinces: habitable,
		})
		const targetCount = Math.round(target.stateHeld * (habitable - uninhabited))
		expect(heldCount).toBeLessThanOrEqual(targetCount)
		expect(heldCount).toBeGreaterThanOrEqual(0.98 * targetCount)
		const cradles = generated.population?.cradles ?? []
		expect(cradles.length).toBeLessThanOrEqual(8)
		for (const cradle of cradles)
			expect(cradle.residenceYears).toBeGreaterThanOrEqual(2000)
		const { r_xyz } = generated.mesh
		const seeds = generated.provinces?.seeds as Int32Array
		const radius = generated.params.planetRadiusKm ?? 6371
		const spacing = (2000 * radius) / 6371
		for (let a = 0; a < cradles.length; a++)
			for (let b = a + 1; b < cradles.length; b++) {
				const x = seeds[cradles[a].province] * 3
				const y = seeds[cradles[b].province] * 3
				const cos =
					r_xyz[x] * r_xyz[y] +
					r_xyz[x + 1] * r_xyz[y + 1] +
					r_xyz[x + 2] * r_xyz[y + 2]
				expect(Math.acos(Math.min(1, cos)) * radius).toBeGreaterThanOrEqual(
					spacing,
				)
			}
	})

	it("starts the realm sizes on the target profile", () => {
		const { engine } = create()
		const sizes = new Array<number>(TARGET_PROFILE.bucketCount).fill(0)
		let held = 0
		for (let p = 0; p < engine.P; p++) {
			if (
				engine.desolate[p] ||
				engine.stateless[p] ||
				engine.parentCurrent[p] >= 0
			)
				continue
			const size = STATE.getNationProvinces({ state: engine, root: p }).length
			sizes[TARGET_PROFILE.bucketOf({ size })] += size
			held += size
		}
		const target = TARGET_PROFILE.at({
			leaderLevel: TECH_LEVEL.defaultTarget,
			habitableProvinces: held,
		})
		sizes.forEach((size, b) =>
			expect(Math.abs(size / held - target.sizeShares[b])).toBeLessThan(0.025),
		)
	})

	it("never places people on uninhabited land", () => {
		const { engine } = create()
		for (let p = 0; p < engine.P; p++)
			if (engine.uninhabited[p]) {
				expect(engine.stateless[p]).toBe(1)
				expect(engine.popRuralCurrent[p] + engine.popUrbanCurrent[p]).toBe(0)
				expect(MIGRATION.sentinel).toBeGreaterThanOrEqual(engine.settledYear[p])
			}
	})
})

describe("state emergence", () => {
	it("absorbs stateless land but never uninhabited land", () => {
		const { engine } = create()
		const before = Uint8Array.from(engine.uninhabited)
		engine.land.habitable = Math.round(engine.land.habitable * 1.3)
		const start = Math.round(engine.time / STATE.yearMs)
		const unheld = Uint8Array.from(engine.stateless)
		stepTo(engine, start + 1)
		expect(engine.land.counters.absorptions).toBeGreaterThan(0)
		const { areaKm2, foraging } = engine.land
		const realms = new Map<
			number,
			{ foragerKm2: number; agrarianKm2: number; absorbed: boolean }
		>()
		for (let p = 0; p < engine.P; p++) {
			if (!held(engine, p)) continue
			const nation = engine.sovereignCurrent[p]
			const land = realms.get(nation) ?? {
				foragerKm2: 0,
				agrarianKm2: 0,
				absorbed: false,
			}
			if (foraging[p]) land.foragerKm2 += areaKm2[p]
			else land.agrarianKm2 += areaKm2[p]
			if (unheld[p] && foraging[p]) land.absorbed = true
			realms.set(nation, land)
		}
		const grown = [...realms.values()].filter((land) => land.absorbed)
		expect(grown.length).toBeGreaterThan(0)
		for (const land of grown)
			expect(
				FORAGER_LIMIT.allows({ ...land, leaderLevel: engine.leaderLevel }),
			).toBe(true)
		expect(engine.land.counters.absorptionViolations).toBe(0)
		for (let p = 0; p < engine.P; p++)
			if (before[p] && engine.settledYear[p] > start + 1) {
				expect(engine.uninhabited[p]).toBe(1)
				expect(held(engine, p)).toBe(false)
			}
	}, 120_000)
})

describe("settlement", () => {
	it("moves population from the predecessor and turns the status over on arrival", () => {
		const { engine, generated } = create()
		const world = generated as unknown as SerializedGenesisWorld
		const state = SIM_RECORD.buildProceduralState({
			world,
			startTimeMs: engine.time,
		})
		const translator = SIM_RECORD.createTranslator({ state, world })
		SIM_RECORD.consumeJournal({ translator, transactions: engine.journal })
		JOURNAL.releaseSent(engine)
		const start = Math.round(engine.time / STATE.yearMs)
		const land = engine.land
		let p = -1
		for (let i = land.cursor; i < land.order.length && p < 0; i++) {
			const candidate = land.order[i]
			const predecessor = land.predecessor[candidate]
			if (
				predecessor >= 0 &&
				!engine.uninhabited[predecessor] &&
				engine.stateless[predecessor] &&
				engine.popRuralCurrent[predecessor] > 0
			) {
				p = candidate
				land.order[i] = land.order[land.cursor]
				land.order[land.cursor] = candidate
			}
		}
		expect(p).toBeGreaterThanOrEqual(0)
		const predecessor = land.predecessor[p]
		const ruralBefore = engine.popRuralCurrent[predecessor]
		engine.settledYear[p] = start + 1
		stepTo(engine, start + 1)
		SIM_RECORD.consumeJournal({ translator, transactions: engine.journal })
		JOURNAL.releaseSent(engine)
		expect(engine.uninhabited[p]).toBe(0)
		expect(engine.stateless[p]).toBe(1)
		const total =
			engine.popRuralCurrent[p] + engine.popRuralCurrent[predecessor]
		expect(engine.popRuralCurrent[p]).toBeGreaterThan(0)
		const growth = total / ruralBefore
		expect(growth).toBeGreaterThan(0.9)
		expect(growth).toBeLessThan(1.2)
		const own = engine.habitability[p]
		const source = engine.habitability[predecessor]
		expect(engine.popRuralCurrent[p] / total).toBeCloseTo(
			own / (own + source),
			2,
		)
		const frame = (timeMs: number) => HISTORY.frameAt({ state, timeMs })
		const arrival = state.record.events.provinceEvents
			.get(p)
			?.events.find((event) => event.kind === "status")
		expect(arrival?.payload.status).toBe(PROVINCE_STATUS.code.stateless)
		expect(frame((arrival?.timeMs ?? 0) - 1).provinceStatus?.[p]).toBe(
			PROVINCE_STATUS.code.uninhabited,
		)
		expect(frame(arrival?.timeMs ?? 0).provinceStatus?.[p]).toBe(
			PROVINCE_STATUS.code.stateless,
		)
	}, 120_000)
})
