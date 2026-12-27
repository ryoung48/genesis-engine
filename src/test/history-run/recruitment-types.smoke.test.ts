import { beforeAll, describe, expect, it, vi } from "vitest"
import { ECONOMY } from "@/model/history/sim/engine/economy"
import { PEACE } from "@/model/history/sim/engine/events/peace"
import { RAID } from "@/model/history/sim/engine/events/raid"
import { TAX } from "@/model/history/sim/engine/events/tax"
import { FIELDS } from "@/model/history/sim/engine/fields"
import { HISTORY_RNG } from "@/model/history/sim/engine/history-rng"
import { MILITARY } from "@/model/history/sim/engine/military"
import { COALITION } from "@/model/history/sim/engine/military/coalition"
import { COMMITMENT } from "@/model/history/sim/engine/military/commitment"
import { NAVY } from "@/model/history/sim/engine/military/navy"
import { RECOVERY } from "@/model/history/sim/engine/military/recovery"
import { RECRUITMENT } from "@/model/history/sim/engine/military/recruitment"
import { STATE } from "@/model/history/sim/engine/state"
import type { HistoryState, War } from "@/model/history/sim/engine/state/types"
import { TECH_EFFECTS } from "@/model/history/sim/engine/tech-effects"
import { GOVERNMENT_CATALOG } from "@/model/society/government"
import { HISTORY_RUN } from "@/test/history-run"

let state: HistoryState
let nations: number[]
let start: number
let rural: Float32Array
let urban: Float32Array
let governments: Uint8Array
let ships: Float64Array

function sovereigns(engine: HistoryState): number[] {
	return Array.from({ length: engine.P }, (_, p) => p).filter(
		(p) => !engine.desolate[p] && STATE.isSovereign({ state: engine, p }),
	)
}

function endWars(engine: HistoryState) {
	for (const idx of [...engine.activeWarIds])
		STATE.resolveWar({
			state: engine,
			war: engine.wars[idx],
			transferred: [],
			receiver: engine.wars[idx].attacker,
		})
}

beforeAll(() => {
	state = HISTORY_RUN.createEngine({
		seed: 14963991,
		leaderLevel: 3.15,
		numPoints: 30000,
	}).engine
	endWars(state)
	nations = sovereigns(state)
		.filter((p) => STATE.getChildren({ state, p }).length > 0)
		.sort(
			(a, b) =>
				MILITARY.armySize({ state, nation: b }) -
				MILITARY.armySize({ state, nation: a }),
		)
		.slice(0, 4)
	for (const nation of nations) {
		for (const other of [...state.relationColumns[nation]])
			STATE.setRelation({ state, a: nation, b: other, rel: STATE.rel.NONE })
	}
	rural = state.popRuralCurrent.slice()
	urban = state.popUrbanCurrent.slice()
	governments = state.governmentType.slice()
	ships = state.shipsCurrent.slice()
	start = state.time
}, 120000)

function reset() {
	endWars(state)
	state.time = start
	state.popRuralCurrent.set(rural)
	state.popUrbanCurrent.set(urban)
	state.governmentType.set(governments)
	state.shipsCurrent.set(ships)
	state.realmCache.clear()
	for (const nation of nations)
		for (const other of [...state.relationColumns[nation]])
			STATE.setRelation({ state, a: nation, b: other, rel: STATE.rel.NONE })
	for (const nation of nations) {
		const target = RECRUITMENT.realmTargets({ state, nation })
		state.armyCurrent[nation] = target.army * 0.5
		state.treasuryCurrent[nation] = 1e9
		state.armySettledAt[nation] = start
		state.campaignSince[nation] = Number.NaN
		state.campaignYears[nation] = 0
	}
}

function at(years: number): number {
	return start + STATE.deltaYear(years)
}

function settleAt(steps: number[]) {
	let expense = 0
	for (const years of steps) {
		state.time = at(years)
		expense += RECRUITMENT.settle({ state, nation: nations[0] }).army
	}
	return { army: state.armyCurrent[nations[0]], expense }
}

function clock(nation: number) {
	return [
		state.armyCurrent[nation],
		state.shipsCurrent[nation],
		state.armySettledAt[nation],
		state.campaignSince[nation],
		state.campaignYears[nation],
	]
}

function war(defender: number) {
	const active = STATE.createActiveWar({
		state,
		attacker: nations[0],
		defender,
		rng: HISTORY_RNG.createHistoryRng(1),
	})
	MILITARY.mobilize({ state, war: active })
	return active
}

function end(active: War) {
	STATE.resolveWar({
		state,
		war: active,
		transferred: [],
		receiver: nations[0],
	})
}

function peaceRefill(share: number): number {
	return 0.1 * (1 - share) + 0.75 * share
}

function befriend(pair: { leader: number; ally: number }) {
	STATE.setRelation({
		state,
		a: pair.leader,
		b: pair.ally,
		rel: STATE.rel.ALLY,
	})
	STATE.setDisposition({
		state,
		a: pair.leader,
		b: pair.ally,
		disposition: STATE.disp.TRUSTED,
	})
}

