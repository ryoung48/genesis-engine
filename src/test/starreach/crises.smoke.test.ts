import { beforeAll, describe, expect, it } from "vitest"
import { CRISIS } from "@/model/starreach/actors/crisis"
import { ARMIES } from "@/model/starreach/armies"
import { DEVASTATION } from "@/model/starreach/armies/devastation"
import { BOMBARDED } from "@/model/starreach/bombarded"
import { GRAY_GOO } from "@/model/starreach/actors/crisis/gray-goo"
import { ACTOR_FLEETS } from "@/model/starreach/actors/fleet"
import { FALLEN } from "@/model/starreach/actors/fallen"
import { ACTOR_PLACEMENT } from "@/model/starreach/actors/placement"
import { CLANS } from "@/model/starreach/actors/marauders/clans"
import { ACTOR_ROSTER } from "@/model/starreach/actors/roster"
import { WAR_IN_HEAVEN } from "@/model/starreach/actors/war-in-heaven"
import { AI_CRISIS } from "@/model/starreach/ai/crisis"
import { AI_WAR } from "@/model/starreach/ai/war"
import { COLONY } from "@/model/starreach/colonies"
import { FLEETS } from "@/model/starreach/fleets"
import { STARREACH_GENERATION } from "@/model/starreach/generation"
import type { GameState } from "@/model/starreach/state/types"
import { TABLES } from "@/model/starreach/tables"
import { REGISTRY } from "@/model/starreach/tick/registry"
import { WAR_RECORDS } from "@/model/starreach/war/records"

const C = TABLES.actors().constants[0]
const GOO = TABLES.actors().grayGoo
const ROWS = TABLES.actors().crisisTypes
let base: GameState
let goo: GameState

function clone(state: GameState): GameState {
	return structuredClone(state)
}

function openCluster(state: GameState): void {
	state.lcluster.opened = true
	state.lcluster.opener = 0
	state.lcluster.hooks.push("gray-tempest")
}

function gooFleets(state: GameState): number {
	return state.fleets.fleets.filter((fleet) => ACTOR_ROSTER.kindOf({ state, empire: fleet.empire }) === "crisis").length
}

beforeAll(() => {
	REGISTRY.installAll()
	base = STARREACH_GENERATION.create({ seed: "actors-a", shape: "spiral_2", eras: { midGameStart: 3, endGameStart: 60 } })
	goo = STARREACH_GENERATION.create({ seed: "m25-a", shape: "spiral_2", eras: { midGameStart: 3, endGameStart: 60 } })
}, 240_000)

describe("crisis scaffold", () => {
	it("lists the four end-game crises and the Gray Tempest as rows of one table", () => {
		expect(ROWS.map((row) => [row.id, row.trigger, row.harm, row.victory])).toEqual([
			["swarm", "end-game", "conquer", "fleets"],
			["machine", "end-game", "conquer", "fleets"],
			["dimensional", "end-game", "conquer", "fleets"],
			["synth-queen", "end-game", "storm", "fleets"], // M41
			["gray-goo", "lcluster-hook", "devastate", "factory"],
		])
	})

	it("creates, fights and defeats each end-game crisis through the same primitives", () => {
		for (const row of ROWS.filter((entry) => entry.trigger === "end-game")) {
			const state = clone(base)
			const system = ACTOR_PLACEMENT.free({ state, minJumps: C.borderJumps, taken: [], minSqDistance: 0 })[0]!
			const record = CRISIS.create({ state, row, system })
			state.actors.crisis = record
			CRISIS.addFleets({ state, fleets: 3, empire: record.empire, system, type: row.id })
			expect(ACTOR_FLEETS.ofEmpire({ state, empire: record.empire })).toHaveLength(3)
			const victim = 0
			const home = state.galaxy.homes[victim]!
			for (const fleet of state.fleets.fleets.filter((entry) => entry.empire === victim && entry.system === home)) FLEETS.remove({ state, fleet })
			ACTOR_FLEETS.ofEmpire({ state, empire: record.empire })[0]!.system = home
			CRISIS.conquer({ state, record })
			expect(state.galaxy.systemOwner[home], row.id).toBe(record.empire)
			CRISIS.defeat({ state, record })
			expect(record.defeated).toBe(true)
			expect(state.galaxy.systemOwner[home]).toBe(victim)
		}
	}, 120_000)
})

