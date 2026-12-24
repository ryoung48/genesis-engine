import { CLASSIFICATION } from "@/model/geography/terrain/classification"
import type {
	LandformMountainStepsParams,
	LandformReliefParams,
} from "@/model/geography/terrain/landforms/relief/types"
import type { LandformRelief } from "@/model/geography/terrain/landforms/types"
import { MATH } from "@/model/shared/math/core"

const MONTHS = 12
const RINGS = 2

function stepsToMountain({
	mesh,
	topography,
}: LandformMountainStepsParams): Uint8Array {
	const { adjOffset, adjList } = mesh
	const steps = new Uint8Array(mesh.numRegions)
	for (let r = 0; r < steps.length; r++)
		steps[r] = topography[r] === CLASSIFICATION.topoMountain ? 0 : RINGS + 1
	for (let ring = 1; ring <= RINGS; ring++)
		for (let r = 0; r < steps.length; r++) {
			if (steps[r] !== ring - 1) continue
			for (let j = adjOffset[r]; j < adjOffset[r + 1]; j++)
				steps[adjList[j]] = Math.min(steps[adjList[j]], ring)
		}
	return steps
}

function compute({
	mesh,
	isLand,
	elevationKm,
	topography,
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
	const mountainSteps = stepsToMountain({ mesh, topography })
	return { coldestC, absLatDeg, ringMeanKm, mountainSteps, downstream }
}

export const LANDFORM_RELIEF = { compute }
