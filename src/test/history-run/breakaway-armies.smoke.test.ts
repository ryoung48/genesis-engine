import {
	afterEach,
	beforeAll,
	beforeEach,
	describe,
	expect,
	it,
	vi,
} from "vitest"
import { WAR } from "@/model/history/sim/engine/events/war"
import { HISTORY_RNG } from "@/model/history/sim/engine/history-rng"
import { MILITARY } from "@/model/history/sim/engine/military"
import { RECOVERY } from "@/model/history/sim/engine/military/recovery"
import { RECRUITMENT } from "@/model/history/sim/engine/military/recruitment"
import { STATE } from "@/model/history/sim/engine/state"
import type { HistoryState } from "@/model/history/sim/engine/state/types"
import { HISTORY_RUN } from "@/test/history-run"
import { REBEL_LOGISTICS_REPORT } from "@/test/history-run/report/military/rebel-logistics"
import type { RebelLogisticsObservation } from "@/test/history-run/report/military/rebel-logistics/types"

let state: HistoryState
let crown: number
let rebel: number
let supporter: number

function sovereigns(): number[] {
	return Array.from({ length: state.P }, (_, p) => p).filter(
		(p) => !state.desolate[p] && STATE.isSovereign({ state, p }),
	)
}

beforeAll(() => {
	state = HISTORY_RUN.createEngine({
		seed: 14963991,
		leaderLevel: 3.15,
		numPoints: 10000,
	}).engine
	for (const idx of [...state.activeWarIds])
		STATE.resolveWar({
			state,
			war: state.wars[idx],
			transferred: [],
			receiver: state.wars[idx].attacker,
		})
	crown = sovereigns()
		.filter((p) => STATE.getChildren({ state, p }).length >= 2)
		.sort(
			(a, b) =>
				STATE.getNationPopulation({ state, root: b }) -
				STATE.getNationPopulation({ state, root: a }),
		)[0]
	if (crown === undefined) throw new Error("missing faction fixture")
	;[rebel, supporter] = STATE.getChildren({ state, p: crown })
}, 120000)

describe("independent breakaway armies", () => {
	it("recalculates both territories without inheriting the depleted crown army", () => {
		const rebelProvinces = [
			...STATE.getNationProvinces({ state, root: rebel }),
			...STATE.getNationProvinces({ state, root: supporter }),
		]
		const excluded = new Set(rebelProvinces)
		const crownProvinces = STATE.getNationProvinces({
			state,
			root: crown,
		}).filter((p) => !excluded.has(p))
		const expectedCrown = RECRUITMENT.territoryTargets({
			state,
			nation: crown,
			provinces: crownProvinces,
		})
		const expectedRebel = RECRUITMENT.territoryTargets({
			state,
			nation: rebel,
			provinces: rebelProvinces,
		})
		expect(expectedCrown.army).toBeGreaterThan(0)
		expect(expectedRebel.army).toBeGreaterThan(0)
		expect(state.armyCurrent[rebel]).toBe(0)
		state.armyCurrent[crown] = 0
		state.time += STATE.deltaYear(0.5)
		const bill = RECRUITMENT.accrued({ state, nation: crown })
		expect(bill.army).toBeGreaterThan(0)
		const { settled, recruited, demobilized } = state.militaryTotals
		STATE.releaseFaction({
			state,
			p: rebel,
			supporters: [supporter],
			ruler: STATE.newHouse,
			rng: HISTORY_RNG.createHistoryRng(41),
		})
		for (const [nation, target] of [
			[crown, expectedCrown],
			[rebel, expectedRebel],
		] as const) {
			expect(state.armyCurrent[nation]).toBeCloseTo(target.army, 7)
			expect(RECRUITMENT.realmTargets({ state, nation }).knee).toBeCloseTo(
				target.knee,
			)
			expect(state.armySettledAt[nation]).toBe(state.time)
			expect(Number.isNaN(state.campaignSince[nation])).toBe(true)
			expect(state.campaignYears[nation]).toBe(0)
			expect(RECRUITMENT.accrued({ state, nation })).toEqual({
				army: 0,
				naval: 0,
			})
		}
		expect(STATE.getSovereign({ state, p: supporter })).toBe(rebel)
		expect(state.militaryTotals.settled - settled).toBeCloseTo(bill.army, 6)
		expect(
			state.militaryTotals.recruited -
				recruited -
				(state.militaryTotals.demobilized - demobilized),
		).toBeCloseTo(expectedCrown.army + expectedRebel.army, 6)
		MILITARY.validate({ state })
	})

	it("retains individual rebel-war cap observations and refills only the professional share at war", () => {
		const observations: RebelLogisticsObservation[] = []
		const diagnostics = REBEL_LOGISTICS_REPORT.attach({
			engine: state,
			record: (observation) => observations.push(observation),
		})
		try {
			const war = STATE.createActiveWar({
				state,
				attacker: crown,
				defender: rebel,
				options: { goal: "independence" },
				rng: HISTORY_RNG.createHistoryRng(42),
			})
			MILITARY.mobilize({ state, war })
			diagnostics.sample({ source: "annual" })
			const rows = observations.filter((row) => row.war === war.idx)
			expect(rows.some((row) => row.role === "crown")).toBe(true)
			expect(rows.some((row) => row.role === "rebel")).toBe(true)
			for (const row of rows) {
				expect(row.targets).toBeLessThanOrEqual(
					row.uncappedTargets * (1 + 1e-9),
				)
				expect(row.targetLimited).toBe(row.limits.logistics)
				expect(row.beyondKnee).toBe(
					row.coalitionDeployed >
						row.fieldKnee + Math.max(1, row.fieldKnee) * 1e-9,
				)
			}
			expect(state.campaignSince[rebel]).toBe(state.time)
			const army = state.armyCurrent[rebel] * 0.5
			state.armyCurrent[rebel] = army
			const recruited = state.militaryTotals.recruited
			state.time += STATE.deltaYear(0.5)
			const targets = RECRUITMENT.realmTargets({ state, nation: rebel })
			const refill = (rate: number) =>
				RECOVERY.recover({
					holdings: army,
					target: targets.army,
					rate,
					years: 0.5,
				})
			const share = targets.professionalShare
			const atWar = refill(0.75 * share)
			RECRUITMENT.settle({ state, nation: rebel })
			expect(state.armyCurrent[rebel]).toBeCloseTo(
				RECRUITMENT.reconcile({ holdings: atWar.holdings, targets }),
				7,
			)
			expect(state.militaryTotals.recruited - recruited).toBeCloseTo(
				atWar.replacements,
				7,
			)
			expect(atWar.replacements).toBeLessThan(
				refill(0.1 * (1 - share) + 0.75 * share).replacements,
			)
			MILITARY.validate({ state })
		} finally {
			diagnostics.detach()
		}
	})
})

