import { afterEach, beforeAll, describe, expect, it } from "vitest"
import { HISTORY_RNG } from "@/model/history/sim/engine/history-rng"
import { MILITARY } from "@/model/history/sim/engine/military"
import { COALITION } from "@/model/history/sim/engine/military/coalition"
import { COMMITMENT } from "@/model/history/sim/engine/military/commitment"
import { NAVY } from "@/model/history/sim/engine/military/navy"
import { RECRUITMENT } from "@/model/history/sim/engine/military/recruitment"
import { STATE } from "@/model/history/sim/engine/state"
import type { HistoryState, War } from "@/model/history/sim/engine/state/types"
import { MATH } from "@/model/shared/math/core"
import { HISTORY_RUN } from "@/test/history-run"

const OPTIONS = {
	seed: 14963991,
	leaderLevel: 3.15,
	numPoints: 30000,
}

let state: HistoryState
let a: number
let b: number
let c: number
let start: number

function declare(defender: number): War {
	const war = STATE.createActiveWar({
		state,
		attacker: a,
		defender,
		rng: HISTORY_RNG.createHistoryRng(42),
	})
	COALITION.refresh({ state, war })
	return war
}

function endWars(): void {
	for (const idx of [...state.activeWarIds])
		STATE.resolveWar({
			state,
			war: state.wars[idx],
			transferred: [],
			receiver: state.wars[idx].attacker,
		})
}

beforeAll(() => {
	state = HISTORY_RUN.createEngine(OPTIONS).engine
	endWars()
	;[a, b, c] = Array.from({ length: state.P }, (_, nation) => nation)
		.filter(
			(nation) =>
				!state.desolate[nation] && STATE.isSovereign({ state, p: nation }),
		)
		.sort(
			(x, y) =>
				MILITARY.armySize({ state, nation: y }) -
				MILITARY.armySize({ state, nation: x }),
		)
	for (const nation of [a, b, c])
		for (const other of [...state.relationColumns[nation]])
			STATE.setRelation({ state, a: nation, b: other, rel: STATE.rel.NONE })
	start = state.time
}, 120_000)

afterEach(() => {
	endWars()
	state.time = start
	for (const nation of [a, b, c]) {
		state.armySettledAt[nation] = start
		state.campaignYears[nation] = 0
	}
})

describe("derived commitment", () => {
	it("commits everything to a member's only war and nothing to a war it is not in", () => {
		const war = declare(b)
		expect(COMMITMENT.warsOf({ state, nation: a })).toEqual([war])
		expect(COMMITMENT.fraction({ state, nation: a, war })).toBe(1)
		expect(COMMITMENT.soldiers({ state, nation: a, war })).toBe(
			state.armyCurrent[a],
		)
		state.shipsCurrent[a] = 7.4
		expect(COMMITMENT.ships({ state, nation: a, war })).toBe(7)
		expect(COMMITMENT.warsOf({ state, nation: c })).toEqual([])
		expect(COMMITMENT.fraction({ state, nation: c, war })).toBe(0)
		expect(COMMITMENT.soldiers({ state, nation: c, war })).toBe(0)
		expect(COMMITMENT.ships({ state, nation: c, war })).toBe(0)
	})

	it("keeps a fifth evenly at every front and weights the rest by the lead opponent's strength", () => {
		state.armyCurrent[b] = 1_000_000
		state.armyCurrent[c] = 1
		const strong = declare(b)
		const weak = declare(c)
		const weights = [b, c].map((nation) =>
			Math.max(1, RECRUITMENT.strength({ state, nation })),
		)
		const total = weights[0] + weights[1]
		const fractions = [strong, weak].map((war) =>
			COMMITMENT.fraction({ state, nation: a, war }),
		)
		expect(weights[0]).toBeGreaterThan(weights[1])
		expect(fractions[0]).toBeCloseTo(0.1 + (0.8 * weights[0]) / total, 12)
		expect(fractions[1]).toBeCloseTo(0.1 + (0.8 * weights[1]) / total, 12)
		expect(fractions[1]).toBeGreaterThanOrEqual(0.1)
		expect(fractions[0] + fractions[1]).toBeCloseTo(1, 12)
		expect(
			COMMITMENT.soldiers({ state, nation: a, war: strong }) +
				COMMITMENT.soldiers({ state, nation: a, war: weak }),
		).toBeCloseTo(state.armyCurrent[a], 6)
		expect(COMMITMENT.soldiers({ state, nation: a, war: weak })).toBeCloseTo(
			state.armyCurrent[a] * fractions[1],
			6,
		)
		expect(COMMITMENT.fraction({ state, nation: b, war: strong })).toBe(1)
	})

	it("follows the army as it changes without touching the war", () => {
		const strong = declare(b)
		declare(c)
		const fraction = COMMITMENT.fraction({ state, nation: a, war: strong })
		const entry = strong.entry[a]
		state.armyCurrent[a] *= 0.5
		expect(COMMITMENT.fraction({ state, nation: a, war: strong })).toBe(
			fraction,
		)
		expect(COMMITMENT.soldiers({ state, nation: a, war: strong })).toBeCloseTo(
			entry * 0.5 * fraction,
			6,
		)
		expect(strong.entry[a]).toBe(entry)
	})

	it("apportions whole ships across wars by the same fractions", () => {
		state.armyCurrent[b] = 1_000_000
		state.armyCurrent[c] = 1
		const wars = [declare(b), declare(c)]
		state.shipsCurrent[a] = 7.4
		const ships = wars.map((war) => COMMITMENT.ships({ state, nation: a, war }))
		expect(ships).toEqual(
			MATH.apportion({
				shares: wars.map((war) =>
					COMMITMENT.fraction({ state, nation: a, war }),
				),
				total: 7,
			}),
		)
		expect(ships[0] + ships[1]).toBe(NAVY.ships({ state, nation: a }))
		expect(ships[0]).toBeGreaterThan(ships[1])
		expect(ships.every(Number.isInteger)).toBe(true)
	})

	it("caps a war's losses at the soldiers committed to it", () => {
		const strong = declare(b)
		declare(c)
		const army = state.armyCurrent[a]
		const committed = COMMITMENT.soldiers({ state, nation: a, war: strong })
		expect(committed).toBeLessThan(army)
		const applied = MILITARY.applyTroopLosses({
			state,
			war: strong,
			losses: { [a]: army * 2 },
		})
		expect(applied[a]).toBeCloseTo(committed, 6)
		expect(state.armyCurrent[a]).toBeCloseTo(army - committed, 6)
	})
})

