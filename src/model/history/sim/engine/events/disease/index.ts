import { EVENT_HEAP } from "@/model/history/sim/engine/event-heap"
import type {
	ApplyMortalityParams,
	Contagion,
	CreateDiseaseStateParams,
	DiseaseState,
	DiseaseStateParams,
	InfectParams,
	IntroduceParams,
	ProvinceDiseaseParams,
	ProvinceParams,
	RunDiseaseTickParams,
	SpreadFromParams,
} from "@/model/history/sim/engine/events/disease/types"
import { FIELDS } from "@/model/history/sim/engine/fields"
import { HISTORY_RNG } from "@/model/history/sim/engine/history-rng"
import { STATE } from "@/model/history/sim/engine/state"
import { DISEASE_CATALOG } from "@/model/society/disease"
import { ROUTES } from "@/model/society/infrastructure/trade/routing/network"

const DISEASE_SEED_OFFSET = 4177

const { archetypes, tiers } = DISEASE_CATALOG

const DISEASE_COUNT = archetypes.length

function createState({
	provinceCount,
	seed,
}: CreateDiseaseStateParams): DiseaseState {
	const slots = provinceCount * DISEASE_COUNT
	return {
		rng: HISTORY_RNG.createHistoryRng(seed + DISEASE_SEED_OFFSET),
		startMs: new Float64Array(slots).fill(Number.NEGATIVE_INFINITY),
		endMs: new Float64Array(slots).fill(Number.NEGATIVE_INFINITY),
		immuneUntilMs: new Float64Array(slots).fill(Number.NEGATIVE_INFINITY),
		tier: new Uint8Array(slots),
		epidemic: new Int32Array(slots).fill(-1),
		epidemicCount: 0,
		active: new Set(),
		tickQueued: false,
		routeLinks: new Map(),
		routeLinksBatchTime: Number.NaN,
	}
}

function slotOf({ province, disease }: ProvinceDiseaseParams): number {
	return province * DISEASE_COUNT + disease
}

function population({ state, province }: ProvinceParams): number {
	return state.popRuralCurrent[province] + state.popUrbanCurrent[province]
}

function receptive(params: ProvinceDiseaseParams): boolean {
	const { state, province } = params
	if (state.desolate[province]) return false
	if (population(params) <= 0) return false
	const slot = slotOf(params)
	const { endMs, immuneUntilMs } = state.disease
	return endMs[slot] <= state.time && immuneUntilMs[slot] <= state.time
}

function queueTick({ state }: DiseaseStateParams): void {
	if (state.disease.tickQueued) return
	state.disease.tickQueued = true
	state.heap.enqueue(
		state.time + STATE.deltaMonth(1),
		EVENT_HEAP.evt.DISEASE,
		0,
		0,
		0,
		0,
		state.time,
	)
}

function infect({
	state,
	province,
	disease,
	tier,
	epidemic,
}: InfectParams): void {
	const {
		startMs,
		endMs,
		tier: tierOf,
		epidemic: epidemicOf,
		active,
	} = state.disease
	const months = DISEASE_CATALOG.outbreakMonths({ disease, tier })
	const slot = slotOf({ state, province, disease })
	startMs[slot] = state.time
	endMs[slot] = state.time + STATE.deltaMonth(months)
	tierOf[slot] = tier
	epidemicOf[slot] = epidemic
	active.add(slot)
	state.events.push({
		tag: "outbreak",
		time: state.time,
		data: {
			province,
			disease,
			tier,
			epidemic,
			mortality: DISEASE_CATALOG.outbreakMortality({ disease, tier }),
			end: endMs[slot],
		},
	})
	queueTick({ state })
}

function introduce({ state, disease }: IntroduceParams): void {
	const { rng } = state.disease
	const origin = rng.weightedIndex({
		length: state.P,
		weightAt: (province) =>
			receptive({ state, province, disease })
				? state.popUrbanCurrent[province]
				: 0,
	})
	if (origin < 0) return
	const tier = rng.weightedIndex({
		length: tiers.length,
		weightAt: (index) => tiers[index].weight,
	})
	infect({
		state,
		province: origin,
		disease,
		tier,
		epidemic: state.disease.epidemicCount++,
	})
}

