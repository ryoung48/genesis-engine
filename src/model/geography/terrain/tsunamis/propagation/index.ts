import { TSUNAMI_CONFIG } from "@/model/geography/terrain/tsunami-config"
import type {
	SweepParams,
	WaveField,
	WaveWorkspace,
} from "@/model/geography/terrain/tsunamis/propagation/types"
import { PriorityHeap } from "@/model/shared/min-heap"

const C = TSUNAMI_CONFIG
const M_PER_KM = 1000

function workspace({ numRegions }: { numRegions: number }): WaveWorkspace {
	return {
		timeS: new Float64Array(numRegions).fill(Infinity),
		pathKm: new Float64Array(numRegions),
	}
}

function speeds({ depthM }: { depthM: Float32Array }): Float64Array {
	const out = new Float64Array(depthM.length)
	for (let r = 0; r < out.length; r++)
		out[r] = Math.sqrt(C.gravity * Math.max(depthM[r], C.minDepthM))
	return out
}

function deepAmplitude({
	source,
	pathKm,
	planetRadiusKm,
}: {
	source: SweepParams["source"]
	pathKm: number
	planetRadiusKm: number
}): number {
	const spread =
		pathKm <= source.radiusKm
			? 1
			: Math.sqrt(
					source.radiusKm /
						(planetRadiusKm *
							Math.sin(Math.min(pathKm / planetRadiusKm, Math.PI / 2))),
				)
	return source.amplitudeM * spread * Math.exp(-pathKm / C.dissipationKm)
}

function sweep({
	mesh,
	depthM,
	speedMs,
	openWater,
	sources,
	source,
	sourceDepthM,
	planetRadiusKm,
	workspace: { timeS, pathKm },
}: SweepParams): WaveField {
	const { adjOffset, adjList, neighborDist } = mesh
	const heap = new PriorityHeap<number>()
	const touched: number[] = []
	for (const r of sources) {
		if (timeS[r] === 0) continue
		timeS[r] = 0
		pathKm[r] = 0
		touched.push(r)
		heap.push(0, r)
	}
	const field: WaveField = { regions: [], arrivalS: [], amplitudeM: [] }
	while (heap.size > 0) {
		const key = heap.peekKey()
		const r = heap.popValue()
		if (key > timeS[r]) continue
		const amplitude = deepAmplitude({
			source,
			pathKm: pathKm[r],
			planetRadiusKm,
		})
		if (amplitude < C.cutoffM) continue
		const shoaled =
			amplitude *
			Math.sqrt(Math.sqrt(sourceDepthM / Math.max(depthM[r], C.refDepthM)))
		field.regions.push(r)
		field.arrivalS.push(key)
		field.amplitudeM.push(shoaled)
		const here = speedMs[r]
		for (let j = adjOffset[r]; j < adjOffset[r + 1]; j++) {
			const nb = adjList[j]
			if (!openWater[nb]) continue
			const edgeKm = neighborDist[j] * planetRadiusKm
			const there = speedMs[nb]
			const arrival = key + (edgeKm * M_PER_KM * (1 / here + 1 / there)) / 2
			if (arrival >= timeS[nb]) continue
			if (timeS[nb] === Infinity) touched.push(nb)
			timeS[nb] = arrival
			pathKm[nb] = pathKm[r] + edgeKm
			heap.push(arrival, nb)
		}
	}
	for (const r of touched) timeS[r] = Infinity
	return field
}

export const TSUNAMI_WAVE = { workspace, speeds, sweep }