describe("observational rebellion evaluation notes", () => {
	afterEach(() => vi.restoreAllMocks())
	beforeEach(() => {
		state.land.cohesionStep = 0
	})

	it("rejects the threshold boundary without consuming randomness or changing armies", () => {
		const overlord = sovereigns().find(
			(p) => STATE.getChildren({ state, p }).length > 0,
		)
		if (overlord === undefined) throw new Error("missing evaluation fixture")
		const subject = STATE.getChildren({ state, p: overlord })[0]
		const preview = MILITARY.rebellionPreview({ state, overlord, subject })
		const snapshot = [
			state.armyCurrent[overlord],
			state.treasuryCurrent[overlord],
			state.parentCurrent[subject],
		]
		const mock = vi
			.spyOn(MILITARY, "rebellionPreview")
			.mockReturnValue({ ...preview, threat: 0.45 })
		const rng = HISTORY_RNG.createHistoryRng(73)
		const draw = vi.spyOn(rng, "random")
		try {
			expect(
				WAR.rebel({
					state,
					overlord,
					subject,
					laxity: 0,
					succession: false,
					rng,
				}),
			).toBe(false)
			expect(draw).not.toHaveBeenCalled()
			const note = state.events.at(-1)!
			expect(note.tag).toBe("rebellion evaluated")
			expect(note.data.decision).toBe("threshold")
			expect(note.data.roll).toBe(-1)
			expect(note.data.threshold).toBe(0.45)
			expect(note.data.rebelBudgetLimited).toBe(preview.rebel.limits.budget)
			expect([
				state.armyCurrent[overlord],
				state.treasuryCurrent[overlord],
				state.parentCurrent[subject],
			]).toEqual(snapshot)
		} finally {
			mock.mockRestore()
			draw.mockRestore()
		}
	})

	it("records the single existing random draw for a probabilistic rejection", () => {
		const overlord = sovereigns().find(
			(p) => STATE.getChildren({ state, p }).length > 0,
		)
		if (overlord === undefined) throw new Error("missing evaluation fixture")
		const subject = STATE.getChildren({ state, p: overlord })[0]
		const preview = MILITARY.rebellionPreview({ state, overlord, subject })
		const mock = vi
			.spyOn(MILITARY, "rebellionPreview")
			.mockReturnValue({ ...preview, threat: 0.8 })
		const rng = HISTORY_RNG.createHistoryRng(74)
		const draw = vi.spyOn(rng, "random").mockReturnValue(0.9)
		try {
			expect(
				WAR.rebel({
					state,
					overlord,
					subject,
					laxity: 0.1,
					succession: true,
					rng,
				}),
			).toBe(false)
			expect(draw).toHaveBeenCalledTimes(1)
			const data = state.events.at(-1)!.data
			expect(data.decision).toBe("random")
			expect(data.roll).toBe(0.9)
			expect(data.threshold).toBeCloseTo(0.35, 12)
			expect(data.succession).toBe(true)
		} finally {
			mock.mockRestore()
			draw.mockRestore()
		}
	})
})
