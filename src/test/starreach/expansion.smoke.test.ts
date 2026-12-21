import { mkdirSync, writeFileSync } from "node:fs"
import { afterEach, describe, expect, it } from "vitest"
import { GRAPH } from "@/model/shared/graph"
import { ACTOR_ROSTER } from "@/model/starreach/actors/roster"
import { COMMANDS } from "@/model/starreach/commands"
import { ECONOMY } from "@/model/starreach/economy"
import { RESOURCE_STOCK } from "@/model/starreach/economy/resources"
import { FLEETS } from "@/model/starreach/fleets"
import { SHIPS } from "@/model/starreach/fleets/ships"
import { TRAVEL } from "@/model/starreach/fleets/travel"
import { SHIPYARDS } from "@/model/starreach/fleets/yards"
import type { Fleet } from "@/model/starreach/fleets/types"
import { STARREACH_GENERATION } from "@/model/starreach/generation"
import { SPECIES_HABITABILITY } from "@/model/starreach/generation/habitability"
import { POPS } from "@/model/starreach/pops"
import { TABLES } from "@/model/starreach/tables"
import { KNOWLEDGE } from "@/model/starreach/knowledge"
import { STATE } from "@/model/starreach/state"
import type { GameState } from "@/model/starreach/state/types"
import { TERRITORY } from "@/model/starreach/territory"
import { COLONIZATION } from "@/model/starreach/territory/colonization"
import { OUTPOSTS } from "@/model/starreach/territory/outposts"
import { STATIONS } from "@/model/starreach/territory/stations"
import { TICK } from "@/model/starreach/tick"
import { REGISTRY } from "@/model/starreach/tick/registry"

const SEED = "expand-1"
const SOAK_SEEDS = ["expand-a", "expand-b", "expand-c"]
const SOAK_YEARS = 20
const SAVED_SURVEYED_MEDIAN_YEAR_20 = 18
const LONG_SEED = "expand-long"
const LONG_YEARS = 30
const EMPIRE = 0

function game(seed: string): GameState {
	REGISTRY.install({ domains: [REGISTRY.REGISTRATIONS.economy, { ...REGISTRY.REGISTRATIONS.fleets, aiSteps: [] }, TERRITORY.registration] })
	return STARREACH_GENERATION.create({ seed, shape: "spiral_2" })
}

function homeBodies(state: GameState, empire: number): number[] {
	const system = state.galaxy.homes[empire]!
	const first = state.worlds.systems.firstBody[system]!
	return Array.from({ length: state.worlds.systems.bodyCount[system]! }, (_, i) => first + i)
}

function spareBody(state: GameState): number {
	const colonized = new Set(state.colonies.map((colony) => colony.body))
	const body = homeBodies(state, EMPIRE).find((candidate) => !colonized.has(candidate))
	if (body === undefined) throw new Error("home system has no spare body")
	return body
}

function builder(state: GameState, empire = EMPIRE): Fleet {
	return FLEETS.ofRole({ state, empire, role: "construction" })[0]!
}

function extraBuilder(state: GameState): Fleet {
	const ship = SHIPS.create({ state, empire: EMPIRE, kind: "construction", design: SHIPS.NO_DESIGN })
	return FLEETS.spawn({ state, empire: EMPIRE, system: state.galaxy.homes[EMPIRE]!, role: "construction", ships: [ship] })
}

function colonyShip(state: GameState): Fleet {
	const ship = SHIPS.create({ state, empire: EMPIRE, kind: "colony", design: SHIPS.NO_DESIGN })
	return FLEETS.spawn({ state, empire: EMPIRE, system: state.galaxy.homes[EMPIRE]!, role: "colony", ships: [ship] })
}

