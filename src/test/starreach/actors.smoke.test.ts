import { beforeAll, describe, expect, it } from "vitest"
import { ACTOR_HOSTILITY } from "@/model/starreach/actors/hostility"
import { BYPASSES } from "@/model/starreach/actors/bypasses"
import { CRISIS } from "@/model/starreach/actors/crisis"
import { FALLEN } from "@/model/starreach/actors/fallen"
import { ACTOR_FLEETS } from "@/model/starreach/actors/fleet"
import { ACTOR_SCHEDULE } from "@/model/starreach/actors/schedule"
import { GALACTIC_FLAGS } from "@/model/starreach/diplomacy/community/flags"
import { ACTOR_ROSTER } from "@/model/starreach/actors/roster"
import { AI_CRISIS } from "@/model/starreach/ai/crisis"
import { AI_WAR_TARGETS } from "@/model/starreach/ai/war/targets"
import { COMBAT } from "@/model/starreach/combat"
import { PERSONALITY } from "@/model/starreach/diplomacy/relations/personality"
import { FLEETS } from "@/model/starreach/fleets"
import { TRAVEL } from "@/model/starreach/fleets/travel"
import { FLEET_POWER } from "@/model/starreach/fleets/power"
import { STARREACH_GENERATION } from "@/model/starreach/generation"
import { RELATIONS } from "@/model/starreach/diplomacy/relations"
import type { GameState } from "@/model/starreach/state/types"
import { TICK } from "@/model/starreach/tick"
import { REGISTRY } from "@/model/starreach/tick/registry"
import { OUTPOSTS } from "@/model/starreach/territory/outposts"
import { CASUS_BELLI } from "@/model/starreach/war/casus-belli"
import { WAR_RECORDS } from "@/model/starreach/war/records"

const REGULAR = 15
const DAYS_PER_YEAR = 360
let base: GameState

function fresh(): GameState {
	return structuredClone(base)
}

function days(state: GameState, count: number): void {
	TICK.advance({ state, days: count })
}

function ofKind(state: GameState, kind: string): number[] {
	return state.actors.records.filter((record) => record.kind === kind).map((record) => record.empire)
}

function warBetween(state: GameState, a: number, b: number) {
	return WAR_RECORDS.between({ state, a, b })[0]
}

beforeAll(() => {
	REGISTRY.installAll()
	base = STARREACH_GENERATION.create({ seed: "actors-c", shape: "spiral_2", eras: { midGameStart: 3, endGameStart: 6 } })
}, 120_000)

describe("actor placement", () => {
	it("places the file-default counts after the regular empires", () => {
		const state = fresh()
		expect(state.species.length).toBeGreaterThanOrEqual(state.galaxy.homes.length)
		expect(ofKind(state, "fallen").length).toBe(4)
		expect(ofKind(state, "marauder").length).toBe(3)
		expect(ofKind(state, "guardian").length).toBeGreaterThanOrEqual(8) // M24: one per guardian or monster special system the generation rolled, see special-systems.smoke.test.ts
		expect(state.actors.primitives.length).toBeGreaterThan(0) // M23: natives follow the pre_ftl_initializers odds, see natives.smoke.test.ts
		expect(state.actors.bypasses.filter((entry) => entry.kind === "wormhole")).toHaveLength(1)
		expect(state.actors.bypasses.filter((entry) => entry.kind === "gateway" && !entry.active)).toHaveLength(1)
		for (const record of state.actors.records) expect(record.empire).toBeGreaterThanOrEqual(REGULAR)
	})

	it("keeps actors far from regular homes and counts their systems as owned", () => {
		const state = fresh()
		const unowned = state.galaxy.systemOwner.filter((owner) => owner === -1).length
		const actorSystems = state.actors.records.filter((record) => record.kind !== "fauna" && record.kind !== "nomad" && record.kind !== "guardian").map((record) => state.galaxy.homes[record.empire]!) // M37 nomads hold no systems
		expect(new Set(actorSystems).size).toBe(actorSystems.length)
		for (const system of actorSystems) expect(state.galaxy.systemOwner[system]).toBeGreaterThanOrEqual(REGULAR)
		const guardianHomes = ofKind(state, "guardian").map((empire) => state.galaxy.homes[empire]!)
		expect(new Set(guardianHomes).size).toBe(guardianHomes.length)
		for (const system of guardianHomes) expect(state.galaxy.systemOwner[system]).toBe(-1) // leviathans_system_initializers.txt: guardians get a fleet, never a starbase
		expect(unowned + state.galaxy.systemOwner.filter((owner) => owner >= 0).length).toBe(state.galaxy.systemCount)
		const regularHomes = state.galaxy.homes.slice(0, REGULAR)
		for (const empire of ofKind(state, "fallen")) {
			const home = state.galaxy.homes[empire]!
			expect(regularHomes.includes(home)).toBe(false)
			expect(FALLEN.restricted({ state, system: home })).toBe(true)
		}
	})

	it("keeps every stored species id inside the species list", () => {
		const state = fresh()
		for (const colony of state.colonies) for (const group of colony.groups) expect(group.speciesId).toBeLessThan(state.species.length)
		for (const empire of ofKind(state, "fallen")) expect(state.species[empire]).toBeDefined()
	})
})

