import { TICK } from "@/model/starreach/tick"
import { TABLES } from "@/model/starreach/tables"
import { afterAll, beforeAll, describe, expect, it } from "vitest"
import { GRAPH } from "@/model/shared/graph"
import { AI_COLONY_TARGET } from "@/model/starreach/ai/expansion/colony"
import { AI_EXPANSION } from "@/model/starreach/ai/expansion"
import { AI_COUNCIL } from "@/model/starreach/ai/council"
import { AI_LEADERS } from "@/model/starreach/ai/leaders"
import { AI_MILITARY } from "@/model/starreach/ai/military"
import { AI_RESEARCH } from "@/model/starreach/ai/research"
import { AI_SHIPS } from "@/model/starreach/ai/ships"
import { COLONY_FEATURES } from "@/model/starreach/colonies/features"
import { FLEETS } from "@/model/starreach/fleets"
import { FLEET_POWER } from "@/model/starreach/fleets/power"
import { SHIPS } from "@/model/starreach/fleets/ships"
import { SHIPYARDS } from "@/model/starreach/fleets/yards"
import { STARREACH_GENERATION } from "@/model/starreach/generation"
import { KNOWLEDGE } from "@/model/starreach/knowledge"
import { LEADERS } from "@/model/starreach/leaders"
import { POOL } from "@/model/starreach/leaders/pool"
import { PROGRESSION } from "@/model/starreach/leaders/progression"
import { OFFERS } from "@/model/starreach/research/offers"
import { TREE } from "@/model/starreach/research/tree"
import { STATE } from "@/model/starreach/state"
import type { GameState } from "@/model/starreach/state/types"
import { COLONIZATION } from "@/model/starreach/territory/colonization"
import { OUTPOSTS } from "@/model/starreach/territory/outposts"
import { STATIONS } from "@/model/starreach/territory/stations"
import { REGISTRY } from "@/model/starreach/tick/registry"
import { defaultEmpire, resetRegistry } from "@/test/starreach/economy-fixture"

let EMPIRE = -1
const PREFERRED_HABITABILITY = TABLES.habitability().constants[0].aiMinHabitabilityToColonize
const HULLS_BEST_FIRST = ["titan", "battleship", "cruiser", "destroyer", "frigate", "corvette"] as const

let base: ArrayBuffer

function fresh(): GameState {
	return STATE.deserialize(base.slice(0))
}

function stock(state: GameState) {
	return state.stockpiles[EMPIRE]!
}

function home(state: GameState): number {
	return state.galaxy.homes[EMPIRE]!
}

function survey(state: GameState, system: number): void {
	state.knowledge.surveyed[EMPIRE * state.galaxy.systemCount + system] = 1
}

function surveyNeighbors(state: GameState): void {
	const { galaxy } = state
	for (let i = galaxy.laneAdjOffset[home(state)]!; i < galaxy.laneAdjOffset[home(state) + 1]!; i++) {
		survey(state, galaxy.laneAdjList[i]!)
	}
}

function closeFrontier(state: GameState): void {
	for (const system of OUTPOSTS.frontier({ state, empire: EMPIRE })) state.galaxy.systemOwner[system] = EMPIRE + 1
}

function openNeighbors(state: GameState, system: number): number {
	const { galaxy } = state
	let open = 0
	for (let i = galaxy.laneAdjOffset[system]!; i < galaxy.laneAdjOffset[system + 1]!; i++) {
		if (galaxy.systemOwner[galaxy.laneAdjList[i]!] === -1) open += 1
	}
	return open
}

function formulaScore(state: GameState, system: number): number {
	let habitable = 0
	let orbital = 0
	for (const body of KNOWLEDGE.visibleBodies({ state, empire: EMPIRE, system })) {
		habitable += body.habitability
		orbital += STATIONS.outputOf({ state, body: body.body })
	}
	return 100 * habitable + 2 * orbital + openNeighbors(state, system)
}

function corvetteFleet(state: GameState, count: number) {
	const design = SHIPS.currentDesign({ state, empire: EMPIRE, kind: "corvette" })
	const ships = Array.from({ length: count }, () => SHIPS.create({ state, empire: EMPIRE, kind: "corvette", design }))
	return FLEETS.spawn({ state, empire: EMPIRE, system: home(state), role: "military", ships })
}

function queuedKinds(state: GameState): string[] {
	return state.fleets.yards.filter((yard) => yard.empire === EMPIRE).flatMap((yard) => yard.orders.map((order) => order.kind))
}