describe("war membership", () => {
	it("starts a war without members and enrolls them on refresh", () => {
		const war = STATE.createActiveWar({
			state,
			attacker: a,
			defender: b,
			rng: HISTORY_RNG.createHistoryRng(42),
		})
		expect(war.participants).toEqual({})
		expect(war.entry).toEqual({})
		expect(state.warsByMember.has(a)).toBe(false)
		expect(Number.isNaN(state.campaignSince[a])).toBe(true)
		COALITION.refresh({ state, war })
		expect(war.participants).toEqual({ [a]: "attacker", [b]: "defender" })
		expect(war.entry).toEqual({
			[a]: state.armyCurrent[a],
			[b]: state.armyCurrent[b],
		})
		expect(state.warsByMember.get(a)).toEqual([war.idx])
		expect(state.warsByMember.get(b)).toEqual([war.idx])
		expect(COALITION.sideMembers({ war, side: "attacker" })).toEqual([a])
		expect(COALITION.sideMembers({ war, side: "defender" })).toEqual([b])
	})

	it("lists a member's wars in ascending order", () => {
		const first = declare(b)
		const second = declare(c)
		expect(state.warsByMember.get(a)).toEqual([first.idx, second.idx])
		expect(COMMITMENT.warsOf({ state, nation: a })).toEqual([first, second])
		expect(state.warsByMember.get(c)).toEqual([second.idx])
	})

	it("keeps members and their entry strength through battle losses", () => {
		const war = declare(b)
		const members = { ...war.participants }
		const entry = { ...war.entry }
		const armies = state.armyCurrent[a] + state.armyCurrent[b]
		const rng = HISTORY_RNG.createHistoryRng(42)
		const first = MILITARY.fight({
			state,
			war,
			eventAttacker: a,
			site: -1,
			attackerMultiplier: 1,
			defenderMultiplier: 1,
			rng,
		})
		const surviving = state.armyCurrent[a] + state.armyCurrent[b]
		expect(surviving).toBeLessThan(armies)
		const second = MILITARY.fight({
			state,
			war,
			eventAttacker: a,
			site: -1,
			attackerMultiplier: 1,
			defenderMultiplier: 1,
			rng,
		})
		expect(second.attackerArmy + second.defenderArmy).toBeLessThan(
			first.attackerArmy + first.defenderArmy,
		)
		expect(second.attackerArmy + second.defenderArmy).toBeCloseTo(surviving, 6)
		expect(war.participants).toEqual(members)
		expect(war.entry).toEqual(entry)
		expect(state.warsByMember.get(a)).toEqual([war.idx])
	})

	it("removes an absorbed realm from every war it was in", () => {
		const first = declare(b)
		const second = declare(c)
		COALITION.drop({ state, nation: a })
		for (const war of [first, second]) {
			expect(war.participants[a]).toBeUndefined()
			expect(war.entry[a]).toBeUndefined()
		}
		expect(first.participants).toEqual({ [b]: "defender" })
		expect(state.warsByMember.has(a)).toBe(false)
		expect(state.warsByMember.get(b)).toEqual([first.idx])
		expect(COMMITMENT.fraction({ state, nation: a, war: first })).toBe(0)
		expect(Number.isNaN(state.campaignSince[a])).toBe(true)
		expect(Number.isNaN(state.campaignSince[b])).toBe(false)
	})

	it("empties a closed war and leaves the members' other wars alone", () => {
		const first = declare(b)
		const second = declare(c)
		COALITION.close({ state, war: first })
		expect(first.participants).toEqual({})
		expect(first.entry).toEqual({})
		expect(first.allies.size).toBe(0)
		expect(state.warsByMember.has(b)).toBe(false)
		expect(state.warsByMember.get(a)).toEqual([second.idx])
		expect(COMMITMENT.fraction({ state, nation: a, war: second })).toBe(1)
		expect(second.participants).toEqual({ [a]: "attacker", [c]: "defender" })
	})

	it("does not enroll anyone in a resolved war", () => {
		const war = declare(b)
		STATE.resolveWar({ state, war, transferred: [], receiver: a })
		COALITION.refresh({ state, war })
		expect(war.participants).toEqual({})
		expect(state.warsByMember.has(a)).toBe(false)
	})
})

