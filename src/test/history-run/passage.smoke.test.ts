import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { BATTLE } from "@/model/history/sim/engine/events/battle"
import { CONQUEST } from "@/model/history/sim/engine/events/battle/conquest"
import { BATTLE_KIND } from "@/model/history/sim/engine/events/battle/kind"
import { PEACE } from "@/model/history/sim/engine/events/peace"
import { HISTORY_RNG } from "@/model/history/sim/engine/history-rng"
import { MILITARY } from "@/model/history/sim/engine/military"
import { NAVY } from "@/model/history/sim/engine/military/navy"
import { PASSAGE } from "@/model/history/sim/engine/military/passage"
import type { NavalBattleResult } from "@/model/history/sim/engine/military/types"
import { STATE } from "@/model/history/sim/engine/state"
import type { HistoryState, War } from "@/model/history/sim/engine/state/types"
import { TECH_EFFECTS } from "@/model/history/sim/engine/tech-effects"
import { TERRAIN } from "@/model/history/sim/engine/terrain"
import { PROVINCE_LINKS } from "@/model/society/province-links"
import { SIEGE_FIXTURE } from "@/test/history-run/fixtures/siege"

const DAY = 86_400_000
const CREW = 10

let state: HistoryState
let war: War

// Capitals 0 and 1 face each other over a strait; province 2 joins them by land.
function strait(): void {
	const neighbors = [
		[1, 2],
		[0, 2],
		[0, 1],
	]
	Object.assign(state, {
		P: 3,
		provinceAdjOffset: new Int32Array([0, 2, 4, 6]),
		provinceAdjList: Int32Array.from(neighbors.flat()),
		provinceLandLink: new Uint8Array([0, 1, 0, 1, 1, 1]),
		provinceWaterBody: new Int32Array([0, 0, -1]),
		sovereignCurrent: new Int32Array([0, 1, 2]),
		stateless: new Uint8Array(3),
		desolate: new Uint8Array(3),
		hierarchyVersion: 0,
	})
	vi.spyOn(STATE, "provinceDistanceKm").mockReturnValue(180)
	vi.spyOn(STATE, "provinceDistanceSq").mockReturnValue(1)
	vi.spyOn(STATE, "occupiedLand").mockReturnValue([])
	vi.spyOn(NAVY, "crew").mockReturnValue(CREW)
	vi.spyOn(NAVY, "strength").mockImplementation(
		({ state: engine, nation }) => CREW * engine.shipsCurrent[nation],
	)
	vi.spyOn(NAVY, "reaches").mockImplementation(
		({ state: engine, nation, waterBody }) =>
			waterBody === 0 && engine.shipsCurrent[nation] > 0,
	)
	vi.mocked(PASSAGE.carried).mockRestore()
}

function route() {
	return PASSAGE.route({ state, war, from: 0, target: 1 })
}

function carried(side: "attacker" | "defender", site: number): number {
	return PASSAGE.carried({ state, war, side, site })
}

beforeEach(() => {
	const fixture = SIEGE_FIXTURE.create()
	state = fixture.state
	war = fixture.war
	SIEGE_FIXTURE.mock({ caps: () => fixture.caps })
	strait()
})
afterEach(() => vi.restoreAllMocks())

describe("province links", () => {
	it("tells shared borders from coasts that face each other over water", () => {
		expect([
			...PROVINCE_LINKS.byLand({
				provinces: {
					adjOffset: new Int32Array([0, 1, 3, 4]),
					adjList: new Int32Array([1, 0, 2, 1]),
					regionProvince: new Int32Array([0, 1, -1, 2]),
				},
				regionAdjOffset: new Int32Array([0, 1, 3, 5, 6]),
				regionAdjList: new Int32Array([1, 0, 2, 1, 3, 2]),
			}),
		]).toEqual([1, 1, 0, 0])
	})
})

describe("routes", () => {
	it("walks through land no realm holds instead of sailing", () => {
		state.stateless[2] = 1
		expect(route()).toMatchObject({ landKm: 360, seaKm: 0, embark: -1 })
	})
	it("sails where a neutral realm holds the land between", () => {
		expect(route()).toMatchObject({
			landKm: 0,
			seaKm: 180,
			crossings: 1,
			embark: 0,
			landing: 1,
			waterBody: 0,
		})
	})
	it("finds no way over an enclosed sea", () => {
		state.provinceWaterBody.fill(-1)
		expect(route()).toBeNull()
		expect(carried("attacker", 1)).toBe(0)
	})
	it("sets out from a capital its side no longer holds", () => {
		state.stateless[2] = 1
		state.sovereignCurrent[0] = 2
		expect(route()).toMatchObject({ landKm: 360, embark: -1 })
	})
	it("follows land that changes hands and back", () => {
		expect(route()).toMatchObject({ landKm: 0 })
		for (const [holder, landKm] of [
			[1, 360],
			[2, 0],
			[0, 360],
			[2, 0],
		]) {
			state.sovereignCurrent[2] = holder
			state.hierarchyVersion++
			expect(route()).toMatchObject({ landKm })
		}
	})
	it("adds loading, sailing and landing to the days on the road", () => {
		const passage = route()
		if (!passage) throw new Error("no route")
		expect(PASSAGE.days({ passage, techLevel: 1 })).toBe(5 + 2 + 5)
	})
})

