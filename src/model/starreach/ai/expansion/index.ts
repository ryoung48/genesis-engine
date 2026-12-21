import { FALLEN } from "@/model/starreach/actors/fallen"
import { ACTOR_ROSTER } from "@/model/starreach/actors/roster"
import { AI_BUDGET } from "@/model/starreach/ai/budget"
import { AI_COLONY_TARGET } from "@/model/starreach/ai/expansion/colony"
import type {
	ConstructionOption,
	EmpireParams,
	NeededParams,
	ScoreParams,
} from "@/model/starreach/ai/expansion/types"
import { COMBAT } from "@/model/starreach/combat"
import { RESOURCE_STOCK } from "@/model/starreach/economy/resources"
import type { ResourceId } from "@/model/starreach/economy/types"
import { FLEETS } from "@/model/starreach/fleets"
import { KNOWLEDGE } from "@/model/starreach/knowledge"
import { OUTPOSTS } from "@/model/starreach/territory/outposts"
import { PROJECTS } from "@/model/starreach/territory/projects"
import { STATIONS } from "@/model/starreach/territory/stations"
import type { StepParams } from "@/model/starreach/tick/registry/types"

const HABITABILITY_WEIGHT = 100
const ORBITAL_OUTPUT_WEIGHT = 2
const OPEN_NEIGHBOR_WEIGHT = 1
const AI_STRATEGIC_NEED = 100

function openNeighbors({ state, system }: ScoreParams): number {
	const { galaxy } = state
	let open = 0
	for (
		let i = galaxy.laneAdjOffset[system]!;
		i < galaxy.laneAdjOffset[system + 1]!;
		i++
	) {
		if (galaxy.systemOwner[galaxy.laneAdjList[i]!] === -1) open += 1
	}
	return open
}

function score({ state, empire, system }: ScoreParams): number {
	let habitable = 0
	let orbital = 0
	for (const body of KNOWLEDGE.visibleBodies({ state, empire, system })) {
		habitable += body.habitability
		orbital += STATIONS.outputOf({ state, body: body.body })
	}
	return (
		HABITABILITY_WEIGHT * habitable +
		ORBITAL_OUTPUT_WEIGHT * orbital +
		OPEN_NEIGHBOR_WEIGHT * openNeighbors({ state, empire, system })
	)
}

function colonize({ state, empire }: EmpireParams): void {
	const ship = PROJECTS.idleShips({ state, empire, role: "colony" })[0]
	if (ship === undefined) return
	const body = AI_COLONY_TARGET.best({ state, empire })
	if (body >= 0)
		AI_BUDGET.apply({
			state,
			category: "colonies",
			command: { kind: "colonize", empire, ship: ship.id, body },
		})
}

function needed({ state, empire, produces }: NeededParams): boolean {
	const stock = state.stockpiles[empire]!
	return (
		Object.keys(produces).some((key) => stock.net[key as ResourceId] < 0) ||
		RESOURCE_STOCK.STRATEGIC.some(
			(resource) =>
				resource in produces && stock.resources[resource] < AI_STRATEGIC_NEED,
		)
	)
}

function construct({ state, empire }: EmpireParams): void {
	const idle = PROJECTS.idleShips({ state, empire, role: "construction" })
	if (!idle.length) return
	const hostile = COMBAT.hostileSystems({ state, empire })
	const home = state.galaxy.homes[empire]!
	const pending = state.territory.projects.filter(
		(project) => project.empire === empire,
	)
	let claims = pending.filter((project) => project.kind === "outpost").length
	let homeWork = pending.filter(
		(project) => project.kind === "station" && project.system === home,
	).length
	for (const station of state.territory.stations)
		if (
			station.empire === empire &&
			state.worlds.bodies.system[station.body] === home
		)
			homeWork++
	const homeOnly = !state.galaxy.systemOwner.some(
		(owner, system) => owner === empire && system !== home,
	)
	const sites = STATIONS.candidates({ state, empire })
	const frontier = OUTPOSTS.frontier({ state, empire })
		.filter(
			(system) => !hostile.has(system) && !FALLEN.restricted({ state, system }),
		)
		.map((system) => ({ system, value: score({ state, empire, system }) }))
	const taken = new Set<number>()
	for (const fleet of idle) {
		const travel = new Map<number, number>()
		function days(system: number) {
			const cached = travel.get(system)
			if (cached !== undefined) return cached
			const distance = FLEETS.etaDays({ state, fleet, to: system })
			travel.set(system, distance)
			return distance
		}
		const options: ConstructionOption[] = []
		const stationCost = STATIONS.STATION_COST
		if (
			PROJECTS.affordable({ state, empire, cost: stationCost }) &&
			AI_BUDGET.affords({
				state,
				empire,
				category: "stations",
				cost: { [stationCost.resource]: stationCost.amount },
			})
		) {
			for (const site of sites) {
				const system = state.worlds.bodies.system[site.body]!
				if (taken.has(site.body) || hostile.has(system)) continue
				const trip = days(system)
				if (trip < 0) continue
				const urgency = needed({ state, empire, produces: site.produces })
					? 2
					: 1
				const opening = system === home && homeWork < 2 ? 3 : 1
				options.push({
					system,
					body: site.body,
					score:
						(site.output * urgency * opening) /
						(STATIONS.STATION_BUILD_DAYS + trip),
				})
			}
		}
		const cost = OUTPOSTS.costOf({ state, empire })
		if (
			PROJECTS.affordable({ state, empire, cost }) &&
			AI_BUDGET.affords({
				state,
				empire,
				category: "starbases",
				cost: { [cost.resource]: cost.amount },
			})
		) {
			for (const { system, value } of frontier) {
				if (!PROJECTS.affordable({ state, empire, cost: OUTPOSTS.influenceCost({ state, empire, system }) }) || PROJECTS.targeted({ state, kind: "outpost", target: system }))
					continue
				const trip = days(system)
				if (trip < 0) continue
				// Value a claim at roughly three to six typical deposits, with diminishing returns for simultaneous claims.
				const firstClaim =
					homeOnly && !claims ? 1 + Math.min(homeWork, 2) * 0.75 : 1
				const benefit = (9 + (9 * value) / (40 + value)) * firstClaim
				options.push({
					system,
					body: -1,
					score:
						benefit / ((1 + claims) * (OUTPOSTS.OUTPOST_BUILD_DAYS + trip)),
				})
			}
		}
		options.sort(
			(a, b) => b.score - a.score || a.system - b.system || a.body - b.body,
		)
		for (const { system, body } of options) {
			if (body < 0) {
				if (
					!AI_BUDGET.apply({
						state,
						category: "starbases",
						command: { kind: "build-outpost", empire, ship: fleet.id, system },
					}).accepted
				)
					continue
				claims++
			} else {
				if (
					!AI_BUDGET.apply({
						state,
						category: "stations",
						command: { kind: "build-station", empire, ship: fleet.id, body },
					}).accepted
				)
					continue
				taken.add(body)
				if (system === home) homeWork++
			}
			break
		}
	}
}

function step({ state }: StepParams): void {
	for (let empire = 0; empire < state.stockpiles.length; empire++) {
		if (
			!ACTOR_ROSTER.runsAi({ state, empire }) ||
			!ACTOR_ROSTER.hasBorders({ state, empire })
		)
			continue // M37b: nomads hold no systems
		construct({ state, empire })
		colonize({ state, empire })
	}
}

export const AI_EXPANSION = { score, step }
