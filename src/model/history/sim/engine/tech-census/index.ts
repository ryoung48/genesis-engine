import { STATE } from "@/model/history/sim/engine/state"
import type {
	AssignCensusParams,
	CensusTarget,
	TechCensusParams,
} from "@/model/history/sim/engine/tech-census/types"
import { FARMING_WAY_OF_LIFE } from "@/model/society/farming/way-of-life"
import { TECH_LEVEL } from "@/model/society/tech-level"
import { TECH_SCHEDULE } from "@/model/society/tech-level/schedule"
import { URBANIZATION } from "@/model/society/urbanization"

const DEV_RISE = 0.1

const DEV_FALL = 0.05

function leader({ state }: TechCensusParams): number {
	return TECH_SCHEDULE.leaderAt({
		startLeader: state.startLeader,
		elapsedYears: (state.time - state.startYear * STATE.yearMs) / STATE.yearMs,
	})
}

function totalPopulation({ state }: TechCensusParams): Float32Array {
	return Float32Array.from(
		state.popRuralCurrent,
		(rural, p) => rural + state.popUrbanCurrent[p],
	)
}

function sovereigns({ state }: TechCensusParams): Int32Array {
	return Int32Array.from({ length: state.P }, (_, p) =>
		state.desolate[p] || state.stateless[p]
			? -1
			: STATE.getSovereign({ state, p }),
	)
}

function target({ state }: TechCensusParams): CensusTarget {
	const leaderLevel = leader({ state })
	const year = Math.floor(state.time / STATE.yearMs)
	const provinces = {
		count: state.P,
		desolate: state.desolate,
		adjOffset: state.provinceAdjOffset,
		adjList: state.provinceAdjList,
		waterAccess: state.waterAccess,
	}
	const population = totalPopulation({ state })
	const sovereign = sovereigns({ state })
	const even = new Float32Array(state.P).fill(leaderLevel)
	const wayOfLife = state.farming
		? FARMING_WAY_OF_LIFE.wayOfLife({
				farming: state.farming,
				graph: provinces,
				year,
				leaderLevel,
			})
		: null
	const foraging = Uint8Array.from({ length: state.P }, (_, p) =>
		wayOfLife && FARMING_WAY_OF_LIFE.foraging({ field: wayOfLife, province: p })
			? 1
			: 0,
	)
	const nations = {
		parent: new Int32Array(state.P).fill(-1),
		sovereign,
		governmentType: undefined as Uint8Array | undefined,
		titles: state.titles,
	}
	const relative = URBANIZATION.computeUrbanization({
		leaderLevel,
		provinces,
		nations,
		population: { population, habitability: state.habitability },
		techLevel: URBANIZATION.cityLimits({
			nations,
			population: { population, techLevel: even },
		}),
		foraging,
	})
	return {
		leaderLevel,
		year,
		provinces,
		population,
		sovereign,
		foraging,
		urbanPopulation: relative.urbanPopulation,
		development: URBANIZATION.stateDevelopment({
			provinces,
			sovereign,
			development: relative.development,
			urbanPopulation: relative.urbanPopulation,
			migrationWave: state.migrationWave ?? undefined,
		}),
	}
}

function assign({ state, target: at }: AssignCensusParams): void {
	const assigned = TECH_LEVEL.assign({
		provinces: at.provinces,
		population: at.population,
		development: state.developmentCurrent,
		urbanPopulation: at.urbanPopulation,
		sovereign: at.sovereign,
		farming: state.farming,
		year: at.year,
		leaderLevel: at.leaderLevel,
	})
	for (let p = 0; p < state.P; p++) {
		if (state.desolate[p] || state.uninhabited[p]) continue
		if (Number.isFinite(assigned[p])) state.techLevelCurrent[p] = assigned[p]
	}
}

function start({ state }: TechCensusParams): void {
	const at = target({ state })
	state.leaderLevel = at.leaderLevel
	state.land.foraging = at.foraging
	for (let p = 0; p < state.P; p++)
		if (!state.desolate[p] && !state.uninhabited[p])
			state.developmentCurrent[p] = at.development[p]
}

function recompute({ state }: TechCensusParams): void {
	const at = target({ state })
	state.leaderLevel = at.leaderLevel
	state.land.foraging = at.foraging
	for (let p = 0; p < state.P; p++) {
		if (state.desolate[p] || state.uninhabited[p]) continue
		const gap = at.development[p] - state.developmentCurrent[p]
		state.developmentCurrent[p] += gap * (gap > 0 ? DEV_RISE : DEV_FALL)
	}
	assign({ state, target: at })
}

export const TECH_CENSUS = { start, recompute }
