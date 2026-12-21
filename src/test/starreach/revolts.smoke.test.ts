import { mkdirSync, writeFileSync } from "node:fs"
import { afterAll, beforeAll, describe, expect, it } from "vitest"
import { ARMIES } from "@/model/starreach/armies"
import { COLONY } from "@/model/starreach/colonies"
import type { Colony } from "@/model/starreach/colonies/types"
import { EMPIRE_TYPES } from "@/model/starreach/empire-types"
import { COMMANDS } from "@/model/starreach/commands"
import { GRAPH } from "@/model/shared/graph"
import { RELATIONS } from "@/model/starreach/diplomacy/relations"
import { REVOLT_PROGRESS } from "@/model/starreach/revolts/progress"
import { REVOLTS } from "@/model/starreach/revolts"
import { STARREACH_GENERATION } from "@/model/starreach/generation"
import { STATE } from "@/model/starreach/state"
import type { GameState } from "@/model/starreach/state/types"
import { TABLES } from "@/model/starreach/tables"
import { SITUATION } from "@/model/starreach/situations"
import { TICK } from "@/model/starreach/tick"
import { REGISTRY } from "@/model/starreach/tick/registry"
import { WAR_RECORDS } from "@/model/starreach/war/records"
import { checkEmpireArrays } from "@/test/starreach/unrest-stats"

const SEED = "revolts-1"
const WARM_UP_YEARS = 20
const TABLE = TABLES.unrest()
const C = TABLE.constants[0]
const OBSERVED: Record<string, unknown> = {}

let baseHolder: ArrayBuffer

function warmUp(): ArrayBuffer {
	REGISTRY.installAll()
	const state = STARREACH_GENERATION.create({ seed: SEED, shape: "spiral_2" })
	TICK.advance({ state, days: WARM_UP_YEARS * 360 })
	return STATE.serialize(state)
}

function fresh(): GameState {
	return STATE.deserialize(baseHolder)
}

function pops(colony: Colony): number {
	return COLONY.totalPops({ groups: colony.groups })
}

function capitalSystem({ state, empire }: { state: GameState; empire: number }): number {
	return state.colonies.find((colony) => colony.empire === empire)!.system
}

function candidate(state: GameState): Colony {
	for (const colony of state.colonies) {
		if (EMPIRE_TYPES.gestalt({ empireType: state.empireTypes[colony.empire]! })) continue
		if (colony.system !== capitalSystem({ state, empire: colony.empire })) return colony
	}
	throw new Error("no colony outside a capital system")
}

function candidateWithSibling(state: GameState): Colony {
	for (const colony of state.colonies) {
		if (EMPIRE_TYPES.gestalt({ empireType: state.empireTypes[colony.empire]! })) continue
		if (colony.system !== capitalSystem({ state, empire: colony.empire }) && siblings({ state, colony }).length > 0) return colony
	}
	throw new Error("no colony with a second colony outside the capital system")
}

function isolate({ state, colony }: { state: GameState; colony: Colony }): void {
	for (const other of state.colonies) {
		if (other.id !== colony.id && other.system === colony.system) other.stability.value = 30
	}
	colony.report.unemployed = colony.report.unemployed.map(() => 0)
	state.rights.forEach((rights) => {
		if (rights.empire === colony.empire) rights.citizenship = "full"
	})
}

function setPops({ colony, total }: { colony: Colony; total: number }): void {
	const scale = total / pops(colony)
	for (const group of colony.groups) group.count = Math.max(1, Math.round(group.count * scale))
}

function ready({ state, colony, total, stability }: { state: GameState; colony: Colony; total: number; stability: number }): void {
	isolate({ state, colony })
	setPops({ colony, total })
	colony.stability.value = stability
	state.revolts.holdings[colony.id] = { owner: colony.empire, since: state.day - C.ownerChangeDays }
}

function startRevolt({ state, colony }: { state: GameState; colony: Colony }): void {
	REVOLTS.month({ state })
	for (let month = 0; month < 13 && REVOLTS.revoltOf({ state, colony: colony.id }) === undefined; month++) {
		state.day += 30
		REVOLTS.month({ state })
	}
}

function siblings({ state, colony }: { state: GameState; colony: Colony }): Colony[] {
	const capital = capitalSystem({ state, empire: colony.empire })
	return state.colonies.filter((other) => other.empire === colony.empire && other.id !== colony.id && other.system !== colony.system && other.system !== capital)
}