function builderDays(state: GameState, system: number, body = -1, fleet = builder(state)): number {
	const mover = FLEETS.moverOf({ state, fleet })
	const found = FLEETS.route({ state, from: fleet.system, to: system, mover })!
	const from = found.path.length > 1 ? TRAVEL.entry({ state, system, previous: found.path[found.path.length - 2]! }) : fleet.at
	const to = body < 0 ? TRAVEL.STAR : TRAVEL.bodyPoint({ state, body })
	return FLEETS.etaDays({ state, fleet, to: system }) + Math.ceil(TRAVEL.crossingDays({ state, system, mover, from, to }))
}

function outpostCommand(state: GameState, system: number) {
	return { kind: "build-outpost", empire: EMPIRE, ship: builder(state).id, system } as const
}

function secondRing(state: GameState): number {
	const { galaxy } = state
	const graph = { adjOffset: galaxy.laneAdjOffset, adjList: galaxy.laneAdjList }
	const { dist } = GRAPH.bfs({ graph, sources: [galaxy.homes[EMPIRE]!], maxHops: 2 })
	return dist.findIndex((hops) => hops === 2)
}

function surveyedSystems(state: GameState, empire: number): number {
	return KNOWLEDGE.surveyedCount({ state, empire })
}

type YearStats = {
	year: number
	systemsPerEmpire: number
	coloniesPerEmpire: number
	stationsPerEmpire: number
	surveyedPerEmpire: number
	techsPerEmpire: number
	claimedShare: number
}

function yearStats(state: GameState): YearStats {
	const playable = new Set(state.stockpiles.map((_, empire) => empire).filter((empire) => !ACTOR_ROSTER.isActor({ state, empire })))
	const owned = Array.from(state.galaxy.systemOwner).filter((owner) => owner >= 0).length
	let surveyed = 0
	for (const empire of playable) surveyed += surveyedSystems(state, empire)
	const ownedBy = (items: { empire: number }[]) => items.filter((item) => playable.has(item.empire)).length
	return {
		year: TICK.dateOf({ day: state.day }).year,
		systemsPerEmpire: Array.from(state.galaxy.systemOwner).filter((owner) => playable.has(owner)).length / playable.size,
		coloniesPerEmpire: ownedBy(state.colonies) / playable.size,
		stationsPerEmpire: ownedBy(state.territory.stations) / playable.size,
		surveyedPerEmpire: surveyed / playable.size,
		techsPerEmpire: state.techs.filter((_, empire) => playable.has(empire)).reduce((sum, techs) => sum + techs.length, 0) / playable.size,
		claimedShare: owned / state.galaxy.systemCount,
	}
}

function checkConsistency(state: GameState): void {
	const { galaxy, territory } = state
	const outpostsOf = new Map<number, number>()
	for (const outpost of territory.outposts) {
		expect(galaxy.systemOwner[outpost.system]).toBe(outpost.empire)
		outpostsOf.set(outpost.empire, (outpostsOf.get(outpost.empire) ?? 0) + 1)
	}
	expect(territory.outposts.length).toBe(Array.from(galaxy.systemOwner).filter((owner) => owner >= 0).length)
	state.stockpiles.forEach((stock, empire) => {
		expect(stock.outposts).toBe(outpostsOf.get(empire) ?? 0)
	})
	const bodies = new Set<number>()
	for (const colony of state.colonies) {
		expect(bodies.has(colony.body)).toBe(false)
		bodies.add(colony.body)
		if (state.worlds.bodies.classId[colony.body] !== "ark") expect(galaxy.systemOwner[colony.system]).toBe(colony.empire)
	}
	const targets = territory.projects.map((project) => `${project.kind}:${project.kind === "outpost" ? project.system : project.body}`)
	expect(new Set(targets).size).toBe(targets.length)
	expect(new Set(territory.projects.map((project) => project.ship)).size).toBe(territory.projects.length)
	for (const project of territory.projects) expect(FLEETS.find({ state, id: project.ship })?.empire).toBe(project.empire)
}

function runYears(state: GameState, years: number, sample: (stats: YearStats) => void): void {
	for (let year = 0; year < years; year++) {
		for (let month = 0; month < 12; month++) {
			TICK.advance({ state, days: TICK.DAYS_PER_MONTH })
			checkConsistency(state)
		}
		sample(yearStats(state))
	}
}