describe("actor monthly behaviour", () => {
	it("keeps dormant fallen empires from expanding and tops their stockpile up", () => {
		const state = fresh()
		const [fallen] = ofKind(state, "fallen")
		const owned = state.galaxy.systemOwner.filter((owner) => owner === fallen).length
		state.stockpiles[fallen!]!.resources.energy = 0
		days(state, 2 * DAYS_PER_YEAR)
		expect(state.galaxy.systemOwner.filter((owner) => owner === fallen).length).toBe(owned)
		expect(state.stockpiles[fallen!]!.resources.energy).toBeGreaterThan(0)
		expect(ACTOR_ROSTER.runsAi({ state, empire: fallen! })).toBe(false)
	})

	it("awakens a fallen empire with the awakened personality and a fleet scaled to the strongest empire", () => {
		const state = fresh()
		const [fallen] = ofKind(state, "fallen")
		const before = FLEET_POWER.ofEmpire({ state, empire: fallen! })
		FALLEN.awaken({ state, empire: fallen! })
		expect(ACTOR_ROSTER.kindOf({ state, empire: fallen! })).toBe("awakened")
		expect(PERSONALITY.of({ state, empire: fallen! }).id.startsWith("awakened-")).toBe(true)
		expect(ACTOR_ROSTER.runsAi({ state, empire: fallen! })).toBe(true)
		expect(FLEET_POWER.ofEmpire({ state, empire: fallen! })).toBeGreaterThanOrEqual(before)
	})

	it("gates awakening on the end-game start and a threat; a crisis alone opens only the guardians path", () => {
		const state = fresh()
		const [fallen] = ofKind(state, "fallen")
		expect(FALLEN.awakeningChance({ state, empire: fallen! })).toBe(0)
		state.actors.endGameStart = 0
		expect(FALLEN.awakeningChance({ state, empire: fallen! })).toBe(0)
		state.actors.crisis.spawnDay = 0
		expect(FALLEN.awakeningChance({ state, empire: fallen! })).toBe(0)
	})

	it("grows decadence only after twenty years awake", () => {
		const state = fresh()
		const [fallen] = ofKind(state, "fallen")
		FALLEN.awaken({ state, empire: fallen! })
		const record = ACTOR_ROSTER.recordOf({ state, empire: fallen! })!
		days(state, DAYS_PER_YEAR)
		expect(record.decadence).toBe(0)
		record.awakenedDay = state.day - 25 * DAYS_PER_YEAR
		days(state, 2 * DAYS_PER_YEAR)
		expect(record.decadence).toBeGreaterThan(0)
		expect(record.decadence).toBeLessThanOrEqual(100)
	})

	it("wakes a fallen empire only above 60000 of its own power and once a playable empire passes 70000, at 50 years times 2.5 for four fallen empires", () => {
		const state = fresh()
		state.actors.endGameStart = 0
		const sleepers = ofKind(state, "fallen")
		const talker = sleepers.find((empire) => state.species[empire]!.archetype !== "machine")!
		expect(FLEET_POWER.ofEmpire({ state, empire: talker })).toBeGreaterThan(60000)
		expect(FALLEN.awakeningChance({ state, empire: talker })).toBe(0)
		const system = state.galaxy.homes[0]!
		let count = 0
		while (FLEET_POWER.ofEmpire({ state, empire: 0 }) <= 70000) {
			ACTOR_FLEETS.spawnCounts({ state, empire: 0, system, counts: [{ ship: "fallen-machine-gamma", count: 4 }] })
			count += 4
			expect(count).toBeLessThan(400)
		}
		expect(FLEET_POWER.ofEmpire({ state, empire: 0 })).toBeLessThanOrEqual(120000)
		expect(sleepers.length).toBe(4)
		expect(FALLEN.awakeningChance({ state, empire: talker })).toBeCloseTo(ACTOR_SCHEDULE.monthlyChance({ meanMonths: 50 * 2.5 * ACTOR_SCHEDULE.MONTHS_PER_YEAR }), 12)
		for (const empire of sleepers.filter((entry) => state.species[entry]!.archetype === "machine")) expect(FALLEN.awakeningChance({ state, empire })).toBe(0)
		GALACTIC_FLAGS.set({ state, flag: "sleepers_awake_happened", days: 0 })
		expect(FALLEN.awakeningChance({ state, empire: talker })).toBe(0)
	}, 300_000)
})