describe("campaign clocks", () => {
	it("opens one spell at the first war and banks it on leaving the last", () => {
		const first = declare(b)
		expect(state.campaignSince[a]).toBe(start)
		expect(state.campaignYears[a]).toBe(0)
		state.time = start + STATE.deltaYear(0.5)
		const second = declare(c)
		expect(state.campaignSince[a]).toBe(start)
		expect(state.campaignSince[c]).toBe(state.time)
		state.time = start + STATE.deltaYear(1)
		STATE.resolveWar({ state, war: first, transferred: [], receiver: a })
		expect(state.campaignSince[a]).toBe(start)
		expect(state.campaignYears[a]).toBe(0)
		expect(Number.isNaN(state.campaignSince[b])).toBe(true)
		expect(state.campaignYears[b]).toBeCloseTo(1, 9)
		state.time = start + STATE.deltaYear(1.5)
		STATE.resolveWar({ state, war: second, transferred: [], receiver: a })
		expect(Number.isNaN(state.campaignSince[a])).toBe(true)
		expect(state.campaignYears[a]).toBeCloseTo(1.5, 9)
		expect(state.campaignYears[c]).toBeCloseTo(1, 9)
	})

	it("adds up separate spells between settlements", () => {
		const first = declare(b)
		state.time = start + STATE.deltaYear(0.25)
		STATE.resolveWar({ state, war: first, transferred: [], receiver: a })
		state.time = start + STATE.deltaYear(0.5)
		const second = declare(b)
		expect(state.campaignSince[a]).toBe(state.time)
		expect(state.campaignYears[a]).toBeCloseTo(0.25, 9)
		state.time = start + STATE.deltaYear(1)
		STATE.resolveWar({ state, war: second, transferred: [], receiver: a })
		expect(state.campaignYears[a]).toBeCloseTo(0.75, 9)
	})

	it("counts only the war time since the last settlement", () => {
		const war = declare(b)
		state.time = start + STATE.deltaYear(1)
		RECRUITMENT.settle({ state, nation: a })
		expect(state.armySettledAt[a]).toBe(state.time)
		expect(state.campaignYears[a]).toBe(0)
		expect(state.campaignSince[a]).toBe(start)
		state.time = start + STATE.deltaYear(1.5)
		STATE.resolveWar({ state, war, transferred: [], receiver: a })
		expect(state.campaignYears[a]).toBeCloseTo(0.5, 9)
		state.time = start + STATE.deltaYear(2)
		RECRUITMENT.settle({ state, nation: a })
		expect(state.campaignYears[a]).toBe(0)
		expect(Number.isNaN(state.campaignSince[a])).toBe(true)
	})
})

it("changes each side's losses when the battle outcome changes", () => {
	const winning = HISTORY_RUN.createEngine(OPTIONS).engine
	const losing = HISTORY_RUN.createEngine(OPTIONS).engine
	const winningWar = winning.wars.find(
		(candidate) =>
			candidate.endTime === undefined && candidate.goal === "conquest",
	)
	expect(winningWar).toBeDefined()
	if (!winningWar) return
	const losingWar = losing.wars[winningWar.idx]
	const winRng = HISTORY_RNG.createHistoryRng(42)
	winRng.random = () => 1
	winRng.uniform = () => 1
	const lossRng = HISTORY_RNG.createHistoryRng(42)
	lossRng.random = () => 0
	lossRng.uniform = () => 1
	const victory = MILITARY.fight({
		state: winning,
		war: winningWar,
		eventAttacker: winningWar.attacker,
		site: -1,
		attackerMultiplier: 1,
		defenderMultiplier: 1,
		rng: winRng,
	})
	const defeat = MILITARY.fight({
		state: losing,
		war: losingWar,
		eventAttacker: losingWar.attacker,
		site: -1,
		attackerMultiplier: 1,
		defenderMultiplier: 1,
		rng: lossRng,
	})

	expect(victory.attackerWon).toBe(true)
	expect(defeat.attackerWon).toBe(false)
	expect(victory.attackerArmy).toBeCloseTo(defeat.attackerArmy)
	expect(victory.defenderArmy).toBeCloseTo(defeat.defenderArmy)
	expect(victory.attackerLossShare).toBeLessThan(defeat.attackerLossShare)
	expect(victory.defenderLossShare).toBeGreaterThan(defeat.defenderLossShare)
}, 120_000)