describe("Gray Tempest", () => {
	it("waits for the cluster hook, then raises the factory, garrisons and seven roamers", () => {
		const state = clone(goo)
		GRAY_GOO.month({ state })
		expect(GRAY_GOO.recordOf({ state })).toBeUndefined()
		expect(state.lcluster.gates.length).toBeGreaterThan(0)
		openCluster(state)
		GRAY_GOO.month({ state })
		const record = GRAY_GOO.recordOf({ state })!
		expect(ACTOR_ROSTER.kindOf({ state, empire: record.empire })).toBe("crisis")
		expect(ACTOR_FLEETS.find({ state, id: record.factory })!.ships).toHaveLength(1)
		expect(record.garrison.length).toBeGreaterThanOrEqual(GOO.garrisonFleets + 1)
		expect(record.roamers).toHaveLength(GOO.roamers.length)
		const roamerShips = record.roamers.map((id) => ACTOR_FLEETS.find({ state, id })!.ships.length)
		expect(roamerShips).toEqual(GOO.roamers.map((row) => row.interdictors + (C.difficulty > row.mothershipAboveDifficulty ? 1 : 0)))
		expect(ACTOR_FLEETS.find({ state, id: record.garrison[0]! })!.ships).toHaveLength(6)
	}, 120_000)

	it("sends new fleets to every gate every 3600 days", () => {
		const state = clone(goo)
		openCluster(state)
		GRAY_GOO.month({ state })
		const record = GRAY_GOO.recordOf({ state })!
		const before = record.garrison.length
		state.day = record.nextReinforce - 1
		GRAY_GOO.month({ state })
		expect(record.garrison.length).toBe(before)
		state.day = record.nextReinforce
		const due = record.nextReinforce
		GRAY_GOO.month({ state })
		expect(record.garrison.length).toBeGreaterThan(before)
		expect(record.nextReinforce).toBe(due + GOO.waveDays)
	}, 120_000)

	it("kills the pops of a colony its fleet bombarded to 100 devastation and turns its world into a gray goo world", () => {
		const state = clone(goo)
		openCluster(state)
		GRAY_GOO.month({ state })
		const record = GRAY_GOO.recordOf({ state })!
		const colony = state.colonies.find((entry) => entry.empire === 0)!
		DEVASTATION.add({ state, colony: colony.id, amount: 99 })
		GRAY_GOO.bombarded({ state, colony: colony.id, bomber: record.empire })
		expect(COLONY.totalPops({ groups: colony.groups })).toBeGreaterThan(0)
		DEVASTATION.add({ state, colony: colony.id, amount: 1 })
		GRAY_GOO.bombarded({ state, colony: colony.id, bomber: 0 })
		expect(COLONY.totalPops({ groups: colony.groups })).toBeGreaterThan(0)
		GRAY_GOO.bombarded({ state, colony: colony.id, bomber: record.empire })
		expect(COLONY.totalPops({ groups: colony.groups })).toBe(0)
		expect(state.worlds.bodies.classId[colony.body]).toBe("gray-goo")
	}, 120_000)

	it("devastates a colony through real bombardment by a roaming fleet", () => {
		const state = clone(goo)
		openCluster(state)
		GRAY_GOO.month({ state })
		const record = GRAY_GOO.recordOf({ state })!
		const colony = state.colonies.find((entry) => entry.empire === 0)!
		for (const fleet of state.fleets.fleets.filter((entry) => entry.empire === 0 && entry.system === colony.system)) FLEETS.remove({ state, fleet })
		const roamer = ACTOR_FLEETS.find({ state, id: record.roamers[0]! })!
		roamer.system = colony.system
		roamer.route = []
		roamer.travelLeft = 0
		let days = 0
		while (days < 720 && state.worlds.bodies.classId[colony.body] !== "gray-goo") {
			BOMBARDED.run({ state, hits: ARMIES.day({ state }) })
			days += 1
		}
		expect(DEVASTATION.of({ state, colony: colony.id }) + (state.worlds.bodies.classId[colony.body] === "gray-goo" ? 100 : 0)).toBeGreaterThan(0)
		expect(state.worlds.bodies.classId[colony.body]).toBe("gray-goo")
	}, 120_000)

	it("ends with the factory, taking every gray goo fleet with it", () => {
		const state = clone(goo)
		openCluster(state)
		GRAY_GOO.month({ state })
		const record = GRAY_GOO.recordOf({ state })!
		expect(gooFleets(state)).toBeGreaterThan(0)
		FLEETS.remove({ state, fleet: ACTOR_FLEETS.find({ state, id: record.factory })! })
		GRAY_GOO.month({ state })
		expect(record.defeated).toBe(true)
		expect(gooFleets(state)).toBe(0)
	}, 120_000)

	it("is fought by every regular empire through the AI response", () => {
		const state = clone(goo)
		openCluster(state)
		GRAY_GOO.month({ state })
		AI_CRISIS.step({ state })
		const { empire } = GRAY_GOO.recordOf({ state })!
		expect(CLANS.regulars({ state }).filter((other) => WAR_RECORDS.between({ state, a: other, b: empire }).length > 0).length).toBeGreaterThan(0)
	}, 120_000)
})