describe("lift", () => {
	it("lets a side overseas field one soldier per crew member", () => {
		expect(carried("attacker", 1)).toBe(0)
		state.shipsCurrent[0] = 4
		expect(carried("attacker", 1)).toBe(4 * CREW)
		expect(carried("defender", 1)).toBe(Number.POSITIVE_INFINITY)
		expect(
			MILITARY.coalition({
				state,
				war,
				side: "attacker",
				excluded: {},
				site: 1,
			}).members.reduce((sum, member) => sum + member.soldiers, 0),
		).toBeCloseTo(4 * CREW)
	})
	it("bounds what a realm can bring against another", () => {
		expect(PASSAGE.reach({ state, nation: 0, other: 1 })).toBe(0)
		state.shipsCurrent[0] = 4
		expect(PASSAGE.reach({ state, nation: 0, other: 1 })).toBe(4 * CREW)
		state.stateless[2] = 1
		state.hierarchyVersion++
		expect(PASSAGE.reach({ state, nation: 0, other: 1 })).toBe(
			Number.POSITIVE_INFINITY,
		)
	})
})

describe("crossing under fire", () => {
	const NAVAL: NavalBattleResult = {
		attackerWon: true,
		outcome: "normal",
		initialOutcome: "normal",
		powerShare: 0.5,
		preBattleWinProbability: 0.5,
		waterBody: 0,
		attackerShips: 4,
		defenderShips: 4,
		attackerShipsLost: 1,
		defenderShipsLost: 2,
		attackerCrew: 40,
		defenderCrew: 40,
		attackerLossShare: 0.25,
		defenderLossShare: 0.5,
		crewDeaths: 12,
		deployedNations: [],
		deployedShips: [],
		deployedRelations: [],
		deployedRoles: [],
	}

	beforeEach(() => {
		state.shipsCurrent.set([4, 4])
		vi.spyOn(STATE, "getProvinceNeighbors").mockImplementation(({ p }) => [
			1 - p,
		])
		vi.spyOn(TERRAIN, "battlefield").mockReturnValue({
			topography: "flatlands",
			vegetation: "grassland",
			water: false,
			defense: 0,
		} as unknown as ReturnType<typeof TERRAIN.battlefield>)
		vi.spyOn(BATTLE_KIND, "choose").mockReturnValue({
			kind: "open",
			ambusher: "none",
		})
		state.time = 100 * DAY
	})

	function battle(roll: number): void {
		const rng = HISTORY_RNG.createHistoryRng(1)
		rng.random = () => roll
		BATTLE.runBattle({ state, warIdx: 0, eventAttacker: 0, rng })
	}
	const last = () => state.events.at(-1)?.data

	it("ends the war when neither side has a ship to cross on", () => {
		state.shipsCurrent.fill(0)
		const conclude = vi.spyOn(PEACE, "conclude").mockReturnValue(undefined)
		battle(0.9)
		expect(conclude).toHaveBeenCalledWith(
			expect.objectContaining({ reason: "no target" }),
		)
	})

	it("lands no more men than the fleet carries when nothing stops it", () => {
		const fight = vi.spyOn(MILITARY, "fight")
		battle(0.9)
		expect(fight.mock.results[0].value.attackerDeployed).toBeCloseTo(4 * CREW)
		expect(state.navalTotals).toMatchObject({ crossings: 1, intercepted: 0 })
	})

	it("turns a beaten convoy back to the port it left", () => {
		vi.spyOn(MILITARY, "fightNaval").mockReturnValue({
			...NAVAL,
			attackerWon: false,
		})
		battle(0.1)
		expect(war.camps.attacker).toBe(0)
		expect(war.landing).toBeNull()
		expect(state.navalTotals).toMatchObject({ intercepted: 1, turnedBack: 1 })
		expect(state.armyCurrent[0]).toBeCloseTo(200 - 40 * 0.25 * 0.4)
		const { record, occupies, attackerWon } = vi.mocked(CONQUEST.apply).mock
			.calls[0][0]
		expect({ occupies, attackerWon }).toEqual({
			occupies: false,
			attackerWon: false,
		})
		record(0)
		expect(last()).toMatchObject({
			kind: "naval",
			embark: 0,
			landing: 1,
			aboard: 40,
			drowned: 4,
			through: false,
		})
	})

	it("lands a convoy that got through without a second interception", () => {
		vi.spyOn(MILITARY, "fightNaval").mockReturnValue(NAVAL)
		const queue = vi.spyOn(STATE, "queueBattleEvent").mockReturnValue(undefined)
		battle(0.1)
		expect(last()).toMatchObject({ kind: "naval", through: true })
		expect(war.landing).toEqual({ attacker: 0, province: 1 })
		expect(queue).toHaveBeenCalledWith({
			state,
			warIdx: 0,
			attacker: 0,
			time: state.time + TECH_EFFECTS.landingDays * DAY,
		})
		state.time += TECH_EFFECTS.landingDays * DAY
		const fight = vi.spyOn(MILITARY, "fight")
		battle(0.1)
		expect(fight).toHaveBeenCalledOnce()
		expect(state.navalTotals.crossings).toBe(1)
		expect(war.landing).toBeNull()
	})

	it("sends a landing beaten on the beach back to its port", () => {
		vi.spyOn(MILITARY, "fight").mockReturnValue({
			attackerWon: false,
			outcome: "normal",
			attackerLossShare: 0.2,
			defenderLossShare: 0.1,
			defenderArmy: 200,
		} as unknown as ReturnType<typeof MILITARY.fight>)
		battle(0.9)
		expect(war.camps).toEqual({ attacker: 0, defender: 1 })
	})
})
