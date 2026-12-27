import type { BlurParams } from "@/ui/genesis/renderer/region-blur/types"

function blur({
	mesh: { numRegions, adjOffset, adjList },
	values,
	passes,
}: BlurParams): Float32Array {
	let current = values
	for (let pass = 0; pass < passes; pass++) {
		const next = new Float32Array(numRegions)
		for (let region = 0; region < numRegions; region++) {
			let sum = current[region]
			for (let k = adjOffset[region]; k < adjOffset[region + 1]; k++)
				sum += current[adjList[k]]
			next[region] = sum / (1 + adjOffset[region + 1] - adjOffset[region])
		}
		current = next
	}
	return current
}

export const REGION_BLUR = { blur }
