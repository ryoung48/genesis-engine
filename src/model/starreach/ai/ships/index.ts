import { GRAPH } from "@/model/shared/graph"
import { ACTOR_ROSTER } from "@/model/starreach/actors/roster"
import { AI_BUDGET } from "@/model/starreach/ai/budget"
import { AI_COLONY_TARGET } from "@/model/starreach/ai/expansion/colony"
import type {
	EmpireShipsParams,
	KindShipsParams,
} from "@/model/starreach/ai/ships/types"
import { FLEETS } from "@/model/starreach/fleets"
import { SHIPYARDS } from "@/model/starreach/fleets/yards"
import { KNOWLEDGE } from "@/model/starreach/knowledge"
import { OUTPOSTS } from "@/model/starreach/territory/outposts"
import { STATIONS } from "@/model/starreach/territory/stations"
import { PROGRESSION } from "@/model/starreach/leaders/progression"
import type { StepParams } from "@/model/starreach/tick/registry/types"

const AI_SURVEY_SHIPS = 5
const AI_SURVEY_RANGE = 6
const AI_CONSTRUCTION_SHIPS = 5

function held({ state, empire, kind }: KindShipsParams): number {
	return (
		FLEETS.ofRole({ state, empire, role: kind }).length +
		SHIPYARDS.queued({ state, empire, kind })
	)
}

function unsurveyedNearby({ state, empire }: EmpireShipsParams): boolean {
	const { galaxy } = state
	const graph = { adjOffset: galaxy.laneAdjOffset, adjList: galaxy.laneAdjList }
	const sources: number[] = []
	for (let system = 0; system < galaxy.systemCount; system++) {
		if (galaxy.systemOwner[system] === empire) sources.push(system)
	}
	const { dist } = GRAPH.bfs({ graph, sources, maxHops: AI_SURVEY_RANGE })
	for (let system = 0; system < galaxy.systemCount; system++) {
		if (dist[system]! > 0 && !KNOWLEDGE.isSurveyed({ state, empire, system }))
			return true
	}
	return false
}

function enqueue({ state, empire, kind }: KindShipsParams): void {
	const command = {
		kind: "build-ship",
		empire,
		yard: SHIPYARDS.yardOf({ state, empire }),
		ship: kind,
	} as const
	const category = kind === "colony" ? "colonies" : "ships"
	const cost = SHIPYARDS.specOf({ state, command }).cost
	if (
		((kind !== "colony" && held({ state, empire, kind }) < 2) ||
			AI_BUDGET.affords({ state, empire, category, cost })) &&
		SHIPYARDS.validate({ state, command }).accepted
	)
		AI_BUDGET.apply({ state, command, category })
}

function wanted({ state, empire, kind }: KindShipsParams): boolean {
	switch (kind) {
		case "survey":
			return (
				held({ state, empire, kind }) <
					Math.min(
						AI_SURVEY_SHIPS,
						2 + Math.floor(state.day / (10 * PROGRESSION.DAYS_PER_YEAR)),
					) && unsurveyedNearby({ state, empire })
			)
		case "construction": {
			const count = held({ state, empire, kind })
			if (
				count >=
				Math.min(
					AI_CONSTRUCTION_SHIPS,
					2 + Math.floor(state.day / (6 * PROGRESSION.DAYS_PER_YEAR)),
				)
			)
				return false
			if (OUTPOSTS.frontier({ state, empire }).length) return true
			return STATIONS.candidates({ state, empire }).length > count
		}
		case "colony":
			return (
				held({ state, empire, kind }) === 0 &&
				AI_COLONY_TARGET.plans({ state, empire }) > 0
			)
	}
}

function step({ state }: StepParams): void {
	for (let empire = 0; empire < state.stockpiles.length; empire++) {
		if (
			!ACTOR_ROSTER.runsAi({ state, empire }) ||
			!ACTOR_ROSTER.hasBorders({ state, empire })
		)
			continue // M37b: nomads hold no systems
		for (const kind of ["construction", "survey", "colony"] as const) {
			if (wanted({ state, empire, kind })) enqueue({ state, empire, kind })
		}
	}
}

export const AI_SHIPS = {
	AI_SURVEY_SHIPS,
	AI_SURVEY_RANGE,
	AI_CONSTRUCTION_SHIPS,
	step,
}