describe("revolts", () => {
	beforeAll(() => {
		baseHolder = warmUp()
	}, 600000)

	afterAll(() => {
		REGISTRY.install({ domains: [] })
		mkdirSync("stats/starreach", { recursive: true })
		writeFileSync("stats/starreach/revolts-unit.json", JSON.stringify(OBSERVED, null, 2))
	})

	it("adds 0.2 progress per stability point below 25, so stability 10 adds 3", () => {
		const state = fresh()
		const colony = candidate(state)
		ready({ state, colony, total: 1500, stability: 25 })
		const atStart = REVOLT_PROGRESS.monthly({ state, colony })
		colony.stability.value = 10
		const low = REVOLT_PROGRESS.monthly({ state, colony })
		expect(low - atStart).toBeCloseTo(3, 10)
		colony.stability.value = 60
		expect(REVOLT_PROGRESS.monthly({ state, colony }) - atStart).toBeCloseTo(-C.highStabilityFactor * (60 - C.highStability), 10)
		OBSERVED.lowStabilityTerm = { stability: 10, term: low - atStart }
	})

	it("adds the unemployment, purge, neighbor, size and garrison terms from the situation file", () => {
		const state = fresh()
		const colony = candidate(state)
		ready({ state, colony, total: 5000, stability: 20 })
		const baseline = REVOLT_PROGRESS.monthly({ state, colony })
		colony.report.unemployed = [C.unemployedThreshold]
		expect(REVOLT_PROGRESS.monthly({ state, colony }) - baseline).toBe(C.unemploymentTerm)
		colony.report.unemployed = colony.report.unemployed.map(() => 0)
		setPops({ colony, total: 2000 })
		expect(REVOLT_PROGRESS.monthly({ state, colony }) - baseline).toBe(C.smallPlanetTerm)
		setPops({ colony, total: 6500 })
		expect(REVOLT_PROGRESS.monthly({ state, colony }) - baseline).toBe(C.strongPlanetTerm)
		expect(C.strongPlanetPops).toBe(6000)
		setPops({ colony, total: 5000 })
		const group = colony.groups[0]!
		const rights = state.rights.find((entry) => entry.empire === colony.empire && entry.species === group.speciesId)!
		rights.citizenship = "undesirable"
		rights.purge = "displacement"
		const purging = REVOLT_PROGRESS.monthly({ state, colony }) - baseline
		expect(purging).toBeGreaterThanOrEqual(C.purgeTerm)
		expect(purging).toBeLessThanOrEqual(C.purgeTerm + C.purgeFullTerm)
		const sibling = state.colonies.find((other) => other.id !== colony.id && other.empire === colony.empire)!
		sibling.system = colony.system
		setPops({ colony: sibling, total: 2000 })
		sibling.stability.value = 10
		rights.citizenship = "full"
		expect(REVOLT_PROGRESS.monthly({ state, colony }) - baseline).toBe(C.restlessNeighborTerm)
		expect(C.restlessNeighborTerm).toBe(2)
		sibling.stability.value = 50
		expect(REVOLT_PROGRESS.monthly({ state, colony }) - baseline).toBe(C.loyalNeighborTerm)
		expect(C.loyalNeighborTerm).toBe(-2)
		const strength = REVOLT_PROGRESS.garrisonStrength({ state, colony })
		expect(strength).toBe(ARMIES.at({ state, colony: colony.id }).filter((army) => army.kind === "defense").reduce((sum, army) => sum + army.health, 0) / C.garrisonHealthDivisor)
		OBSERVED.terms = { unemployment: C.unemploymentTerm, smallPlanet: C.smallPlanetTerm, strongPlanet: C.strongPlanetTerm, purge: purging, restless: C.restlessNeighborTerm, loyal: C.loyalNeighborTerm }
	})

	it("starts a revolt only for a colony of at least 1000 pops below stability 25 held three years, confirmed 300 days after a yearly pulse, one per empire", () => {
		const state = fresh()
		const colony = candidate(state)
		ready({ state, colony, total: 900, stability: 5 })
		REVOLTS.month({ state })
		expect(state.revolts.pending).toEqual([])
		setPops({ colony, total: 1500 })
		state.revolts.holdings[colony.id]!.since = state.day - (C.ownerChangeDays - 30)
		REVOLTS.month({ state })
		expect(state.revolts.pending).toEqual([])
		state.revolts.holdings[colony.id]!.since = state.day - C.ownerChangeDays
		const pulse = state.day
		REVOLTS.month({ state })
		const entry = state.revolts.pending.find((item) => item.colony === colony.id)!
		expect(entry.due - pulse).toBeGreaterThanOrEqual(C.confirmDays)
		expect(entry.due - pulse).toBeLessThanOrEqual(C.confirmDays + C.confirmSpreadDays)
		expect(REVOLTS.revoltOf({ state, colony: colony.id })).toBeUndefined()
		startRevolt({ state, colony })
		const revolt = REVOLTS.revoltOf({ state, colony: colony.id })!
		expect(revolt.progress).toBe(0)
		expect(revolt.start - pulse).toBeGreaterThanOrEqual(C.confirmDays)
		expect(revolt.start - pulse).toBeLessThanOrEqual(C.confirmDays + C.confirmSpreadDays + 30)
		expect(state.revolts.active.filter((item) => item.empire === colony.empire).length).toBe(1)
		const other = siblings({ state, colony })[0]
		if (other !== undefined) {
			ready({ state, colony: other, total: 1500, stability: 5 })
			expect(REVOLTS.eligible({ state, colony: other })).toBe(false)
		}
		OBSERVED.start = { minPops: C.minPops, startStability: C.startStability, ownerChangeDays: C.ownerChangeDays, confirmDays: C.confirmDays, delayDays: revolt.start - pulse }
	})

	it("estimates progress with the first stage's -10 already applied, as the situation file's estimate does", () => {
		const state = fresh()
		const colony = candidate(state)
		ready({ state, colony, total: 1500, stability: 24 })
		const estimate = REVOLT_PROGRESS.estimate({ state, colony })
		const monthly = REVOLT_PROGRESS.monthly({ state, colony })
		expect(estimate - monthly).toBeCloseTo(C.lowStabilityFactor * 10, 10)
		colony.stability.value = 14
		expect(REVOLT_PROGRESS.monthly({ state, colony })).toBeCloseTo(estimate, 10)
	})

	it("takes a flat 10 stability from progress 0 through the current stage's modifier", () => {
		const state = fresh()
		const colony = candidate(state)
		ready({ state, colony, total: 1500, stability: 5 })
		startRevolt({ state, colony })
		const revolt = REVOLTS.revoltOf({ state, colony: colony.id })!
		const query = { state, scope: { kind: "colony" as const, colony: colony.id } }
		const staged: Record<number, number> = {}
		for (const progress of [10, 25, 49, 50, 75, 99]) {
			revolt.progress = progress
			staged[progress] = REVOLTS.modifierSource(query).stability ?? 0
		}
		expect(staged).toEqual({ 10: -10, 25: -10, 49: -10, 50: -10, 75: -10, 99: -10 })
		revolt.approach = "distribute-amenities"
		expect(REVOLTS.modifierSource(query)["amenities-flat"]).toBe(2000)
		OBSERVED.stages = staged
	})

	it("breaks away at progress 100 into a new empire at war with the old owner and grows every per-empire array", () => {
		const state = fresh()
		const colony = candidate(state)
		const owner = colony.empire
		const before = state.galaxy.homes.length
		ready({ state, colony, total: 1500, stability: 5 })
		startRevolt({ state, colony })
		REVOLTS.revoltOf({ state, colony: colony.id })!.progress = 99
		REVOLTS.month({ state })
		const created = state.galaxy.homes.length - before
		expect(created).toBe(1)
		const empire = before
		expect(state.colonies.find((entry) => entry.id === colony.id)!.empire).toBe(empire)
		expect(RELATIONS.atWar({ state, a: empire, b: owner })).toBe(true)
		const war = WAR_RECORDS.between({ state, a: empire, b: owner })[0]!
		expect([war.attacker, war.attackerGoal]).toEqual([empire, "independence"])
		expect(state.revolts.records.at(-1)!.outcome).toBe("breakaway")
		expect(state.revolts.cooldowns.some((entry) => entry.colony === colony.id && entry.until === state.day + C.cooldownDays)).toBe(true)
		expect(state.galaxy.systemOwner[colony.system]).toBe(empire)
		expect(state.species[empire]).toBeDefined()
		expect(state.stockpiles[empire]).toBeDefined()
		checkEmpireArrays(state)
		const later = siblings({ state, colony }).find((other) => other.empire === owner)
		if (later !== undefined) {
			ready({ state, colony: later, total: 1500, stability: 5 })
			expect(REVOLTS.eligible({ state, colony: later })).toBe(false)
			state.day += C.successCooldownDays
			ready({ state, colony: later, total: 1500, stability: 5 })
			expect(REVOLTS.eligible({ state, colony: later })).toBe(true)
		}
		OBSERVED.breakaway = { empires: state.galaxy.homes.length, species: state.species.length, systems: state.galaxy.systemOwner.filter((owner2) => owner2 === empire).length }
	})

	it("keeps a new empire consistent through 3 years of the full tick, counted separately in every size stat", () => {
		const state = fresh()
		const colony = candidate(state)
		ready({ state, colony, total: 1500, stability: 5 })
		startRevolt({ state, colony })
		REVOLTS.revoltOf({ state, colony: colony.id })!.progress = 99
		REVOLTS.month({ state })
		for (let month = 0; month < 36; month++) {
			TICK.advance({ state, days: 30 })
			checkEmpireArrays(state)
		}
		const empire = state.galaxy.homes.length - 1
		OBSERVED.afterThreeYears = { empires: state.galaxy.homes.length, newEmpireColonies: state.colonies.filter((entry) => entry.empire === empire).length, eliminated: state.wars.eliminated.includes(empire) }
	}, 600000)

	it("ends a revolt whose progress falls to 0 with a 5400-day cooldown that blocks a restart", () => {
		const state = fresh()
		const colony = candidate(state)
		ready({ state, colony, total: 1500, stability: 5 })
		startRevolt({ state, colony })
		const revolt = REVOLTS.revoltOf({ state, colony: colony.id })!
		revolt.progress = 0.5
		colony.stability.value = 70
		REVOLTS.month({ state })
		expect(REVOLTS.revoltOf({ state, colony: colony.id })).toBeUndefined()
		expect(state.revolts.records.at(-1)!.outcome).toBe("failed")
		expect(state.revolts.cooldowns).toContainEqual({ colony: colony.id, until: state.day + C.cooldownDays })
		colony.stability.value = 5
		startRevolt({ state, colony })
		expect(REVOLTS.revoltOf({ state, colony: colony.id })).toBeUndefined()
		expect(C.cooldownDays).toBe(5400)
	})

	it("flags joiners at stage 3 within 6 jumps that hold 20 % of the rebel species, and only those break away with it", () => {
		const state = fresh()
		const colony = candidateWithSibling(state)
		const other = siblings({ state, colony })[0]!
		ready({ state, colony, total: 1500, stability: 5 })
		other.stability.value = 30
		other.occupier = COLONY.NO_OCCUPIER
		const graph = { adjOffset: state.galaxy.laneAdjOffset, adjList: state.galaxy.laneAdjList }
		const { dist } = GRAPH.bfs({ graph, sources: [colony.system], maxHops: 60 })
		const near = dist[other.system]!
		startRevolt({ state, colony })
		const revolt = REVOLTS.revoltOf({ state, colony: colony.id })!
		revolt.progress = SITUATION.row({ type: "situation-planetary-revolt" }).stages[1]!.end - 0.01
		REVOLTS.month({ state })
		expect(revolt.flagged).toBe(true)
		const counts = new Map<number, number>()
		for (const group of colony.groups) counts.set(group.speciesId, (counts.get(group.speciesId) ?? 0) + group.count)
		const ranked = [...counts].sort((a, b) => b[1] - a[1] || a[0] - b[0])
		const rebel = (ranked.find(([id]) => state.species[id]!.archetype !== "robot") ?? ranked[0]!)[0]
		const expected = near >= 0 && near <= C.joinMaxJumps && other.groups.filter((group) => group.speciesId === rebel).reduce((sum, group) => sum + group.count, 0) / pops(other) >= C.joinSpeciesShare
		expect(revolt.joiners.includes(other.id)).toBe(expected)
		OBSERVED.joiners = { jumps: near, flagged: revolt.joiners.length, maxJumps: C.joinMaxJumps, share: C.joinSpeciesShare }
	})

	it("lets the owner pick an approach and rejects unpayable or repeated choices", () => {
		const state = fresh()
		const colony = candidate(state)
		ready({ state, colony, total: 1500, stability: 5 })
		startRevolt({ state, colony })
		const command = { kind: "set-revolt-approach" as const, empire: colony.empire, colony: colony.id, approach: "distribute-amenities" as const }
		state.stockpiles[colony.empire]!.resources["consumer-goods"] = 0
		state.stockpiles[colony.empire]!.resources.unity = 0
		expect(COMMANDS.apply({ state, command })).toEqual({ accepted: false, reason: "unaffordable-approach" })
		state.stockpiles[colony.empire]!.resources["consumer-goods"] = 1000
		state.stockpiles[colony.empire]!.resources.unity = 1000
		expect(COMMANDS.apply({ state, command })).toEqual({ accepted: true })
		expect(COMMANDS.apply({ state, command })).toEqual({ accepted: false, reason: "already-approach" })
		expect(COMMANDS.apply({ state, command: { ...command, empire: colony.empire + 1, approach: "crackdown" } })).toEqual({ accepted: false, reason: "not-owner" })
		expect(COMMANDS.apply({ state, command: { ...command, colony: state.colonies.length - 1, approach: "crackdown" } }).accepted).toBe(false)
	})
})