function runYear({ state }: DiseaseStateParams): void {
	const { rng } = state.disease
	for (let disease = 0; disease < DISEASE_COUNT; disease++) {
		const chance = 1 - Math.exp(-1 / archetypes[disease].meanIntervalYears)
		if (rng.random() < chance) introduce({ state, disease })
	}
}

function refreshRouteLinks({ state }: DiseaseStateParams): void {
	const { disease } = state
	if (disease.routeLinksBatchTime === state.roadsLastBatchTime) return
	disease.routeLinksBatchTime = state.roadsLastBatchTime
	disease.routeLinks.clear()
	if (!state.roads) return
	const link = (from: number, to: number) => {
		const list = disease.routeLinks.get(from)
		if (list) list.push(to)
		else disease.routeLinks.set(from, [to])
	}
	for (const route of ROUTES.stored(state.roads)) {
		if (route.fromProvince === route.toProvince) continue
		link(route.fromProvince, route.toProvince)
		link(route.toProvince, route.fromProvince)
	}
}

function spreadFrom({
	state,
	province,
	disease,
	contagions,
}: SpreadFromParams): void {
	const { rng, routeLinks, tier, epidemic } = state.disease
	const archetype = archetypes[disease]
	const slot = slotOf({ state, province, disease })
	const sourceTier = tier[slot]
	const strength = tiers[sourceTier].transmission
	const chances = new Map<number, number>()
	for (const neighbor of STATE.getProvinceNeighbors({ state, p: province }))
		chances.set(neighbor, archetype.adjacentTransmission)
	for (const target of routeLinks.get(province) ?? [])
		chances.set(
			target,
			Math.max(chances.get(target) ?? 0, archetype.routeTransmission),
		)
	for (const [target, base] of chances) {
		if (!receptive({ state, province: target, disease })) continue
		if (rng.random() < Math.min(1, base * strength))
			contagions.push({
				province: target,
				disease,
				tier: sourceTier,
				epidemic: epidemic[slot],
			})
	}
}

function applyMortality({
	state,
	province,
	disease,
	previousTime,
}: ApplyMortalityParams): void {
	const slot = slotOf({ state, province, disease })
	const { startMs, endMs, tier } = state.disease
	const from = Math.max(previousTime, startMs[slot])
	const to = Math.min(state.time, endMs[slot])
	if (to <= from) return
	const mortality = DISEASE_CATALOG.outbreakMortality({
		disease,
		tier: tier[slot],
	})
	const share = (to - from) / (endMs[slot] - startMs[slot])
	const keep = (1 - mortality) ** share
	FIELDS.prov.population.rural.set({
		state,
		p: province,
		value: state.popRuralCurrent[province] * keep,
	})
	FIELDS.prov.population.urban.set({
		state,
		p: province,
		value: state.popUrbanCurrent[province] * keep,
	})
}

function runTick({ state, previousTime }: RunDiseaseTickParams): void {
	const { disease: diseaseState } = state
	diseaseState.tickQueued = false
	refreshRouteLinks({ state })
	const contagions: Contagion[] = []
	for (const slot of [...diseaseState.active]) {
		const province = Math.floor(slot / DISEASE_COUNT)
		const disease = slot - province * DISEASE_COUNT
		applyMortality({ state, province, disease, previousTime })
		spreadFrom({ state, province, disease, contagions })
		if (state.time < diseaseState.endMs[slot]) continue
		diseaseState.active.delete(slot)
		diseaseState.immuneUntilMs[slot] =
			diseaseState.endMs[slot] +
			STATE.deltaYear(archetypes[disease].immunityYears)
	}
	for (const { province, disease, tier, epidemic } of contagions) {
		if (!receptive({ state, province, disease })) continue
		infect({ state, province, disease, tier, epidemic })
	}
	if (diseaseState.active.size > 0) queueTick({ state })
}

export const DISEASE = { createState, runYear, runTick }