describe("recruitment and integrated military expense", () => {
	it("gives diminishing returns beyond the knee without exceeding the uncapped request", () => {
		for (const tribal of [false, true])
			for (const techLevel of [2.35, 3.37, 4.31]) {
				const target = RECRUITMENT.targets({
					manpower: 1e8,
					coastalManpower: 1e8,
					tribal,
					techLevel,
					surplus: 1e6,
					outputPerHead: 450,
					navalShare: 0,
				})
				const raw = target.uncapped
				expect(raw).toBeGreaterThan(target.knee)
				expect(target.army).toBeGreaterThan(target.knee)
				expect(target.army).toBeLessThan(raw)
				const raised =
					raw *
					Math.min(1, target.budget / (raw * target.home), target.safety / raw)
				expect(target.army).toBeCloseTo(
					raised *
						TECH_EFFECTS.logisticsScale({ knee: target.knee, troops: raised }),
					7,
				)
				expect(
					RECRUITMENT.reconcile({ holdings: raw, targets: target }),
				).toBeCloseTo(target.army, 7)
			}
	})

	it("derives the army and its professional share from the levy and paid requests", () => {
		const early = RECRUITMENT.targets({
			manpower: 1e6,
			coastalManpower: 1e6,
			tribal: false,
			techLevel: 3.15,
			surplus: (1e6 / 0.75) * ECONOMY.ducatsPerGram,
			outputPerHead: 450,
			navalShare: 0,
		})
		const late = RECRUITMENT.targets({
			manpower: 1e6,
			coastalManpower: 1e6,
			tribal: false,
			techLevel: 5,
			surplus: (5e6 / 0.75) * ECONOMY.ducatsPerGram,
			outputPerHead: 450,
			navalShare: 0,
		})
		expect(early.uncapped).toBeCloseTo(22750)
		expect(early.army).toBeCloseTo(22750)
		expect(early.professionalShare).toBeCloseTo(2750 / 22750, 9)
		expect(late.uncapped).toBeCloseTo(42500)
		expect(late.army).toBeCloseTo(35000)
		expect(late.professionalShare).toBeCloseTo(22500 / 42500, 9)
		expect(
			RECRUITMENT.targets({
				manpower: 1e6,
				coastalManpower: 1e6,
				tribal: false,
				techLevel: 5.93,
				surplus: 0,
				outputPerHead: 450,
				navalShare: 0,
			}).professionalShare,
		).toBe(0)
		const unpriced = RECRUITMENT.targets({
			manpower: 1e6,
			coastalManpower: 1e6,
			tribal: false,
			techLevel: 5.93,
			surplus: 1e6,
			outputPerHead: 0,
			navalShare: 0,
		})
		expect(unpriced.professionalShare).toBe(0)
		expect(unpriced.army).toBe(0)
	})

	it("scales the whole army when the budget is insufficient", () => {
		const target = RECRUITMENT.targets({
			manpower: 1e6,
			coastalManpower: 1e6,
			tribal: false,
			techLevel: 3.15,
			surplus: 1 / 0.75,
			outputPerHead: 450,
			navalShare: 0,
		})
		expect(target.uncapped).toBeCloseTo(20137.5, 9)
		expect(target.professionalShare).toBeCloseTo(137.5 / 20137.5, 12)
		expect(target.army).toBeGreaterThan(0)
		expect(target.army).toBeLessThan(target.uncapped)
		expect(target.army * target.home).toBeCloseTo(target.budget, 12)
		expect(target.remainingBudget).toBeCloseTo(0, 12)
		expect(target.limits).toEqual({
			budget: true,
			population: false,
			logistics: false,
		})
		const empty = RECRUITMENT.targets({
			manpower: 1e6,
			coastalManpower: 1e6,
			tribal: false,
			techLevel: 2.93,
			surplus: 0,
			outputPerHead: 450,
			navalShare: 0,
		})
		expect(empty.army).toBe(0)
	})

	it("caps the army at population safety when that is the strictest ceiling", () => {
		const target = RECRUITMENT.targets({
			manpower: 1000,
			coastalManpower: 1000,
			tribal: false,
			techLevel: 2.93,
			surplus: 1e6,
			outputPerHead: 450,
			navalShare: 0,
		})
		expect(target.army).toBeCloseTo(35, 9)
		expect(target.uncapped).toBeGreaterThan(35)
		expect(target.limits).toEqual({
			budget: false,
			population: true,
			logistics: false,
		})
	})

	it("refills the peaceful shortfall at the blended rate independent of subdivision", () => {
		reset()
		const nation = nations[0]
		const target = RECRUITMENT.realmTargets({ state, nation })
		const before = state.armyCurrent[nation]
		const rate = peaceRefill(target.professionalShare)
		const annual = settleAt([1])
		expect(annual.army / (before + (target.army - before) * rate)).toBeCloseTo(
			1,
			9,
		)
		const recovered = RECOVERY.recover({
			holdings: before,
			target: target.army,
			rate,
			years: 1,
		})
		expect(recovered.soldierYears).toBeGreaterThan(before)
		expect(recovered.soldierYears).toBeLessThan(annual.army)
		expect(annual.expense / (recovered.soldierYears * target.home)).toBeCloseTo(
			1,
			9,
		)
		for (const steps of [
			[0.5, 1],
			[0.25, 0.5, 0.75, 1],
			[0.001, 0.17, 0.63, 0.999, 1],
		]) {
			reset()
			const split = settleAt(steps)
			expect(split.army / annual.army).toBeCloseTo(1, 9)
			expect(split.expense / annual.expense).toBeCloseTo(1, 9)
		}
	})

	it("refills only the professional share in war and bills campaign soldier-years", () => {
		reset()
		const nation = nations[0]
		const active = war(nations[1])
		const target = RECRUITMENT.realmTargets({ state, nation })
		const before = state.armyCurrent[nation]
		const rate = 0.75 * target.professionalShare
		expect(target.campaign).toBeGreaterThan(target.home)
		expect(
			RECRUITMENT.upkeep({ state, nation }).army / (before * target.campaign),
		).toBeCloseTo(1, 12)
		const annual = settleAt([1])
		expect(annual.army / (before + (target.army - before) * rate)).toBeCloseTo(
			1,
			9,
		)
		const recovered = RECOVERY.recover({
			holdings: before,
			target: target.army,
			rate,
			years: 1,
		})
		expect(
			annual.expense / (recovered.soldierYears * target.campaign),
		).toBeCloseTo(1, 9)
		expect(COMMITMENT.fraction({ state, nation, war: active })).toBe(1)
		expect(COMMITMENT.soldiers({ state, nation, war: active })).toBe(
			annual.army,
		)
		MILITARY.validate({ state })
		for (const steps of [
			[0.5, 1],
			[0.001, 0.17, 0.63, 0.999, 1],
		]) {
			reset()
			war(nations[1])
			const split = settleAt(steps)
			expect(split.army / annual.army).toBeCloseTo(1, 9)
			expect(split.expense / annual.expense).toBeCloseTo(1, 9)
		}
	})

	it("counts a campaign spell from the first war joined to the last war left", () => {
		reset()
		const nation = nations[0]
		state.time = at(0.25)
		const first = war(nations[1])
		const second = war(nations[2])
		expect(state.campaignSince[nation]).toBe(at(0.25))
		expect(state.warsByMember.get(nation)).toEqual([first.idx, second.idx])
		state.time = at(0.5)
		end(first)
		expect(state.campaignSince[nation]).toBe(at(0.25))
		expect(state.campaignYears[nation]).toBe(0)
		expect(state.warsByMember.get(nation)).toEqual([second.idx])
		state.time = at(0.75)
		end(second)
		expect(state.campaignSince[nation]).toBeNaN()
		expect(state.campaignYears[nation]).toBeCloseTo(0.5, 9)
		expect(state.warsByMember.has(nation)).toBe(false)
		state.time = at(1)
		const target = RECRUITMENT.realmTargets({ state, nation })
		const before = clock(nation)
		const rate =
			0.5 * peaceRefill(target.professionalShare) +
			0.5 * 0.75 * target.professionalShare
		const due = RECRUITMENT.accrued({ state, nation })
		expect(clock(nation)).toEqual(before)
		const settled = RECRUITMENT.settle({ state, nation })
		expect(settled).toEqual(due)
		expect(
			state.armyCurrent[nation] /
				(before[0] + (target.army - before[0]) * rate),
		).toBeCloseTo(1, 9)
		const recovered = RECOVERY.recover({
			holdings: before[0],
			target: target.army,
			rate,
			years: 1,
		})
		expect(
			settled.army /
				(recovered.soldierYears *
					(target.home + (target.campaign - target.home) * 0.5)),
		).toBeCloseTo(1, 9)
		expect(state.armySettledAt[nation]).toBe(at(1))
		expect(state.campaignYears[nation]).toBe(0)
		expect(RECRUITMENT.accrued({ state, nation })).toEqual({
			army: 0,
			naval: 0,
		})
	})

	it("carries only the war time since the last settlement into the next bill", () => {
		reset()
		const nation = nations[0]
		state.time = at(0.25)
		const active = war(nations[1])
		settleAt([0.5])
		expect(state.campaignSince[nation]).toBe(at(0.25))
		expect(state.campaignYears[nation]).toBe(0)
		state.time = at(0.75)
		end(active)
		expect(state.campaignYears[nation]).toBeCloseTo(0.25, 9)
		state.time = at(1)
		const target = RECRUITMENT.realmTargets({ state, nation })
		const before = state.armyCurrent[nation]
		const rate =
			0.5 * peaceRefill(target.professionalShare) +
			0.5 * 0.75 * target.professionalShare
		const recovered = RECOVERY.recover({
			holdings: before,
			target: target.army,
			rate,
			years: 0.5,
		})
		const settled = RECRUITMENT.settle({ state, nation })
		expect(state.armyCurrent[nation] / recovered.holdings).toBeCloseTo(1, 9)
		expect(
			settled.army /
				(recovered.soldierYears *
					(target.home + (target.campaign - target.home) * 0.5)),
		).toBeCloseTo(1, 9)
	})

	it("keeps coalition membership authoritative even with an empty army", () => {
		reset()
		const active = war(nations[1])
		state.armyCurrent[nations[0]] = 0
		expect(MILITARY.atWar({ state, nation: nations[0] })).toBe(true)
		expect(
			COMMITMENT.soldiers({ state, nation: nations[0], war: active }),
		).toBe(0)
		const journalLength = state.pendingJournal.coalitions.length
		const eventsLength = state.events.length
		const snapshot = clock(nations[0])
		for (let i = 0; i < 4; i++) {
			MILITARY.atWar({ state, nation: nations[0] })
			MILITARY.threat({ state, attacker: nations[0], defender: nations[1] })
			TAX.previewBudget({ state })
		}
		expect(clock(nations[0])).toEqual(snapshot)
		expect(state.pendingJournal.coalitions.length).toBe(journalLength)
		expect(state.events.length).toBe(eventsLength)
		expect(active.participants[nations[0]]).toBe("attacker")
	})

	it("settles accrued expense exactly once and preserves expense through peace", () => {
		reset()
		const nation = nations[0]
		state.time = at(0.2)
		const active = war(nations[1])
		state.time = at(0.6)
		end(active)
		state.time = at(1)
		const expected = RECRUITMENT.accrued({ state, nation })
		expect(expected.army).toBeGreaterThan(
			state.armyCurrent[nation] *
				RECRUITMENT.realmTargets({ state, nation }).home,
		)
		const settledBefore = state.militaryTotals.settled
		TAX.runTax({ state, nation, previousTime: start })
		const budget = state.treasuryBudgetCurrent.get(nation)
		if (!budget) throw new Error("missing budget")
		expect(budget.armyExpenses / -expected.army).toBeCloseTo(1, 9)
		expect(budget.navalExpenses).toBeCloseTo(-expected.naval, 6)
		const charged = state.militaryTotals.settled - settledBefore
		expect(charged / expected.army).toBeCloseTo(1, 9)
		TAX.runTax({ state, nation, previousTime: state.time })
		expect(state.treasuryBudgetCurrent.get(nation)?.armyExpenses).toBe(0)
		expect(state.militaryTotals.settled - settledBefore).toBe(charged)
		expect(RECRUITMENT.accrued({ state, nation })).toEqual({
			army: 0,
			naval: 0,
		})
	})

	it("gives tribal and steppe governments wider levy eligibility and the same price scale", () => {
		const common = {
			manpower: 1e6,
			coastalManpower: 1e6,
			techLevel: 3.37,
			surplus: 100 / 0.75,
			outputPerHead: 450,
			navalShare: 0,
		}
		const settled = RECRUITMENT.targets({ ...common, tribal: false })
		const tribal = RECRUITMENT.targets({ ...common, tribal: true })
		expect(tribal.levyEligibility).toBe(0.05)
		expect(settled.levyEligibility).toBe(0.02)
		expect(tribal.uncapped - settled.uncapped).toBeCloseTo(30000, 6)
		expect(tribal.professionalShare).toBeLessThan(settled.professionalShare)
		for (const target of [settled, tribal]) {
			const share = target.professionalShare
			expect(share).toBeGreaterThan(0)
			expect(target.home).toBeCloseTo(
				(20 * (1 - share) + 200 * share) * ECONOMY.ducatsPerGram,
				12,
			)
			expect(target.campaign).toBeCloseTo(
				(62.5 * (1 - share) + 625 * share) * ECONOMY.ducatsPerGram,
				12,
			)
		}
		expect(tribal.shipHome).toBe(settled.shipHome)
		expect(tribal.shipCampaign).toBe(settled.shipCampaign)
		expect(
			GOVERNMENT_CATALOG.familyOfIndex(
				GOVERNMENT_CATALOG.indexOf("tribal_federation"),
			),
		).toBe("tribal")
	})
})