describe("starreach expansion", () => {
	afterEach(() => {
		REGISTRY.install({ domains: [] })
	})

	it("starts every empire with an outpost entity on its home and a construction ship there", () => {
		const state = game(SEED)
		expect(state.territory.outposts.length).toBe(state.galaxy.homes.length)
		expect(state.fleets.fleets.filter((fleet) => fleet.role === "construction").length).toBe(state.galaxy.homes.length)
		state.galaxy.homes.forEach((home, empire) => {
			expect(state.territory.outposts.some((outpost) => outpost.empire === empire && outpost.system === home)).toBe(true)
			expect(state.stockpiles[empire]!.outposts).toBe(1)
		})
		checkConsistency(state)
	})

	it("prices distant outposts and rejects unsurveyed, owned, unknown, busy or unaffordable targets", () => {
		const state = game(SEED)
		const far = secondRing(state)
		expect(COMMANDS.validate({ state, command: outpostCommand(state, far) })).toEqual({ accepted: false, reason: "not-surveyed" })
		state.knowledge.surveyed[EMPIRE * state.galaxy.systemCount + far] = 1
		const price = OUTPOSTS.influenceCost({ state, empire: EMPIRE, system: far }).amount
		state.stockpiles[EMPIRE]!.resources.influence = price - 1
		expect(COMMANDS.validate({ state, command: outpostCommand(state, far) })).toEqual({ accepted: false, reason: "unaffordable" })
		state.stockpiles[EMPIRE]!.resources.influence = price
		expect(COMMANDS.validate({ state, command: outpostCommand(state, far) })).toEqual({ accepted: true })
		expect(COMMANDS.validate({ state, command: outpostCommand(state, state.galaxy.homes[EMPIRE]!) })).toEqual({ accepted: false, reason: "system-owned" })
		expect(COMMANDS.validate({ state, command: outpostCommand(state, -1) })).toEqual({ accepted: false, reason: "unknown-system" })
		expect(COMMANDS.validate({ state, command: { ...outpostCommand(state, far), ship: 9999 } })).toEqual({ accepted: false, reason: "unknown-ship" })
		expect(COMMANDS.validate({ state, command: { ...outpostCommand(state, far), ship: builder(state, 1).id } })).toEqual({ accepted: false, reason: "not-owner" })
		const target = OUTPOSTS.frontier({ state, empire: EMPIRE })[0]!
		expect(price).toBeGreaterThan(OUTPOSTS.influenceCost({ state, empire: EMPIRE, system: target }).amount)
		state.stockpiles[EMPIRE]!.resources.alloys = OUTPOSTS.OUTPOST_COST.amount - 1
		expect(COMMANDS.validate({ state, command: outpostCommand(state, target) })).toEqual({ accepted: false, reason: "unaffordable" })
		state.stockpiles[EMPIRE]!.resources.alloys = OUTPOSTS.OUTPOST_COST.amount
		expect(COMMANDS.apply({ state, command: outpostCommand(state, target) })).toEqual({ accepted: true })
		expect(COMMANDS.validate({ state, command: outpostCommand(state, target) })).toEqual({ accepted: false, reason: "ship-busy" })
		expect(COMMANDS.validate({ state, command: { ...outpostCommand(state, target), ship: extraBuilder(state).id } })).toEqual({ accepted: false, reason: "targeted" })
	})

	it("an outpost costs 100 alloys and sets the owner after travel plus 360 days", () => {
		const state = game(SEED)
		const target = OUTPOSTS.frontier({ state, empire: EMPIRE })[0]!
		const alloys = state.stockpiles[EMPIRE]!.resources.alloys
		expect(COMMANDS.apply({ state, command: outpostCommand(state, target) })).toEqual({ accepted: true })
		expect(state.stockpiles[EMPIRE]!.resources.alloys).toBe(alloys - OUTPOSTS.OUTPOST_COST.amount)
		const days = builderDays(state, target) + OUTPOSTS.OUTPOST_BUILD_DAYS
		TICK.advance({ state, days: days - 1 })
		expect(state.galaxy.systemOwner[target]).toBe(-1)
		expect(state.territory.projects.length).toBe(1)
		TICK.advance({ state, days: 1 })
		expect(state.galaxy.systemOwner[target]).toBe(EMPIRE)
		expect(state.territory.projects.length).toBe(0)
		expect(builder(state)).toMatchObject({ system: target, travelLeft: 0 })
		expect(state.territory.outposts.find((outpost) => outpost.system === target)).toEqual({
			empire: EMPIRE,
			system: target,
			hp: OUTPOSTS.OUTPOST_HP,
			armor: OUTPOSTS.outpostArmor(),
			weapons: [],
		})
		expect(state.stockpiles[EMPIRE]!.outposts).toBe(2)
		expect(OUTPOSTS.frontier({ state, empire: EMPIRE })).not.toContain(target)
		checkConsistency(state)
	})

	it("a finished outpost costs one energy a month", () => {
		const state = game(SEED)
		const target = OUTPOSTS.frontier({ state, empire: EMPIRE })[0]!
		COMMANDS.apply({ state, command: outpostCommand(state, target) })
		TICK.advance({ state, days: builderDays(state, target) + OUTPOSTS.OUTPOST_BUILD_DAYS })
		const clone = STATE.deserialize(STATE.serialize(state))
		clone.stockpiles[EMPIRE]!.outposts -= 1
		ECONOMY.month({ state })
		ECONOMY.month({ state: clone })
		expect(clone.stockpiles[EMPIRE]!.net.energy - state.stockpiles[EMPIRE]!.net.energy).toBeCloseTo(1, 6)
	})

	it("a colony ship costs its file resources and 360 days at the shipyard, then founds a tier-0 colony and is consumed", () => {
		const state = game(SEED)
		const home = state.galaxy.homes[EMPIRE]!
		const body = spareBody(state)
		const alloys = 200
		Object.assign(state.stockpiles[EMPIRE]!.resources, { food: 200, "consumer-goods": 200 })
		const yard = SHIPYARDS.yardOf({ state, empire: EMPIRE })
		const build = { kind: "build-ship", empire: EMPIRE, yard, ship: "colony" } as const
		const cost = SHIPS.spec({ state, empire: EMPIRE, kind: "colony", design: SHIPS.NO_DESIGN }).cost
		expect(cost.alloys).toBe(200)
		expect(cost["consumer-goods"]).toBe(200)
		state.stockpiles[EMPIRE]!.resources.alloys = cost.alloys! - 1
		expect(COMMANDS.validate({ state, command: build })).toEqual({ accepted: false, reason: "unaffordable" })
		state.stockpiles[EMPIRE]!.resources.alloys = alloys
		expect(COMMANDS.apply({ state, command: build })).toEqual({ accepted: true })
		expect(state.stockpiles[EMPIRE]!.resources.alloys).toBe(alloys - cost.alloys!)
		TICK.advance({ state, days: SHIPS.CIVILIAN.colony.buildDays - 1 })
		expect(FLEETS.ofRole({ state, empire: EMPIRE, role: "colony" }).length).toBe(0)
		TICK.advance({ state, days: 1 })
		const ship = FLEETS.ofRole({ state, empire: EMPIRE, role: "colony" })[0]!
		expect(ship.system).toBe(home)

		const colonize = (id: number, target: number) => ({ kind: "colonize", empire: EMPIRE, ship: id, body: target }) as const
		state.worlds.bodies.classId[body] = "asteroid"
		expect(COMMANDS.validate({ state, command: colonize(ship.id, body) })).toEqual({ accepted: false, reason: "not-habitable" })
		state.worlds.bodies.classId[body] = state.species[EMPIRE]!.idealClass
		expect(COMMANDS.validate({ state, command: colonize(ship.id, state.colonies[0]!.body) })).toEqual({ accepted: false, reason: "already-colonized" })
		const foreign = state.worlds.systems.firstBody[state.galaxy.homes[1]!]!
		expect(COMMANDS.validate({ state, command: colonize(ship.id, foreign) })).toEqual({ accepted: false, reason: "not-owned-system" })
		expect(COMMANDS.validate({ state, command: colonize(builder(state).id, body) })).toEqual({ accepted: false, reason: "unknown-ship" })
		expect(COMMANDS.validate({ state, command: colonize(9999, body) })).toEqual({ accepted: false, reason: "unknown-ship" })
		const colonies = state.colonies.length
		const spent = state.stockpiles[EMPIRE]!.resources.alloys
		expect(COMMANDS.apply({ state, command: colonize(ship.id, body) })).toEqual({ accepted: true })
		expect(state.stockpiles[EMPIRE]!.resources.alloys).toBe(spent)
		expect(COMMANDS.validate({ state, command: colonize(ship.id, body) })).toEqual({ accepted: false, reason: "ship-busy" })
		expect(COMMANDS.validate({ state, command: colonize(colonyShip(state).id, body) })).toEqual({ accepted: false, reason: "targeted" })
		const flight = builderDays(state, home, body, ship) + 1
		TICK.advance({ state, days: flight - 1 })
		expect(state.colonies.length).toBe(colonies)
		TICK.advance({ state, days: 1 })
		expect(state.colonies.length).toBe(colonies + 1)
		expect(FLEETS.find({ state, id: ship.id })).toBeUndefined()
		const founded = state.colonies[colonies]!
		expect(founded).toMatchObject({ empire: EMPIRE, body, capitalTier: 0 })
		expect(founded.development).toBe(0)
		expect(founded.groups[0]!.count).toBe(0)
		expect(founded.districts).toEqual({ city: 1, generator: 0, mining: 0, farming: 0 })
		checkConsistency(state)
	})

	it("a robot species the empire holds colonises a world its founder cannot live on", () => {
		const state = game(SEED)
		const body = spareBody(state)
		const founder = state.species[EMPIRE]!
		Object.assign(founder, { archetype: "biological", speciesClass: "avian", traits: [], idealClass: "glacial" })
		const hostile = TABLES.planetClasses().classes.find((entry) => entry.colonizable && entry.id !== "volcanic" && SPECIES_HABITABILITY.of({ species: founder, planetClass: entry.id, homeworld: false }) === 0)!
		state.worlds.bodies.classId[body] = hostile.id
		expect(COLONIZATION.bestSpecies({ state, empire: EMPIRE, body }).habitability).toBe(0)
		expect(COLONIZATION.candidates({ state, empire: EMPIRE }).map((entry) => entry.body)).not.toContain(body)
		const robots = POPS.robotSpecies({ state, empire: EMPIRE })
		POPS.addGroup({ state, colony: state.colonies[0]!.id, speciesId: robots, ethic: "", count: 100 })
		const best = COLONIZATION.bestSpecies({ state, empire: EMPIRE, body })
		expect(best.species).toBe(robots)
		expect(best.habitability).toBeGreaterThanOrEqual(TABLES.habitability().constants[0].aiMinHabitabilityToColonize)
		expect(COLONIZATION.candidates({ state, empire: EMPIRE }).find((entry) => entry.body === body)?.species).toBe(robots)
	})

	it("a station on a +3 mineral deposit adds 3 minerals a month after build time, and a null deposit is rejected", () => {
		const state = game(SEED)
		state.territory.stations=[]
		STATIONS.refresh({state,empire:EMPIRE})
		const body = spareBody(state)
		state.worlds.deposits.deposits[body] = []
		const station = { kind: "build-station", empire: EMPIRE, ship: builder(state).id, body } as const
		expect(COMMANDS.validate({ state, command: station })).toEqual({ accepted: false, reason: "no-station-deposit" })
		state.worlds.deposits.deposits[body] = ["minerals-3"]
		expect(STATIONS.outputOf({ state, body })).toBe(3)
		const foreign = state.worlds.systems.firstBody[state.galaxy.homes[1]!]!
		state.worlds.deposits.deposits[foreign] = ["minerals-3"]
		expect(COMMANDS.validate({ state, command: { ...station, body: foreign } })).toEqual({ accepted: false, reason: "not-owned-system" })
		const minerals = state.stockpiles[EMPIRE]!.resources.minerals
		expect(COMMANDS.apply({ state, command: station })).toEqual({ accepted: true })
		expect(state.stockpiles[EMPIRE]!.resources.minerals).toBe(minerals - STATIONS.STATION_COST.amount)
		const days = builderDays(state, state.worlds.bodies.system[body]!, body) + STATIONS.STATION_BUILD_DAYS
		TICK.advance({ state, days: days - 1 })
		expect(state.stockpiles[EMPIRE]!.stationIncome.minerals).toBe(0)
		TICK.advance({ state, days: 1 })
		expect(state.stockpiles[EMPIRE]!.stationIncome.minerals).toBe(3)
		expect(state.stockpiles[EMPIRE]!.stationIncome.energy).toBe(-1)
		expect(COMMANDS.validate({ state, command: station })).toEqual({ accepted: false, reason: "already-built" })
		const without = STATE.deserialize(STATE.serialize(state))
		without.stockpiles[EMPIRE]!.stationIncome = RESOURCE_STOCK.zero()
		ECONOMY.month({ state })
		ECONOMY.month({ state: without })
		expect(state.stockpiles[EMPIRE]!.net.minerals - without.stockpiles[EMPIRE]!.net.minerals).toBeCloseTo(3, 6)
	})

	it("territory state survives serialize, deserialize and hash mid-project", () => {
		const state = game(SEED)
		COMMANDS.apply({ state, command: outpostCommand(state, OUTPOSTS.frontier({ state, empire: EMPIRE })[0]!) })
		TICK.advance({ state, days: 45 })
		const copy = STATE.deserialize(STATE.serialize(state))
		expect(STATE.hash(copy)).toBe(STATE.hash(state))
		expect(copy.territory).toEqual(state.territory)
	})

	it("the default AIs explore and expand every empire while keeping ownership consistent", () => {
		const report: Record<string, YearStats[]> = {}
		for (const seed of SOAK_SEEDS) {
			REGISTRY.installAll()
			const state = STARREACH_GENERATION.create({ seed, shape: "spiral_2" })
			const years: YearStats[] = []
			runYears(state, SOAK_YEARS, (stats) => years.push(stats))
			report[seed] = years
			const last = years[years.length - 1]!
			expect(last.systemsPerEmpire).toBeGreaterThan(3)
			expect(last.coloniesPerEmpire).toBeGreaterThan(1)
			expect(last.surveyedPerEmpire).toBeGreaterThan(SAVED_SURVEYED_MEDIAN_YEAR_20 * 0.6)
			const accepted = state.log.filter((entry) => entry.accepted)
			expect(accepted.some((entry) => entry.kind === "build-outpost")).toBe(true)
			expect(accepted.some((entry) => entry.kind === "colonize")).toBe(true)
		}
		REGISTRY.installAll()
		const long = STARREACH_GENERATION.create({ seed: LONG_SEED, shape: "spiral_2" })
		const longYears: YearStats[] = []
		runYears(long, LONG_YEARS, (stats) => longYears.push(stats))
		const rejected: Record<string, number> = {}
		for (const entry of long.log) {
			if (!entry.accepted) rejected[`${entry.kind}:${entry.reason}`] = (rejected[`${entry.kind}:${entry.reason}`] ?? 0) + 1
		}
		mkdirSync("stats/starreach", { recursive: true })
		writeFileSync("stats/starreach/expansion.json", JSON.stringify({ soak: report, long: { seed: LONG_SEED, years: longYears, rejected } }, null, 2))
}, 2_400_000)
})
