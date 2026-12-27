import { EVENT_HEAP, EventHeap } from "@/model/history/sim/engine/event-heap"
import { DISEASE } from "@/model/history/sim/engine/events/disease"
import { STATE } from "@/model/history/sim/engine/state"
import type { HistoryState } from "@/model/history/sim/engine/state/types"
import { DISEASE_CATALOG } from "@/model/society/disease"
import type {
	CreateDiseaseFixtureParams,
	IntroduceDiseaseParams,
	SimulateYearsParams,
	SpreadRollParams,
	TickFixtureParams,
} from "@/test/history-run/fixtures/disease/types"

const RURAL = 100_000

const URBAN = 10_000

function create({ count, seed }: CreateDiseaseFixtureParams): HistoryState {
	const offsets = new Int32Array(count + 1)
	const list: number[] = []
	for (let p = 0; p < count; p++) {
		if (p > 0) list.push(p - 1)
		if (p < count - 1) list.push(p + 1)
		offsets[p + 1] = list.length
	}
	return {
		time: 0,
		P: count,
		militaryReady: false,
		militaryDepth: 0,
		heap: new EventHeap(),
		events: [],
		desolate: new Uint8Array(count),
		parentCurrent: new Int32Array(count).fill(-1),
		realmCache: new Map(),
		popRuralCurrent: new Float32Array(count).fill(RURAL),
		popUrbanCurrent: new Float32Array(count).fill(URBAN),
		provinceAdjOffset: offsets,
		provinceAdjList: Int32Array.from(list),
		roads: null,
		roadsLastBatchTime: 0,
		disease: DISEASE.createState({ provinceCount: count, seed }),
	} as unknown as HistoryState
}

function spreadRoll({ state, random }: SpreadRollParams): void {
	state.disease.rng.random = () => random
}

function introduce({
	state,
	disease,
	tier,
	origin,
}: IntroduceDiseaseParams): void {
	const { rng } = state.disease
	const original = rng.weightedIndex.bind(rng)
	const urban = state.popUrbanCurrent.slice()
	state.popUrbanCurrent.fill(0)
	state.popUrbanCurrent[origin] = URBAN
	const chosen = DISEASE_CATALOG.archetypes[disease]
	const randoms = DISEASE_CATALOG.archetypes.map((archetype) =>
		archetype === chosen ? 0 : 1,
	)
	let call = 0
	const random = rng.random
	rng.random = () => randoms[call++] ?? 1
	rng.weightedIndex = (params) =>
		params.length === DISEASE_CATALOG.tiers.length ? tier : original(params)
	DISEASE.runYear({ state })
	rng.random = random
	rng.weightedIndex = original
	state.popUrbanCurrent.set(urban)
}

function tick({ state }: TickFixtureParams): void {
	const time = state.heap.peekTime()
	const previousTime = state.heap.peekTime2()
	state.heap.dequeue()
	state.time = time
	DISEASE.runTick({ state, previousTime })
}

function pendingTicks({ state }: TickFixtureParams): boolean {
	return (
		!state.heap.isEmpty() && state.heap.peekType() === EVENT_HEAP.evt.DISEASE
	)
}

function simulateYears({ state, years }: SimulateYearsParams): void {
	for (let year = 1; year <= years; year++) {
		state.time = year * STATE.yearMs
		const boundary = state.time + STATE.yearMs
		DISEASE.runYear({ state })
		while (pendingTicks({ state }) && state.heap.peekTime() <= boundary)
			tick({ state })
	}
}

export const DISEASE_FIXTURE = {
	rural: RURAL,
	urban: URBAN,
	create,
	spreadRoll,
	introduce,
	tick,
	pendingTicks,
	simulateYears,
}
