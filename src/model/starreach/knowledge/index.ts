import { GRAPH } from "@/model/shared/graph"
import { MATRIX } from "@/model/shared/matrix"
import type { FleetRef } from "@/model/starreach/fleets/types"
import { BODIES } from "@/model/starreach/generation/bodies"
import { SPECIES_HABITABILITY } from "@/model/starreach/generation/habitability"
import type {
	EmpireKnowledgeParams,
	GrowKnowledgeParams,
	KnowledgeParams,
	KnowledgeState,
	NearestParams,
	NextTargetParams,
	SurveyCompletion,
	SurveyTarget,
	SystemKnowledgeParams,
	VisibleBody,
} from "@/model/starreach/knowledge/types"
import { FLEETS } from "@/model/starreach/fleets"
import { TRAVEL } from "@/model/starreach/fleets/travel"

const SURVEY_PROGRESS = TRAVEL.MOVEMENT.surveyBaseTime
const KNOWN_LANE_RADIUS = 1
const UNBOUNDED_HOPS = Number.MAX_SAFE_INTEGER

function empty(): KnowledgeState {
	return { partial: {}, surveyed: new Uint8Array(0) }
}

function isSurveyed({ state, empire, system }: SystemKnowledgeParams): boolean {
	return (
		state.knowledge.surveyed[empire * state.galaxy.systemCount + system] === 1
	)
}

function markSurveyed({ state, empire, system }: SystemKnowledgeParams): void {
	state.knowledge.surveyed[empire * state.galaxy.systemCount + system] = 1
	delete state.knowledge.partial[empire + ":" + system]
}

function init({ state }: KnowledgeParams): void {
	const { galaxy } = state
	const empires = galaxy.homes.length
	state.knowledge = {
		partial: {},
		surveyed: new Uint8Array(empires * galaxy.systemCount),
	}
	const graph = { adjOffset: galaxy.laneAdjOffset, adjList: galaxy.laneAdjList }
	galaxy.homes.forEach((home, empire) => {
		const { dist } = GRAPH.bfs({
			graph,
			sources: [home],
			maxHops: KNOWN_LANE_RADIUS,
		})
		for (let system = 0; system < galaxy.systemCount; system++) {
			if (dist[system] !== -1) markSurveyed({ state, empire, system })
		}
	})
}

function grow({ state, from }: GrowKnowledgeParams): void {
	const { systemCount } = state.galaxy
	state.knowledge.surveyed = MATRIX.growRows({
		values: state.knowledge.surveyed,
		width: systemCount,
	})
	const start = state.knowledge.surveyed.length - systemCount
	state.knowledge.surveyed.copyWithin(
		start,
		from * systemCount,
		(from + 1) * systemCount,
	)
}

function surveyedCount({ state, empire }: EmpireKnowledgeParams): number {
	const { systemCount } = state.galaxy
	let count = 0
	for (let system = 0; system < systemCount; system++) {
		if (isSurveyed({ state, empire, system })) count++
	}
	return count
}

function visibleBodies({
	state,
	empire,
	system,
}: SystemKnowledgeParams): VisibleBody[] {
	const seen = isSurveyed({ state, empire, system })
	const done = partial({ state, empire, system })
	const { bodies } = state.worlds
	const species = state.species[empire]!
	const visible: VisibleBody[] = []
	for (const body of BODIES.ofSystem({ state, system })) {
		if (!seen && !done.includes(body)) continue
		const classId = bodies.classId[body]!
		visible.push({
			body,
			classId,
			deposits: state.worlds.deposits.deposits[body]!,
			habitability: SPECIES_HABITABILITY.of({
				species,
				planetClass: classId,
				homeworld: bodies.homeEmpire[body] === empire,
			}),
		})
	}
	return visible
}