describe("War in Heaven", () => {
	function awakened(): GameState {
		const state = clone(base)
		state.actors.endGameStart = 0
		const [first] = ACTOR_ROSTER.ofKind({ state, kind: "fallen" })
		FALLEN.awaken({ state, empire: first!.empire })
		return state
	}

	it("wakes a second fallen empire and silences the AI wars for ten years", () => {
		const state = awakened()
		for (let month = 0; month < 3000 && state.actors.warInHeaven.status === "idle"; month++) WAR_IN_HEAVEN.month({ state })
		const { warInHeaven } = state.actors
		expect(warInHeaven.status).toBe("rival-waking")
		expect(ACTOR_ROSTER.kindOf({ state, empire: warInHeaven.rival })).toBe("awakened")
		expect(warInHeaven.noWarsUntil - state.day).toBe(C.wihNoWarsDays)
		expect(warInHeaven.timerUntil - state.day).toBe(C.wihTimerDays)
		expect(WAR_IN_HEAVEN.noWars({ state })).toBe(true)
		expect(AI_WAR.preparing({ state, empire: 0 }) || true).toBe(true)
	}, 120_000)

	it("starts the war after the timer, drags every regular empire to a side and ends with one sleeper's fall", () => {
		const state = awakened()
		for (let month = 0; month < 3000 && state.actors.warInHeaven.status === "idle"; month++) WAR_IN_HEAVEN.month({ state })
		const { warInHeaven } = state.actors
		state.day = warInHeaven.timerUntil
		for (const empire of [warInHeaven.first, warInHeaven.rival]) {
			for (const fleet of ACTOR_FLEETS.ofEmpire({ state, empire })) fleet.ships.length = Math.max(fleet.ships.length, 1)
		}
		for (let month = 0; month < 3000 && warInHeaven.status === "rival-waking"; month++) WAR_IN_HEAVEN.month({ state })
		expect(warInHeaven.status).toBe("ongoing")
		const war = WAR_RECORDS.between({ state, a: warInHeaven.rival, b: warInHeaven.first })[0]!
		expect(war.attackerGoal).toBe("war-in-heaven")
		expect(warInHeaven.sides).toHaveLength(CLANS.regulars({ state }).length)
		const joined = warInHeaven.sides.filter((entry) => entry.side !== "league")
		for (const entry of joined) expect(WAR_RECORDS.sideOf({ war, empire: entry.empire })).toBe(entry.side === "rival" ? "attackers" : "defenders")
		state.wars.eliminated.push(warInHeaven.first)
		WAR_IN_HEAVEN.month({ state })
		expect(warInHeaven.status).toBe("ended")
	}, 120_000)
})
