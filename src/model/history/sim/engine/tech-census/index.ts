import { STATE } from "@/model/history/sim/engine/state"
import type { TechCensusParams } from "@/model/history/sim/engine/tech-census/types"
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

function recompute({ state }: TechCensusParams): void {
	const target = leader({ state })
	const worldLevel = TECH_LEVEL.averageLevel({ target })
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
	const even = new Float32Array(state.P).fill(worldLevel)
	const wayOfLife = state.farming
		? FARMING_WAY_OF_LIFE.wayOfLife({
				farming: state.farming,
				graph: provinces,
				year,
				techLevel: worldLevel,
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
		worldLevel,
		provinces,
		nations,
		population: { population, habitability: state.habitability },
		techLevel: URBANIZATION.techKnowledge({
			nations,
			population: { population, techLevel: even },
		}),
		foraging,
	})
	const targetDevelopment = URBANIZATION.stateDevelopment({
		provinces,
		sovereign,
		development: relative.development,
		urbanPopulation: relative.urbanPopulation,
		migrationWave: state.migrationWave ?? undefined,
	})
	for (let p = 0; p < state.P; p++) {
		if (state.desolate[p] || state.uninhabited[p]) continue
		const gap = targetDevelopment[p] - state.developmentCurrent[p]
		state.developmentCurrent[p] += gap * (gap > 0 ? DEV_RISE : DEV_FALL)
	}
	const assigned = TECH_LEVEL.assign({
		provinces,
		population,
		development: state.developmentCurrent,
		urbanPopulation: relative.urbanPopulation,
		sovereign,
		farming: state.farming,
		year,
		techLevel: worldLevel,
	})
	for (let p = 0; p < state.P; p++) {
		if (state.desolate[p] || state.uninhabited[p]) continue
		if (Number.isFinite(assigned[p])) state.techLevelCurrent[p] = assigned[p]
	}
}

export const TECH_CENSUS = { recompute }