function nextTarget({
	state,
	empire,
	from,
	exclude,
	closed,
}: NextTargetParams): SurveyTarget | null {
	const { galaxy } = state
	const graph = GRAPH.without({
		graph: { adjOffset: galaxy.laneAdjOffset, adjList: galaxy.laneAdjList },
		closed,
	})
	const { dist, parent } = GRAPH.bfs({
		graph,
		sources: [from],
		maxHops: UNBOUNDED_HOPS,
	})
	let best = -1
	for (let system = 0; system < galaxy.systemCount; system++) {
		if (dist[system]! <= 0 || isSurveyed({ state, empire, system })) continue
		if (exclude.includes(system)) continue
		if (best === -1 || dist[system]! < dist[best]!) best = system
	}
	if (best === -1) return null
	return { system: best, path: GRAPH.pathTo({ parent, target: best }).slice(1) }
}

function scientist({ state, fleet }: FleetRef) {
	return state.leaders[fleet.empire]?.roster.find(
		(leader) =>
			leader.class === "scientist" &&
			leader.assignment.kind === "fleet" &&
			leader.assignment.id === fleet.id,
	)
}

function assignment({ state, fleet }: FleetRef) {
	return state.events.chains.find(
		(chain) =>
			chain.ship === fleet.id &&
			chain.empire === fleet.empire &&
			(chain.phase === "researching" || chain.phase === "digging"),
	)
}

function partial({
	state,
	empire,
	system,
}: SystemKnowledgeParams): readonly number[] {
	return state.knowledge.partial[empire + ":" + system] ?? []
}

function target(params: SystemKnowledgeParams): number {
	if (isSurveyed(params)) return -1
	const done = partial(params)
	return (
		BODIES.ofSystem(params).find(
			(body) =>
				params.state.worlds.bodies.classId[body] !== "removed" &&
				!done.includes(body),
		) ?? -1
	)
}

function unsurveyed(params: SystemKnowledgeParams): number[] {
	const done = partial(params)
	return BODIES.ofSystem(params).filter((body) => params.state.worlds.bodies.classId[body] !== "removed" && !done.includes(body))
}

function nearest({ state, empire, system, from }: NearestParams): number {
	let best = -1
	let bestDistance = Number.POSITIVE_INFINITY
	for (const body of unsurveyed({ state, empire, system })) {
		const away = TRAVEL.distance({ from, to: TRAVEL.bodyPoint({ state, body }) })
		if (away < bestDistance) {
			best = body
			bestDistance = away
		}
	}
	return best
}

function rate({ state, fleet }: FleetRef): number {
	return TRAVEL.MOVEMENT.surveySpeedMult * Math.max(0, 1 + (FLEETS.modifiersOf({ state, fleet })["survey-speed"] ?? 0))
}

function day({ state }: KnowledgeParams): SurveyCompletion[] {
	const completed: SurveyCompletion[] = []
	const staffed = new Set<string>()
	for (const fleet of state.fleets.fleets) {
		if (fleet.role !== "survey" || !fleet.holding) continue
		const { empire, system } = fleet
		if (assignment({ state, fleet })) continue
		const params = { state, empire, system }
		if (!isSurveyed(params)) {
			const key = empire + ":" + system
			if (!scientist({ state, fleet }) || staffed.has(key)) continue
			staffed.add(key)
			if (fleet.focus < 0 || !unsurveyed(params).includes(fleet.focus)) {
				const body = nearest({ ...params, from: fleet.at })
				if (body >= 0) FLEETS.approach({ state, fleet, focus: body })
			}
			if (fleet.focus >= 0) {
				if (!FLEETS.settled({ fleet })) continue
				fleet.surveyProgress += rate({ state, fleet })
				if (fleet.surveyProgress < SURVEY_PROGRESS) continue
				fleet.surveyProgress = 0
				;(state.knowledge.partial[key] ??= []).push(fleet.focus)
				state.events.surveys.push({empire,system,body:fleet.focus,ship:fleet.id})
				fleet.focus = FLEETS.NO_FOCUS
				if (unsurveyed(params).length > 0) continue
			}
			markSurveyed(params)
			completed.push({ empire, system })
		}
		fleet.surveyProgress = 0
		fleet.holding = false
	}
	return completed
}

export const KNOWLEDGE = {
	SURVEY_PROGRESS,
	rate,
	scientist,
	assignment,
	partial,
	target,
	empty,
	init,
	grow,
	isSurveyed,
	markSurveyed,
	surveyedCount,
	visibleBodies,
	nextTarget,
	day,
}