describe("guardians", () => {
	it("stay in their systems, hostile to everyone, until their fleet dies", () => {
		const state = fresh()
		const [guardian] = ofKind(state, "guardian")
		const home = state.galaxy.homes[guardian!]!
		ACTOR_HOSTILITY.sync({ state })
		expect(COMBAT.hostile({ state, a: guardian!, b: 0 })).toBe(true)
		days(state, DAYS_PER_YEAR)
		expect(state.wars.eliminated.includes(guardian!)).toBe(false)
		expect(state.fleets.fleets.some((entry) => entry.empire === guardian)).toBe(true)
		for (const fleet of state.fleets.fleets.filter((entry) => entry.empire === guardian)) expect(fleet.system).toBe(home)
		for (const fleet of state.fleets.fleets.filter((entry) => entry.empire === guardian)) FLEETS.remove({ state, fleet })
		days(state, 60)
		expect(state.galaxy.systemOwner[home]).toBe(-1)
		expect(state.wars.eliminated.includes(guardian!)).toBe(true)
	})
})

describe("crisis", () => {
	function spawned(): GameState {
		const state = fresh()
		state.actors.endGameStart = -60
		days(state, 30)
		return state
	}

	it("spawns once the delay after the end-game start has passed, with the scaled fleet count", () => {
		const fresher = fresh()
		days(fresher, 30)
		expect(fresher.actors.crisis.empire).toBe(-1)
		const state = spawned()
		const { crisis } = state.actors
		expect(crisis.empire).toBeGreaterThanOrEqual(REGULAR)
		expect(ACTOR_ROSTER.kindOf({ state, empire: crisis.empire })).toBe("crisis")
		expect(state.fleets.fleets.filter((fleet) => fleet.empire === crisis.empire).length).toBe(15)
		expect(COMBAT.hostile({ state, a: crisis.empire, b: 0 })).toBe(true)
		expect(CRISIS.active({ state })).toBe(true)
	}, 120_000)

	it("is fought by every regular empire through the AI response", () => {
		const state = spawned()
		AI_CRISIS.step({ state })
		const { empire } = state.actors.crisis
		const fighting = [...Array(REGULAR).keys()].filter((other) => warBetween(state, other, empire) !== undefined)
		expect(fighting.length).toBeGreaterThan(0)
		for (const other of fighting) expect(RELATIONS.hasContact({ state, a: other, b: empire })).toBe(true)
	}, 120_000)

	it("conquers an undefended system, then gives the systems back when defeated", () => {
		const state = spawned()
		const { crisis } = state.actors
		const target = 0
		const system = state.galaxy.homes[target]!
		for (const fleet of state.fleets.fleets.filter((entry) => entry.empire === target && entry.system === system)) FLEETS.remove({ state, fleet })
		const raider = state.fleets.fleets.find((fleet) => fleet.empire === crisis.empire)!
		raider.system = system
		CRISIS.month({ state })
		expect(state.galaxy.systemOwner[system]).toBe(crisis.empire)
		expect(crisis.taken.some((entry) => entry.system === system && entry.from === target)).toBe(true)
		for (const fleet of state.fleets.fleets.filter((entry) => entry.empire === crisis.empire)) FLEETS.remove({ state, fleet })
		CRISIS.month({ state })
		expect(crisis.defeated).toBe(true)
		expect(state.galaxy.systemOwner[system]).toBe(target)
		days(state, 30)
		expect(state.wars.eliminated.includes(crisis.empire)).toBe(true)
	}, 120_000)

	it("never settles by exhaustion or accepts a peace offer", () => {
		const state = spawned()
		AI_CRISIS.step({ state })
		const war = state.wars.active.find((entry) => entry.attacker === state.actors.crisis.empire || entry.defender === state.actors.crisis.empire)!
		expect(war).toBeDefined()
		days(state, 2 * DAYS_PER_YEAR)
		const foe = war.attacker === state.actors.crisis.empire ? war.defender : war.attacker
		expect(state.wars.active.some((entry) => entry.id === war.id) || state.wars.eliminated.includes(foe)).toBe(true)
	}, 300_000)
})