describe("military transitions and conservation", () => {
	it("demobilizes down to a lowered logistics ceiling at the next settlement", () => {
		reset()
		const nation = nations[0]
		const active = war(nations[1])
		settleAt([3])
		const before = state.armyCurrent[nation]
		const open = RECRUITMENT.realmTargets({ state, nation })
		const capped = Math.min(open.uncapped, open.safety)
		const cap = (0.25 * before ** 2) / capped
		const limit = vi.spyOn(TECH_EFFECTS, "fieldArmyKnee").mockReturnValue(cap)
		try {
			state.realmCache.clear()
			const target = RECRUITMENT.realmTargets({ state, nation })
			expect(target.army).toBeCloseTo(0.5 * before, 6)
			expect(state.armyCurrent[nation]).toBe(before)
			const demobilized = state.militaryTotals.demobilized
			settleAt([4])
			expect(state.armyCurrent[nation]).toBeCloseTo(target.army, 8)
			expect(state.militaryTotals.demobilized - demobilized).toBeCloseTo(
				before - target.army,
				6,
			)
			expect(state.events.at(-1)).toMatchObject({
				tag: "troops demobilized",
				time: at(4),
				data: { nation, cause: "recruitment ceiling" },
			})
			expect(COMMITMENT.soldiers({ state, nation, war: active })).toBe(
				state.armyCurrent[nation],
			)
		} finally {
			limit.mockRestore()
			state.realmCache.clear()
		}
		MILITARY.validate({ state })
	})

	it("applies diminishing returns to both sides of a rebellion preview", () => {
		reset()
		const overlord = nations.find(
			(nation) => STATE.getChildren({ state, p: nation }).length > 0,
		)
		if (overlord === undefined) throw new Error("missing crown fixture")
		const subject = STATE.getChildren({ state, p: overlord })[0]
		const real = MILITARY.rebellionPreview({ state, overlord, subject })
		const limit = vi.spyOn(TECH_EFFECTS, "fieldArmyKnee").mockReturnValue(1)
		try {
			const tight = MILITARY.rebellionPreview({ state, overlord, subject })
			expect(tight.crownStrength).toBeLessThan(real.crownStrength)
			expect(tight.rebelStrength).toBeLessThanOrEqual(real.rebelStrength)
			expect(tight.crown.army).toBeGreaterThan(1)
			expect(tight.crown.army).toBeLessThan(real.crown.army)
		} finally {
			limit.mockRestore()
		}
	})

	it("rejects nonfinite and negative holdings", () => {
		reset()
		const nation = nations[0]
		for (const holdings of [state.armyCurrent, state.shipsCurrent]) {
			const before = holdings[nation]
			try {
				for (const invalid of [Number.NaN, Number.POSITIVE_INFINITY, -1]) {
					holdings[nation] = invalid
					expect(() => MILITARY.validate({ state })).toThrow(
						"Invalid military holdings",
					)
				}
			} finally {
				holdings[nation] = before
			}
		}
		MILITARY.validate({ state })
	})

	it("uses retained loss pressure to turn the same controlled battle into a rout", () => {
		const outcomes: string[] = []
		for (const depleted of [false, true]) {
			reset()
			const nation = nations[0]
			state.armyCurrent[nation] = depleted ? 1000 : 500
			state.armyCurrent[nations[1]] = 500
			const active = war(nations[1])
			expect(active.entry[nation]).toBe(depleted ? 1000 : 500)
			if (depleted)
				MILITARY.applyLosses({
					state,
					war: active,
					members: [{ nation, force: 1000, soldiers: 1000 }],
					losses: 500,
				})
			const ratio =
				RECRUITMENT.strength({ state, nation }) /
				RECRUITMENT.strength({ state, nation: nations[1] })
			const rng = HISTORY_RNG.createHistoryRng(9)
			const rolls = [1 / (1 + 4 * ratio ** 3), 0.03]
			rng.random = () => rolls.shift() ?? 0.5
			const result = MILITARY.fight({
				state,
				war: active,
				eventAttacker: nation,
				site: -1,
				attackerMultiplier: 1,
				defenderMultiplier: 1,
				rng,
			})
			expect(result.attackerWon).toBe(false)
			expect(result.attackerArmy).toBeCloseTo(500, 8)
			expect(result.defenderArmy).toBeCloseTo(500, 8)
			expect(result.loserShortfall).toBe(depleted ? 0.5 : 0)
			outcomes.push(result.outcome)
		}
		expect(outcomes).toEqual(["normal", "rout"])
	})

	it("leaves holdings alone when the target grows and refills toward it at the next settlement", () => {
		reset()
		const nation = nations[0]
		settleAt([0.5])
		const before = state.armyCurrent[nation]
		FIELDS.prov.government.set({
			state,
			p: nation,
			value: GOVERNMENT_CATALOG.indexOf("chiefdom"),
		})
		expect(state.armyCurrent[nation]).toBe(before)
		const target = RECRUITMENT.realmTargets({ state, nation })
		expect(target.army).toBeGreaterThan(before)
		const rate = peaceRefill(target.professionalShare)
		settleAt([1.5])
		expect(
			state.armyCurrent[nation] / (before + (target.army - before) * rate),
		).toBeCloseTo(1, 9)
		expect(state.armyCurrent[nation]).toBeLessThan(target.army)
	})

	it("splits an army between two wars by the lead opponents' strength", () => {
		reset()
		const nation = nations[0]
		const first = war(nations[1])
		expect(COMMITMENT.fraction({ state, nation, war: first })).toBe(1)
		const second = war(nations[2])
		const weights = [nations[1], nations[2]].map((opponent) =>
			Math.max(1, RECRUITMENT.strength({ state, nation: opponent })),
		)
		const fractions = [first, second].map((active) =>
			COMMITMENT.fraction({ state, nation, war: active }),
		)
		fractions.forEach((fraction, index) =>
			expect(fraction).toBeCloseTo(
				0.1 + (0.8 * weights[index]) / (weights[0] + weights[1]),
				12,
			),
		)
		expect(fractions[0] + fractions[1]).toBeCloseTo(1, 12)
		expect(
			COMMITMENT.soldiers({ state, nation, war: second }) /
				(state.armyCurrent[nation] * fractions[1]),
		).toBeCloseTo(1, 12)
		expect(
			COMMITMENT.ships({ state, nation, war: first }) +
				COMMITMENT.ships({ state, nation, war: second }),
		).toBe(NAVY.ships({ state, nation }))
		expect(COMMITMENT.fraction({ state, nation: nations[1], war: first })).toBe(
			1,
		)
		expect(
			COMMITMENT.fraction({ state, nation: nations[1], war: second }),
		).toBe(0)
		end(first)
		expect(COMMITMENT.fraction({ state, nation, war: second })).toBe(1)
		expect(COMMITMENT.fraction({ state, nation, war: first })).toBe(0)
	})

	it("admits a ready ally to each war and drops it from a war when that war is refreshed", () => {
		reset()
		const ally = nations[3]
		for (const leader of [nations[1], nations[2]]) befriend({ leader, ally })
		const first = war(nations[1])
		const second = war(nations[2])
		expect(first.participants[ally]).toBe("defender")
		expect(second.participants[ally]).toBe("defender")
		expect(state.warsByMember.get(ally)).toEqual([first.idx, second.idx])
		expect(first.entry[ally]).toBe(state.armyCurrent[ally])
		expect(second.entry[ally]).toBe(state.armyCurrent[ally])
		expect(state.campaignSince[ally]).toBe(start)
		state.treasuryCurrent[ally] = -1e9
		expect(MILITARY.exhausted({ state, nation: ally })).toBe(true)
		COALITION.refresh({ state, war: first })
		expect(first.participants[ally]).toBeUndefined()
		expect(first.entry[ally]).toBeUndefined()
		expect(first.refusedCalls.has(ally)).toBe(true)
		expect(second.participants[ally]).toBe("defender")
		expect(state.warsByMember.get(ally)).toEqual([second.idx])
		expect(state.campaignSince[ally]).toBe(start)
		COALITION.refresh({ state, war: second })
		expect(second.participants[ally]).toBeUndefined()
		expect(state.warsByMember.has(ally)).toBe(false)
		expect(state.campaignSince[ally]).toBeNaN()
		expect(MILITARY.atWar({ state, nation: ally })).toBe(false)
	})

	it("changes membership only at refresh and bills an ally for the spells it fought", () => {
		reset()
		const ally = nations[2]
		befriend({ leader: nations[1], ally })
		const active = war(nations[1])
		expect(active.participants[ally]).toBe("defender")
		expect(state.campaignSince[ally]).toBe(start)
		STATE.setDisposition({
			state,
			a: nations[1],
			b: ally,
			disposition: STATE.disp.RIVAL,
		})
		expect(active.participants[ally]).toBe("defender")
		state.time = at(0.5)
		COALITION.refresh({ state, war: active })
		expect(active.participants[ally]).toBeUndefined()
		expect(state.campaignSince[ally]).toBeNaN()
		expect(state.campaignYears[ally]).toBeCloseTo(0.5, 9)
		STATE.setDisposition({
			state,
			a: nations[1],
			b: ally,
			disposition: STATE.disp.TRUSTED,
		})
		expect(active.participants[ally]).toBeUndefined()
		state.time = at(0.75)
		COALITION.refresh({ state, war: active })
		expect(active.participants[ally]).toBe("defender")
		expect(state.campaignSince[ally]).toBe(at(0.75))
		expect(active.entry[ally]).toBe(state.armyCurrent[ally])
		state.time = at(1)
		const target = RECRUITMENT.realmTargets({ state, nation: ally })
		const before = state.armyCurrent[ally]
		const rate =
			0.25 * peaceRefill(target.professionalShare) +
			0.75 * 0.75 * target.professionalShare
		RECRUITMENT.settle({ state, nation: ally })
		expect(
			state.armyCurrent[ally] / (before + (target.army - before) * rate),
		).toBeCloseTo(1, 9)
		expect(state.campaignSince[ally]).toBe(at(0.75))
		expect(state.campaignYears[ally]).toBe(0)
	})

	it("applies vassal obligations, union links, and backer membership at each refresh", () => {
		reset()
		const supporter = nations[2]
		STATE.setRelation({
			state,
			a: supporter,
			b: nations[0],
			rel: STATE.rel.VASSAL,
		})
		STATE.setDisposition({
			state,
			a: supporter,
			b: nations[0],
			disposition: STATE.disp.NEUTRAL,
		})
		const active = war(nations[1])
		expect(active.participants[supporter]).toBe("attacker")
		STATE.setDisposition({
			state,
			a: nations[0],
			b: supporter,
			disposition: STATE.disp.SUSPICIOUS,
		})
		COALITION.refresh({ state, war: active })
		expect(active.participants[supporter]).toBeUndefined()
		STATE.setRelation({
			state,
			a: supporter,
			b: nations[0],
			rel: STATE.rel.PU_SENIOR,
		})
		COALITION.refresh({ state, war: active })
		expect(active.participants[supporter]).toBe("attacker")
		STATE.setRelation({
			state,
			a: supporter,
			b: nations[0],
			rel: STATE.rel.NONE,
		})
		COALITION.refresh({ state, war: active })
		expect(active.participants[supporter]).toBeUndefined()
		active.goal = "throne"
		active.backers.push(supporter)
		COALITION.refresh({ state, war: active })
		expect(active.participants[supporter]).toBe("attacker")
		expect(state.warsByMember.get(supporter)).toEqual([active.idx])
		expect(active.allies.has(supporter)).toBe(true)
		active.backers.length = 0
		COALITION.refresh({ state, war: active })
		expect(active.participants[supporter]).toBeUndefined()
		expect(state.warsByMember.has(supporter)).toBe(false)
		expect(active.allies.has(supporter)).toBe(false)
	})

	it("counts accrued upkeep toward fiscal exhaustion and retains debt only for existing supporters", () => {
		reset()
		const ally = nations[2]
		befriend({ leader: nations[1], ally })
		const active = war(nations[1])
		expect(active.participants[ally]).toBe("defender")
		const surplus = ECONOMY.surplus({ state, p: ally })
		expect(surplus).toBeGreaterThan(0)
		state.time = at(1)
		const due = RECRUITMENT.accrued({ state, nation: ally })
		expect(due.army).toBeGreaterThan(0)
		const debt =
			-0.5 * surplus + 0.5 * Math.min(due.army + due.naval, 0.4 * surplus)
		FIELDS.prov.treasury.set({ state, p: ally, value: debt })
		expect(MILITARY.exhausted({ state, nation: ally })).toBe(true)
		COALITION.refresh({ state, war: active })
		expect(active.participants[ally]).toBeUndefined()
		RECRUITMENT.settle({ state, nation: ally })
		expect(state.treasuryCurrent[ally]).toBe(debt)
		expect(MILITARY.exhausted({ state, nation: ally })).toBe(false)
		COALITION.refresh({ state, war: active })
		expect(active.participants[ally]).toBeUndefined()
		FIELDS.prov.treasury.set({ state, p: ally, value: surplus })
		COALITION.refresh({ state, war: active })
		expect(active.participants[ally]).toBe("defender")
		FIELDS.prov.treasury.set({ state, p: ally, value: debt })
		COALITION.refresh({ state, war: active })
		expect(active.participants[ally]).toBe("defender")
	})

	it("retains a 1000-soldier entry strength after production casualties", () => {
		reset()
		const nation = nations[0]
		state.armyCurrent[nation] = 1000
		const active = war(nations[1])
		expect(active.entry[nation]).toBe(1000)
		const populationBefore = STATE.getNationPopulation({ state, root: nation })
		const casualties = state.militaryTotals.casualties
		MILITARY.applyLosses({
			state,
			war: active,
			members: [{ nation, force: 1000, soldiers: 1000 }],
			losses: 500,
		})
		expect(state.armyCurrent[nation]).toBeCloseTo(500, 8)
		expect(COMMITMENT.soldiers({ state, nation, war: active })).toBeCloseTo(
			500,
			8,
		)
		expect(state.militaryTotals.casualties - casualties).toBeCloseTo(500, 8)
		expect(active.entry[nation]).toBe(1000)
		// Provinces hold millions of people as 32-bit floats, which round to the nearest half person
		expect(
			Math.abs(
				populationBefore -
					STATE.getNationPopulation({ state, root: nation }) -
					500,
			),
		).toBeLessThanOrEqual(1)
		const rng = HISTORY_RNG.createHistoryRng(8)
		rng.random = () => 0.01
		const result = MILITARY.fight({
			state,
			war: active,
			eventAttacker: nation,
			site: -1,
			attackerMultiplier: 1,
			defenderMultiplier: 1,
			rng,
		})
		expect(result.attackerWon).toBe(false)
		expect(result.loserShortfall).toBeCloseTo(0.5, 8)
		expect(active.entry[nation]).toBe(1000)
		end(active)
		expect(active.entry).toEqual({})
		const surviving = state.armyCurrent[nation]
		expect(war(nations[1]).entry[nation]).toBe(surviving)
	})

	it("demobilizes above a shrunken population's ceiling without population credit", () => {
		reset()
		const nation = nations[0]
		const active = war(nations[1])
		state.time = at(0.5)
		const population = STATE.getNationPopulation({ state, root: nation })
		const held = state.armyCurrent[nation]
		for (const p of STATE.getNationProvinces({ state, root: nation })) {
			FIELDS.prov.population.rural.set({
				state,
				p,
				value: state.popRuralCurrent[p] * 0.05,
			})
			FIELDS.prov.population.urban.set({
				state,
				p,
				value: state.popUrbanCurrent[p] * 0.05,
			})
		}
		expect(state.armyCurrent[nation]).toBe(held)
		const target = RECRUITMENT.realmTargets({ state, nation })
		const ceiling = Math.min(target.army, target.safety)
		expect(held).toBeGreaterThan(ceiling)
		const demobilized = state.militaryTotals.demobilized
		const settled = RECRUITMENT.settle({ state, nation })
		expect(settled.army / (held * 0.5 * target.campaign)).toBeCloseTo(1, 9)
		expect(state.armyCurrent[nation]).toBeCloseTo(ceiling, 8)
		expect(state.militaryTotals.demobilized - demobilized).toBeCloseTo(
			held - ceiling,
			6,
		)
		expect(state.events.at(-1)).toMatchObject({
			tag: "troops demobilized",
			data: { nation, cause: "recruitment ceiling" },
		})
		expect(MILITARY.atWar({ state, nation })).toBe(true)
		expect(STATE.getNationPopulation({ state, root: nation })).toBeCloseTo(
			population * 0.05,
			0,
		)
		expect(COMMITMENT.soldiers({ state, nation, war: active })).toBe(
			state.armyCurrent[nation],
		)
		MILITARY.validate({ state })
		const tight = { ...target, army: 140, safety: 100 }
		expect(RECRUITMENT.reconcile({ holdings: 140, targets: tight })).toBe(100)
		expect(RECRUITMENT.reconcile({ holdings: 60, targets: tight })).toBe(60)
		expect(
			RECRUITMENT.reconcile({ holdings: Number.NaN, targets: tight }),
		).toBe(0)
	})

	it("uses identical fiscal, exhaustion, loot, and peace demands for every government family", () => {
		reset()
		const nation = nations[0]
		const victim = nations[1]
		const active = war(victim)
		const province = STATE.getNationProvinces({ state, root: victim })[0]
		const prices: number[] = []
		const revenue: number[] = []
		const asks: number[] = []
		for (const government of [
			GOVERNMENT_CATALOG.indexOf("feudal_monarchy"),
			GOVERNMENT_CATALOG.indexOf("chiefdom"),
			GOVERNMENT_CATALOG.indexOf("tribal_federation"),
			GOVERNMENT_CATALOG.indexOf("oligarchic_republic"),
			GOVERNMENT_CATALOG.indexOf("theocracy"),
		]) {
			state.governmentType[nation] = government
			state.realmCache.clear()
			const target = RECRUITMENT.realmTargets({ state, nation })
			prices.push(target.shipCampaign / target.crew)
			revenue.push(ECONOMY.revenue({ state, p: nation }))
			state.plunderedUntil[province] = 0
			const output = ECONOMY.provinceOutput({ state, p: province })
			const loot = MILITARY.plunder({
				state,
				raider: nation,
				loser: victim,
				province,
				sack: false,
			})
			expect(loot).toBeCloseTo((0.03 * output) / 3, 8)
			expect(MILITARY.exhausted({ state, nation })).toBe(false)
			asks.push(PEACE.buyoff({ state, war: active }))
		}
		expect(prices[0]).toBeGreaterThan(0)
		expect(new Set(prices).size).toBe(1)
		expect(new Set(revenue).size).toBe(1)
		expect(new Set(asks).size).toBe(1)
	})

	it("charges an undiscounted positive peace buyoff under every government", () => {
		reset()
		const active = war(nations[1])
		for (const p of STATE.getChildren({ state, p: nations[1] })) {
			FIELDS.prov.occupation.set({ state, p, value: active.idx })
			active.occupied.push(p)
		}
		const provinces = STATE.getNationProvinces({ state, root: nations[1] })
		const output = provinces.reduce(
			(sum, p) => sum + ECONOMY.provinceOutput({ state, p }),
			0,
		)
		const held = provinces.reduce(
			(sum, p) =>
				sum + (p === nations[1] ? 0 : ECONOMY.provinceOutput({ state, p })),
			0,
		)
		const threat = vi.spyOn(MILITARY, "threat").mockReturnValue(0.001)
		try {
			const asks: number[] = []
			for (const government of [
				GOVERNMENT_CATALOG.indexOf("feudal_monarchy"),
				GOVERNMENT_CATALOG.indexOf("chiefdom"),
				GOVERNMENT_CATALOG.indexOf("tribal_federation"),
				GOVERNMENT_CATALOG.indexOf("oligarchic_republic"),
				GOVERNMENT_CATALOG.indexOf("theocracy"),
			]) {
				state.governmentType[nations[1]] = government
				state.realmCache.clear()
				asks.push(PEACE.buyoff({ state, war: active }))
			}
			expect(asks[0]).toBeGreaterThan(0)
			expect(new Set(asks).size).toBe(1)
			expect(asks[0]).toBeCloseTo(
				0.999 *
					20 *
					(held / output) *
					ECONOMY.revenue({ state, p: nations[1] }),
				8,
			)
		} finally {
			threat.mockRestore()
		}
	})

	it("allows chiefdom and steppe raids while blocking every nontribal family", () => {
		for (const government of [
			GOVERNMENT_CATALOG.indexOf("feudal_monarchy"),
			GOVERNMENT_CATALOG.indexOf("chiefdom"),
			GOVERNMENT_CATALOG.indexOf("tribal_federation"),
			GOVERNMENT_CATALOG.indexOf("oligarchic_republic"),
			GOVERNMENT_CATALOG.indexOf("theocracy"),
		]) {
			reset()
			state.truces.clear()
			state.plunderedUntil.fill(0)
			const nation = nations[0]
			const before = state.armyCurrent[nation]
			FIELDS.prov.government.set({ state, p: nation, value: government })
			expect(state.armyCurrent[nation]).toBe(before)
			const raids = state.events.filter((note) => note.tag === "raid").length
			const rng = HISTORY_RNG.createHistoryRng(13)
			rng.random = () => 0
			RAID.runRaid({ state, nation, rng })
			const tribal = GOVERNMENT_CATALOG.familyOfIndex(government) === "tribal"
			expect(
				state.events.filter((note) => note.tag === "raid").length - raids,
			).toBe(tribal ? 1 : 0)
		}
	})

	it("raids only where the odds are good, and prefers safer loot", () => {
		reset()
		state.truces.clear()
		state.plunderedUntil.fill(0)
		const nation = nations[0]
		FIELDS.prov.government.set({
			state,
			p: nation,
			value: GOVERNMENT_CATALOG.indexOf("chiefdom"),
		})
		const rng = HISTORY_RNG.createHistoryRng(13)
		rng.random = () => 0
		const odds = MILITARY.raidOdds
		const threats = new Map<number, number>()
		const raidWith = (fallback: number) => {
			const spy = vi
				.spyOn(MILITARY, "raidOdds")
				.mockImplementation((params) => ({
					...odds(params),
					threat: threats.get(params.victim) ?? fallback,
				}))
			state.plunderedUntil.fill(0)
			const before = state.events.length
			try {
				RAID.runRaid({ state, nation, rng })
			} finally {
				spy.mockRestore()
			}
			return state.events.slice(before).find((note) => note.tag === "raid")
				?.data.victim
		}
		expect(raidWith(0.8)).toBeUndefined()
		const first = raidWith(0.05)
		expect(first).toBeDefined()
		threats.set(first as number, 0.8)
		const second = raidWith(0.05)
		expect(second).toBeDefined()
		expect(second).not.toBe(first)
	})

	it("preserves troops on succession and disbands an annexed army without transferring it", () => {
		const { engine } = HISTORY_RUN.createEngine({
			seed: 14963991,
			leaderLevel: 3.15,
			numPoints: 30000,
		})
		endWars(engine)
		const [victor, defeated] = sovereigns(engine)
		const enrolled = engine.armyCurrent[victor]
		STATE.foundRuler({
			state: engine,
			p: victor,
			ruler: { dynasty: -1, age: "fresh", claim: 3 },
			rng: HISTORY_RNG.createHistoryRng(12),
		})
		expect(engine.armyCurrent[victor]).toBe(enrolled)
		const before = engine.militaryTotals.demobilized
		const defeatedTroops = engine.armyCurrent[defeated]
		expect(defeatedTroops).toBeGreaterThan(0)
		STATE.repartitionNation({
			state: engine,
			nation: victor,
			subjects: STATE.getNationProvinces({ state: engine, root: defeated }),
		})
		expect(engine.armyCurrent[defeated]).toBe(0)
		expect(engine.shipsCurrent[defeated]).toBe(0)
		expect(engine.armySettledAt[defeated]).toBeNaN()
		expect(engine.armyCurrent[victor]).toBeLessThanOrEqual(enrolled)
		expect(engine.militaryTotals.demobilized - before).toBeGreaterThanOrEqual(
			defeatedTroops - 1e-9,
		)
		MILITARY.validate({ state: engine })
	}, 120000)
})
