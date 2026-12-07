import { TSUNAMI_CONFIG } from "@/model/geography/terrain/tsunami-config"
import type {
	Flood,
	InundateParams,
	Strike,
	StrikeParams,
} from "@/model/geography/terrain/tsunamis/coast/types"
import { PriorityHeap } from "@/model/shared/min-heap"

const C = TSUNAMI_CONFIG
const M_PER_KM = 1000

function groundM({
	elevationKm,
	region,
}: {
	elevationKm: Float32Array
	region: number
}): number {
	return Math.max(0, elevationKm[region]) * M_PER_KM
}

function strike({ mesh, isLand, relief, wave }: StrikeParams): Strike {
	const { adjOffset, adjList } = mesh
	const best = new Map<number, { heightM: number; arrivalS: number }>()
	wave.regions.forEach((r, i) => {
		for (let j = adjOffset[r]; j < adjOffset[r + 1]; j++) {
			const land = adjList[j]
			if (!isLand[land]) continue
			const heightM = wave.amplitudeM[i] * C.reliefGain[relief[land]]
			if (heightM < C.minHeightM) continue
			const prior = best.get(land)
			if (!prior || heightM > prior.heightM)
				best.set(land, { heightM, arrivalS: wave.arrivalS[i] })
		}
	})
	const out: Strike = { regions: [], heightM: [], arrivalS: [] }
	for (const [region, { heightM, arrivalS }] of best) {
		out.regions.push(region)
		out.heightM.push(heightM)
		out.arrivalS.push(arrivalS)
	}
	return out
}

function inundate({
	mesh,
	elevationKm,
	isLand,
	planetRadiusKm,
	strike: hit,
}: InundateParams): Flood {
	const { adjOffset, adjList, neighborDist } = mesh
	const best = new Map<number, { surfaceM: number; arrivalS: number }>()
	const heap = new PriorityHeap<number>()
	hit.regions.forEach((region, i) => {
		const surfaceM = hit.heightM[i]
		best.set(region, { surfaceM, arrivalS: hit.arrivalS[i] })
		if (surfaceM > groundM({ elevationKm, region }))
			heap.push(-surfaceM, region)
	})
	for (let next = heap.pop(); next; next = heap.pop()) {
		const { key, value: r } = next
		const here = best.get(r)!
		if (-key < here.surfaceM) continue
		for (let j = adjOffset[r]; j < adjOffset[r + 1]; j++) {
			const nb = adjList[j]
			if (!isLand[nb]) continue
			const surfaceM =
				here.surfaceM - C.decayMPerKm * neighborDist[j] * planetRadiusKm
			if (surfaceM < C.minHeightM) continue
			if (surfaceM <= groundM({ elevationKm, region: nb })) continue
			const prior = best.get(nb)
			if (prior && prior.surfaceM >= surfaceM) continue
			best.set(nb, { surfaceM, arrivalS: here.arrivalS })
			heap.push(-surfaceM, nb)
		}
	}
	const out: Flood = { regions: [], heightM: [], depthM: [], arrivalS: [] }
	for (const [region, { surfaceM, arrivalS }] of best) {
		out.regions.push(region)
		out.heightM.push(surfaceM)
		out.depthM.push(Math.max(0, surfaceM - groundM({ elevationKm, region })))
		out.arrivalS.push(arrivalS)
	}
	return out
}

export const TSUNAMI_COAST = { strike, inundate }