describe("AI avoidance and war goals", () => {
	it("never picks an actor as its war target", () => {
		const state = fresh()
		for (let empire = 0; empire < REGULAR; empire++) {
			const target = AI_WAR_TARGETS.weakest({ state, empire })
			if (target !== undefined) expect(ACTOR_ROSTER.isActor({ state, empire: target })).toBe(false)
		}
	})

	it("punishes a regular empire that claims land near a dormant fallen empire", () => {
		const state = fresh()
		const [fallen] = ofKind(state, "fallen")
		const near = state.galaxy.laneAdjList[state.galaxy.laneAdjOffset[state.galaxy.homes[fallen!]!]!]!
		if (state.galaxy.systemOwner[near] === -1) OUTPOSTS.claim({ state, empire: 0, system: near })
		FALLEN.month({ state })
		const offender = state.galaxy.systemOwner[near]!
		const war = warBetween(state, fallen!, offender)
		expect(war?.attackerGoal).toBe("fe-humiliation")
	})

	it("accepts each actor war goal only from the right side", () => {
		const state = fresh()
		const [fallen] = ofKind(state, "fallen")
		const [marauder] = ofKind(state, "marauder")
		RELATIONS.meet({ state, a: fallen!, b: 0 })
		RELATIONS.meet({ state, a: marauder!, b: 0 })
		expect(CASUS_BELLI.validate({ state, attacker: fallen!, defender: 0, goal: "fe-humiliation" })).toBeNull()
		expect(CASUS_BELLI.validate({ state, attacker: 0, defender: fallen!, goal: "fe-humiliation" })).toBe("no-casus-belli")
		expect(CASUS_BELLI.validate({ state, attacker: marauder!, defender: 0, goal: "plunder-raid" })).toBeNull()
		expect(CASUS_BELLI.validate({ state, attacker: 0, defender: marauder!, goal: "plunder-raid" })).toBe("no-casus-belli")
		expect(CASUS_BELLI.validate({ state, attacker: fallen!, defender: 0, goal: "ae-domination" })).toBe("no-casus-belli")
		FALLEN.awaken({ state, empire: fallen! })
		expect(CASUS_BELLI.validate({ state, attacker: fallen!, defender: 0, goal: "ae-domination" })).toBeNull()
		expect(CASUS_BELLI.validate({ state, attacker: 0, defender: fallen!, goal: "end-threat-ae" })).toBeNull()
	})
})

function crossingOnly({ state, from, to, speed }: { state: GameState; from: number; to: number; speed: number }): number {
	const mover = { speed, windup: 15, interstellar: 1, start: TRAVEL.STAR }
	return Math.ceil(TRAVEL.crossingDays({ state, system: from, mover, from: TRAVEL.STAR, to: TRAVEL.edge({ state, system: from, toward: to }) }))
}

describe("wormholes and gateways", () => {
	it("route fleets over the wormhole lane in one day", () => {
		const state = fresh()
		const wormhole = state.actors.bypasses.find((entry) => entry.kind === "wormhole")!
		const speed = 100
		expect(FLEETS.travelDays({ state, from: wormhole.a, to: wormhole.b, speed })).toBe(crossingOnly({ state, from: wormhole.a, to: wormhole.b, speed }))
		const { galaxy } = state
		const adjacent = Array.from(galaxy.laneAdjList.subarray(galaxy.laneAdjOffset[wormhole.a]!, galaxy.laneAdjOffset[wormhole.a! + 1]!))
		expect(adjacent.includes(wormhole.b)).toBe(true)
	})

	it("links every active gateway to the first one and leaves the dormant gateway alone", () => {
		const state = fresh()
		const dormant = state.actors.bypasses.find((entry) => entry.kind === "gateway")!
		expect(dormant.active).toBe(false)
		const [a, b] = [state.galaxy.homes[0]!, state.galaxy.homes[1]!]
		for (const [index, system] of [a, b].entries()) {
			state.megastructures.sites.push({ id: index, empire: index, family: "gate", stage: "gate-final", target: "", system, body: -1, ship: -1, remaining: 0 })
		}
		expect(BYPASSES.gatewaySystems({ state })).toEqual([a, b].sort((x, y) => x - y))
		BYPASSES.month({ state })
		BYPASSES.month({ state })
		expect(state.actors.bypasses.filter((entry) => entry.kind === "gateway" && entry.active)).toHaveLength(1)
		expect(FLEETS.travelDays({ state, from: a, to: b, speed: 100 })).toBe(crossingOnly({ state, from: a, to: b, speed: 100 }))
	})
})
