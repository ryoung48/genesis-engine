import type { LandformReliefParams } from "@/model/geography/terrain/landforms/relief/types"
import type { LandformRelief } from "@/model/geography/terrain/landforms/types"
import { MATH } from "@/model/shared/math/core"

const MONTHS = 12

function compute({
	mesh,
	isLand,
	elevationKm,
	temperatureMonthly,
	flow,
}: LandformReliefParams): LandformRelief {
	const n = mesh.numRegions
	const { adjOffset, adjList } = mesh
	const coldestC = new Float32Array(n)
	for (let r = 0; r < n; r++) {
		let lowest = Number.POSITIVE_INFINITY
		for (let m = 0; m < MONTHS; m++)
			lowest = Math.min(lowest, temperatureMonthly[m * n + r])
		coldestC[r] = lowest
	}
	const { latDeg } = MATH.getRegionLatLonDegrees(mesh)
	const absLatDeg = latDeg.map(Math.abs)
	const ringMeanKm = new Float32Array(n)
	const stamp = new Int32Array(n).fill(-1)
	for (let r = 0; r < n; r++) {
		stamp[r] = r
		let sum = 0
		let count = 0
		for (let j = adjOffset[r]; j < adjOffset[r + 1]; j++) {
			const a = adjList[j]
			for (let k = adjOffset[a]; k < adjOffset[a + 1]; k++) {
				const b = adjList[k]
				if (stamp[b] === r) continue
				stamp[b] = r
				if (!isLand[b]) continue
				sum += elevationKm[b]
				count++
			}
			if (stamp[a] === r) continue
			stamp[a] = r
			if (!isLand[a]) continue
			sum += elevationKm[a]
			count++
		}
		ringMeanKm[r] = count > 0 ? sum / count : elevationKm[r]
	}
	const downstream = new Int32Array(n).fill(-1)
	for (let r = 0; r < n; r++) {
		if (!isLand[r] || flow[r] <= 0) continue
		let best = -1
		for (let j = adjOffset[r]; j < adjOffset[r + 1]; j++) {
			const a = adjList[j]
			if (!isLand[a] || flow[a] < flow[r]) continue
			if (best < 0 || elevationKm[a] < elevationKm[best]) best = a
		}
		downstream[r] = best
	}
	return { coldestC, absLatDeg, ringMeanKm, downstream }
}

export const LANDFORM_RELIEF = { compute }
