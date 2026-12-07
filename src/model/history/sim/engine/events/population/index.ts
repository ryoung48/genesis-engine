import { PROVINCE_STATUS } from "@/model/history/record/status"
import { EVENT_HEAP } from "@/model/history/sim/engine/event-heap"
import type {
	InitPopulationParams,
	RunPopulationParams,
	SettleParams,
	SettleProvinceParams,
	UrbanizationParams,
} from "@/model/history/sim/engine/events/population/types"
import { FIELDS } from "@/model/history/sim/engine/fields"
import { MILITARY } from "@/model/history/sim/engine/military"
import { STATE } from "@/model/history/sim/engine/state"
import { TECH_CENSUS } from "@/model/history/sim/engine/tech-census"
import { TECH_EFFECTS } from "@/model/history/sim/engine/tech-effects"
import { URBANIZATION } from "@/model/society/urbanization"

const MAX_ADJUSTMENT_RATE = 0.03

const URBAN_GROWTH = 0.1

const TOWN_SEED = 1_000

function urbanization({ state, yearFraction }: UrbanizationParams): void {
	const total = Float32Array.from(
		state.popRuralCurrent,
		(rural, p) => rural + state.popUrbanCurrent[p],
	)
	const knowledge = URBANIZATION.techKnowledge({
		nations: {
			sovereign: Int32Array.from({ length: state.P }, (_, p) =>
				state.desolate[p] || state.stateless[p]
					? -1
					: STATE.getSovereign({ state, p }),
			),
			governmentType: state.governmentType,
		},
		population: { population: total, techLevel: state.techLevelCurrent },
	})
	for (let p = 0; p < state.P; p++) {
		if (state.desolate[p] || !STATE.isSovereign({ state, p })) continue

		const provinces = STATE.getNationProvinces({ state, root: p })
		let totalPop = 0
		let totalRural = 0
		for (const prov of provinces) {
			const rural = FIELDS.prov.population.rural.get({ state, p: prov })
			totalPop += rural + FIELDS.prov.population.urban.get({ state, p: prov })
			totalRural += rural
		}

		const sorted = URBANIZATION.sortByRank({
			provinces,
			root: p,
			seatRank: state.seatRank,
			habitability: state.habitability,
		})
		const sizes = URBANIZATION.rankSizesForNation({
			governmentTypeIndex: state.governmentType[p],
			totalPopulation: totalPop,
			provinceCount: sorted.length,
			urbanFactor: knowledge.urbanFactor(p),
		})
		const maxCitySize = knowledge.maxCitySize({
			nation: p,
			realmPopulation: totalPop,
		})

		const targets = URBANIZATION.cityTargets({
			sizes,
			count: sorted.length,
			maxCitySizeAt: () => maxCitySize,
			ruralAt: (idx) =>
				FIELDS.prov.population.rural.get({ state, p: sorted[idx] }),
		})
		let migrants = 0
		for (let idx = 0; idx < sorted.length; idx++) {
			const prov = sorted[idx]
			const target = targets[idx]
			state.leaderRuntime.targetUrban[prov] = target
			const urban = FIELDS.prov.population.urban.get({ state, p: prov })
			const maxAdjustment =
				Math.max(urban, TOWN_SEED) * MAX_ADJUSTMENT_RATE * yearFraction
			const gap = target - urban
			const adjustment =
				Math.sign(gap) * Math.min(Math.abs(gap) * URBAN_GROWTH, maxAdjustment)
			state.popUrbanCurrent[prov] = urban + adjustment
			migrants += adjustment
		}
		if (totalRural <= 0) continue

		const ruralScale = Math.max(0, 1 - migrants / totalRural)
		for (const prov of provinces)
			state.popRuralCurrent[prov] = state.popRuralCurrent[prov] * ruralScale
	}
}

function settleProvince({ state, p, year }: SettleProvinceParams): void {
	const predecessor = state.land.predecessor[p]
	if (
		predecessor >= 0 &&
		state.uninhabited[predecessor] &&
		state.settledYear[predecessor] <= year
	)
		settleProvince({ state, p: predecessor, year })
	FIELDS.prov.status.set({ state, p, value: PROVINCE_STATUS.code.stateless })
	state.land.counters.settlements++
	if (predecessor < 0) return
	const own = state.habitability[p]
	const source = state.habitability[predecessor]
	const rural = state.popRuralCurrent[predecessor]
	const moved = own + source > 0 ? (rural * own) / (own + source) : 0
	FIELDS.prov.population.rural.set({
		state,
		p: predecessor,
		value: rural - moved,
	})
	FIELDS.prov.population.rural.set({ state, p, value: moved })
	FIELDS.prov.techLevel.set({
		state,
		p,
		value: FIELDS.prov.techLevel.get({ state, p: predecessor }),
	})
}

function settle({ state }: SettleParams): void {
	const land = state.land
	if (!land.governed) return
	const year = Math.floor(state.time / STATE.yearMs)
	while (
		land.cursor < land.order.length &&
		state.settledYear[land.order[land.cursor]] <= year
	) {
		const p = land.order[land.cursor++]
		if (state.uninhabited[p]) settleProvince({ state, p, year })
	}
}

function initPopulation({
	state,
	urbanization: start,
	techLevel,
}: InitPopulationParams): void {
	for (let p = 0; p < state.P; p++) {
		if (state.desolate[p]) continue
		state.popUrbanCurrent[p] = start.urbanPopulation[p]
		state.popRuralCurrent[p] = start.ruralPopulation[p]
		state.leaderRuntime.targetUrban[p] = start.urbanPopulation[p]
		state.developmentCurrent[p] = start.development[p]
		state.techLevelCurrent[p] = techLevel[p]
	}
	TECH_CENSUS.start({ state })
	state.heap.enqueue(
		state.time + STATE.yearMs,
		EVENT_HEAP.evt.CENSUS,
		0,
		0,
		0,
		0,
		state.time,
	)
}

function runPopulation({ state, previousTime }: RunPopulationParams): void {
	state.censusVersion++
	MILITARY.beforeCensus({ state })
	const yearFraction = (state.time - previousTime) / STATE.yearMs

	settle({ state })

	for (let p = 0; p < state.P; p++) {
		if (state.desolate[p] || state.uninhabited[p]) continue
		const growth =
			1 +
			TECH_EFFECTS.growthRate({
				techLevel: FIELDS.prov.techLevel.get({ state, p }),
			}) *
				yearFraction
		state.popRuralCurrent[p] = state.popRuralCurrent[p] * growth
		state.popUrbanCurrent[p] = state.popUrbanCurrent[p] * growth
	}

	TECH_CENSUS.recompute({ state })
	urbanization({ state, yearFraction })

	// Schedule next census
	state.heap.enqueue(
		state.time + STATE.yearMs,
		EVENT_HEAP.evt.CENSUS,
		0,
		0,
		0,
		0,
		state.time,
	)
}

export const POPULATION = {
	initPopulation,
	runPopulation: (params: RunPopulationParams) =>
		MILITARY.mutate({
			state: params.state,
			action: () => runPopulation(params),
		}),
}