describe("starreach ai steps 2-6", () => {
	beforeAll(() => {
		REGISTRY.installAll()
		const generated = STARREACH_GENERATION.create({ seed: "ai-growth", shape: "spiral_2" })
		EMPIRE = defaultEmpire({ state: generated, kind: "regular" })
		base = STATE.serialize(generated)
	})
	afterAll(resetRegistry)

	describe("step 2 society", () => {
		it("recruits only for vacant posts and never past the class cap", () => {
			const state = fresh()
			stock(state).resources.unity = 10000
			stock(state).net.unity = 1000
			const leaders = state.leaders[EMPIRE]!
			leaders.roster = leaders.roster.filter((leader) => leader.class !== "scientist" || leader.isRuler)
			AI_LEADERS.step({ state })
			for (const fleet of FLEETS.ofRole({ state, empire: EMPIRE, role: "survey" })) {
				expect(leaders.roster.some((leader) => leader.assignment.kind === "fleet" && leader.assignment.id === fleet.id)).toBe(true)
			}
			const hired = leaders.roster.length
			for (let month = 0; month < 3; month++) AI_LEADERS.step({ state })
			expect(leaders.roster).toHaveLength(hired)
			for (const leaderClass of POOL.CLASSES) {
				expect(LEADERS.counted({ state, empire: EMPIRE, class: leaderClass })).toBeLessThanOrEqual(LEADERS.capOf({ state, empire: EMPIRE, class: leaderClass }))
			}
		})

		it("recruits nothing while the leaders budget holds no unity", () => {
			const state = fresh()
			const before = state.leaders[EMPIRE]!.roster.length
			stock(state).budgetStarted = true
			stock(state).resources.unity = PROGRESSION.cost({ level: 1 })
			stock(state).net.unity = 1000
			AI_LEADERS.step({ state })
			expect(state.leaders[EMPIRE]!.roster).toHaveLength(before)
		})

		it("takes the first trait offer", () => {
			const state = fresh()
			const leader = state.leaders[EMPIRE]!.roster[0]!
			leader.offer = ["first-trait", "second-trait"]
			AI_LEADERS.step({ state })
			expect(leader.traits.at(-1)).toBe("first-trait")
			expect(leader.offer).toEqual([])
		})

		it("sends commanders to the strongest unled fleet and idle scientists to survey ships or sectors", () => {
			const state = fresh()
			stock(state).resources.unity = 10000
			stock(state).net.unity = 1000
			const strongest = corvetteFleet(state, 6)
			const weaker = corvetteFleet(state, 2)
			expect(FLEET_POWER.of({ state, fleet: strongest })).toBeGreaterThan(FLEET_POWER.of({ state, fleet: weaker }))
			AI_LEADERS.step({ state })
			const roster = state.leaders[EMPIRE]!.roster
			const commanders = roster.filter((leader) => leader.class === "commander" && !leader.isRuler && leader.assignment.kind === "fleet")
			expect(commanders.length).toBeGreaterThan(0)
			const led = commanders.map((leader) => (leader.assignment as { id: number }).id)
			const unled = FLEETS.ofRole({ state, empire: EMPIRE, role: "military" }).filter((fleet) => !led.includes(fleet.id))
			const mostPowerful = Math.max(...FLEETS.ofRole({ state, empire: EMPIRE, role: "military" }).map((fleet) => FLEET_POWER.of({ state, fleet })))
			expect(led).toContain(strongest.id)
			for (const fleet of unled) expect(FLEET_POWER.of({ state, fleet })).toBeLessThanOrEqual(mostPowerful)
			const idleScientists = roster.filter((leader) => leader.class === "scientist" && !leader.isRuler && leader.assignment.kind === "none")
			const posts = roster.map((leader) => leader.assignment)
			const open = [
				...FLEETS.ofRole({ state, empire: EMPIRE, role: "survey" }).map((fleet) => ({ kind: "fleet", id: fleet.id })),
				...state.sectors.list.filter((sector) => sector.empire === EMPIRE).map((sector) => ({ kind: "sector", id: sector.id })),
			].filter((post) => !posts.some((held) => held.kind !== "none" && held.kind === post.kind && held.id === post.id))
			expect(idleScientists.length === 0 || open.length === 0).toBe(true)
		})

		it("seats leaders who already hold a post without taking the post away", () => {
			const state = fresh()
			const roster = state.leaders[EMPIRE]!.roster
			const scientist = roster.find((leader) => leader.class === "scientist" && !leader.isRuler)!
			const post = scientist.assignment
			expect(post.kind).toBe("fleet")
			AI_COUNCIL.step({ state })
			expect(scientist.council).toBe("research")
			expect(scientist.assignment).toEqual(post)
		})
	})

	describe("step 3 ships", () => {
		it("queues survey and construction ships up to the targets while there is something to survey and claim", () => {
			const state = fresh()
			surveyNeighbors(state)
			stock(state).resources.alloys = 10000
			for (let month = 0; month < 5; month++) AI_SHIPS.step({ state })
			const survey = FLEETS.ofRole({ state, empire: EMPIRE, role: "survey" }).length + queuedKinds(state).filter((kind) => kind === "survey").length
			const construction = FLEETS.ofRole({ state, empire: EMPIRE, role: "construction" }).length + queuedKinds(state).filter((kind) => kind === "construction").length
			expect(survey).toBe(2)
			expect(construction).toBe(2)
			expect(queuedKinds(state)[0]).toBe("construction")
		})

		it("raises both civilian ship limits to five when work remains",()=>{
			const state=fresh()
			surveyNeighbors(state)
			state.day=30*TICK.DAYS_PER_YEAR
			stock(state).resources.alloys=10000
			for(const role of ["construction","survey"] as const){
				for(let i=0;i<3;i++) FLEETS.spawn({state,empire:EMPIRE,system:home(state),role,ships:[SHIPS.create({state,empire:EMPIRE,kind:role,design:SHIPS.NO_DESIGN})]})
			}
			for(let i=0;i<3;i++) AI_SHIPS.step({state})
			for(const role of ["construction","survey"]) expect(queuedKinds(state).filter(kind=>kind===role)).toHaveLength(1)
		})

		it("starts with up to four mines and one research station on distinct deposits",()=>{
			const state=fresh()
			const stations=state.territory.stations.filter(station=>station.empire===EMPIRE)
			const labs=STATIONS.researchStations({state,system:home(state)})
			expect(labs).toHaveLength(1)
			expect(stations.length-labs.length).toBe(4)
			expect(new Set(stations.map(s=>s.body)).size).toBe(stations.length)
			for(const station of stations) expect(STATIONS.outputOf({state,body:station.body})).toBeGreaterThan(0)
		})

		it("does not queue another constructor when there are no available sites or claims", () => {
			const state = fresh()
			closeFrontier(state)
			for (const {body} of STATIONS.candidates({state,empire:EMPIRE})) {
				state.territory.stations.push({empire:EMPIRE,body})
			}
			stock(state).resources.alloys = 10000
			AI_SHIPS.step({ state })
			expect(queuedKinds(state)).not.toContain("construction")
		})

		it("builds no survey ship once every system within range of its territory is surveyed", () => {
			const state = fresh()
			for (let system = 0; system < state.galaxy.systemCount; system++) survey(state, system)
			stock(state).resources.alloys = 10000
			for (let month = 0; month < 5; month++) AI_SHIPS.step({ state })
			expect(queuedKinds(state)).not.toContain("survey")
		})

		it("queues another constructor for station work even with a closed frontier", () => {
			const state = fresh()
			closeFrontier(state)
			state.territory.stations=[]
			expect(OUTPOSTS.frontier({ state, empire: EMPIRE })).toEqual([])
			stock(state).resources.alloys = 10000
			AI_SHIPS.step({ state })
			expect(STATIONS.candidates({state,empire:EMPIRE}).length).toBeGreaterThan(1)
			expect(queuedKinds(state)).toContain("construction")
		})
	})

	describe("step 4 expansion", () => {
		it("claims the bordering system with the best formula score", () => {
			const state = fresh()
			surveyNeighbors(state)
			stock(state).resources.alloys = 10000
			stock(state).resources.minerals = 0
			const frontier = OUTPOSTS.frontier({ state, empire: EMPIRE })
			expect(frontier.length).toBeGreaterThan(1)
			const scores = frontier.map((system) => formulaScore(state, system))
			for (const [index, system] of frontier.entries()) expect(AI_EXPANSION.score({ state, empire: EMPIRE, system })).toBeCloseTo(scores[index]!, 9)
			const top = Math.max(...scores)
			AI_EXPANSION.step({ state })
			const project = state.territory.projects.find((entry) => entry.kind === "outpost" && entry.empire === EMPIRE)
			expect(project).toBeDefined()
			expect(formulaScore(state, project!.system)).toBe(top)
		})

		it("colonizes the owned planet with the highest habitability times district caps, preferring habitability 0.35 and up", () => {
			const state = fresh()
			const graph = { adjOffset: state.galaxy.laneAdjOffset, adjList: state.galaxy.laneAdjList }
			const { dist } = GRAPH.bfs({ graph, sources: [home(state)], maxHops: 6 })
			dist.forEach((hops, system) => {
				if (hops >= 0 && state.galaxy.systemOwner[system] === -1) state.galaxy.systemOwner[system] = EMPIRE
			})
			const ship = SHIPS.create({ state, empire: EMPIRE, kind: "colony", design: SHIPS.NO_DESIGN })
			FLEETS.spawn({ state, empire: EMPIRE, system: home(state), role: "colony", ships: [ship] })
			const best = AI_COLONY_TARGET.best({ state, empire: EMPIRE })
			const { deposits } = state.worlds
			const value = (body: number, habitability: number) => {
				const features = COLONY_FEATURES.ofBody({ state, body })
				const caps = (features["district-cap:generator"] ?? 0) + (features["district-cap:mining"] ?? 0) + (features["district-cap:farming"] ?? 0)
				return habitability * (deposits.generatorCap[body]! + deposits.miningCap[body]! + deposits.farmingCap[body]! + caps)
			}
			const candidates = COLONIZATION.candidates({ state, empire: EMPIRE })
			expect(candidates.length).toBeGreaterThan(0)
			const preferred = candidates.filter((entry) => entry.habitability >= PREFERRED_HABITABILITY)
			const pool = preferred.length > 0 ? preferred : candidates
			const top = Math.max(...pool.map((entry) => value(entry.body, entry.habitability)))
			expect(value(best, candidates.find((entry) => entry.body === best)!.habitability)).toBe(top)
			AI_EXPANSION.step({ state })
			expect(state.territory.projects.find((entry) => entry.kind === "colony")?.body).toBe(best)
		})

		it("develops an unbuilt home system and divides additional builders between distinct stations and claims", () => {
			const state = fresh()
			state.territory.stations = state.territory.stations.filter(station=>station.empire!==EMPIRE)
			STATIONS.refresh({state,empire:EMPIRE})
			surveyNeighbors(state)
			stock(state).resources.alloys = 10000
			stock(state).resources.minerals = 10000
			expect(OUTPOSTS.frontier({ state, empire: EMPIRE }).length).toBeGreaterThan(0)
			const candidates = STATIONS.candidates({ state, empire: EMPIRE })
			expect(candidates.length).toBeGreaterThan(0)
			AI_EXPANSION.step({ state })
			expect(state.territory.projects.filter((entry) => entry.empire === EMPIRE && entry.kind === "station")).toHaveLength(1)
			for (let spare = 0; spare < 3; spare++) {
				const ship = SHIPS.create({ state, empire: EMPIRE, kind: "construction", design: SHIPS.NO_DESIGN })
				FLEETS.spawn({ state, empire: EMPIRE, system: home(state), role: "construction", ships: [ship] })
			}
			AI_EXPANSION.step({ state })
			const ownProjects = (kind: string) => state.territory.projects.filter((entry) => entry.empire === EMPIRE && entry.kind === kind)
			const bodies = ownProjects("station").map((entry) => entry.body)
			expect(bodies.length).toBeGreaterThanOrEqual(2)
			expect(bodies[0]).toBe(candidates.reduce((best, entry) => (entry.output > best.output ? entry : best)).body)
			expect(new Set(bodies).size).toBe(bodies.length)
			expect(ownProjects("outpost").length).toBeGreaterThan(0)
			AI_EXPANSION.step({ state })
			expect(ownProjects("station")).toHaveLength(bodies.length)
		})
	})

	describe("step 5 research", () => {
		function offered(state: GameState, category: string): string {
			return OFFERS.eligible({ state, empire: EMPIRE, area: "physics" }).find((id) => TREE.tech({ id })?.category === category)!
		}

		it("derives the focus from the personality's military and colony spending", () => {
			const state = fresh()
			const focusOf = (personality: string) => {
				state.relations.personalities[EMPIRE] = personality
				return AI_RESEARCH.focus({ state, empire: EMPIRE })
			}
			expect(focusOf("honorbound-warriors")).toBe("military")
			expect(focusOf("migrating-flock")).toBe("expansion")
			expect(focusOf("spiritual-seekers")).toBe("economy")
			expect(focusOf("balanced")).toBe("economy")
		})

		it("doubles the weight of techs in the personality's categories", () => {
			const state = fresh()
			const id = offered(state, "particles")
			state.relations.personalities[EMPIRE] = "spiritual-seekers"
			const outside = AI_RESEARCH.biased({ state, empire: EMPIRE, id })
			state.relations.personalities[EMPIRE] = "honorbound-warriors"
			expect(AI_RESEARCH.biased({ state, empire: EMPIRE, id })).toBeCloseTo(outside * AI_RESEARCH.AI_PERSONALITY_BIAS, 9)
		})

		it("multiplies the weight of a tech by AI_TIER_PUSH for every tier above the first", () => {
			const state = fresh()
			const plain = TREE.techs.filter((row) => !row.rare && row.aiWeight.modifiers.length === 0 && row.category === "particles")
			const low = plain.find((row) => row.tier === 1)!
			const high = plain.find((row) => row.tier === 3)!
			const ratio = AI_RESEARCH.biased({ state, empire: EMPIRE, id: high.id }) / AI_RESEARCH.biased({ state, empire: EMPIRE, id: low.id })
			expect(ratio).toBeCloseTo((high.aiWeight.base / low.aiWeight.base) * AI_RESEARCH.AI_TIER_PUSH ** 2, 9)
		})

		it("chooses the offered tech with the highest biased weight", () => {
			const state = fresh()
			state.relations.personalities[EMPIRE] = "honorbound-warriors"
			const ids = [offered(state, "particles"), offered(state, "computing")]
			const progress = state.research[EMPIRE]!.areas.physics
			progress.current = ""
			progress.offers = ids
			const expected = ids.reduce((best, id) => (AI_RESEARCH.biased({ state, empire: EMPIRE, id }) > AI_RESEARCH.biased({ state, empire: EMPIRE, id: best }) ? id : best))
			AI_RESEARCH.step({ state })
			expect(progress.current).toBe(expected)
		})
	})

	describe("step 6 military", () => {
		function richState(): GameState {
			const state = fresh()
			stock(state).resources.alloys = 5000
			stock(state).resources.minerals = 5000
			stock(state).net.energy = 200
			stock(state).budgetStarted = true
			stock(state).budget.alloys_expenditure_ships = 5000
			return state
		}

		it("builds the best buildable hull and fills the yard queue while energy upkeep stays covered", () => {
			const state = richState()
			const yard = SHIPYARDS.yardOf({ state, empire: EMPIRE })
			const best = HULLS_BEST_FIRST.find((kind) => SHIPYARDS.validate({ state, command: { kind: "build-ship", empire: EMPIRE, yard, ship: kind } }).accepted)!
			AI_MILITARY.step({ state })
			const queued = queuedKinds(state)
			expect(queued.length).toBeGreaterThan(0)
			expect(new Set(queued)).toEqual(new Set([best]))
		})

		it("builds only what the ships alloy budget covers and charges it to that budget", () => {
			const empty = richState()
			stock(empty).budget.alloys_expenditure_ships = 0
			AI_MILITARY.step({ state: empty })
			expect(queuedKinds(empty)).toEqual([])
			const funded = richState()
			AI_MILITARY.step({ state: funded })
			expect(queuedKinds(funded).length).toBeGreaterThan(0)
			expect(5000 - stock(funded).budget.alloys_expenditure_ships!).toBe(5000 - stock(funded).resources.alloys)
		})

		it("builds nothing once ship upkeep would push net energy below zero past what the stockpile covers", () => {
			const state = richState()
			stock(state).net.energy = 0
			stock(state).resources.energy = 0
			AI_MILITARY.step({ state })
			expect(queuedKinds(state)).toEqual([])
		})

		it("merges idle fleets in one system into the strongest", () => {
			const state = richState()
			stock(state).resources.alloys = 0
			const extra = corvetteFleet(state, 1)
			const before = FLEETS.ofRole({ state, empire: EMPIRE, role: "military" })
			expect(before.length).toBeGreaterThan(1)
			const ships = before.reduce((sum, fleet) => sum + fleet.ships.length, 0)
			AI_MILITARY.step({ state })
			const after = FLEETS.ofRole({ state, empire: EMPIRE, role: "military" })
			expect(after).toHaveLength(1)
			expect(after[0]!.ships).toHaveLength(ships)
			expect(FLEETS.find({ state, id: extra.id })).toBeUndefined()
		})
	})
})
