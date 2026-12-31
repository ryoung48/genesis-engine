import type { CellFieldParams } from "@/model/geography/terrain/local-terrain/cell-field/types"

const STEP = 0.8

// Share of a cell at a squared distance, counted in squared reaches
function kernel(distance2: number): number {
	const t = 1 - distance2
	return t > 0 ? t * t * t : 0
}

// Blending cells with a kernel flattens peaks and fills hollows. The returned weights undo that, so the blend passes
// through each cell's own value at its centre
function fit({
	mesh,
	values,
	include,
	reach,
	rounds,
}: CellFieldParams): Float32Array {
	const { adjOffset, adjList, r_xyz, numRegions } = mesh
	const fitted = Float32Array.from(values)
	const reach2 = reach * reach
	const starts = new Int32Array(numRegions + 1)
	const near: number[] = []
	const weight: number[] = []
	const seenBy = new Int32Array(numRegions).fill(-1)
	for (let cell = 0; cell < numRegions; cell++) {
		starts[cell] = near.length
		if (!include[cell]) continue
		const add = (other: number) => {
			if (seenBy[other] === cell) return
			seenBy[other] = cell
			if (!include[other]) return
			const dx = r_xyz[3 * other] - r_xyz[3 * cell]
			const dy = r_xyz[3 * other + 1] - r_xyz[3 * cell + 1]
			const dz = r_xyz[3 * other + 2] - r_xyz[3 * cell + 2]
			const share = kernel((dx * dx + dy * dy + dz * dz) / reach2)
			if (share <= 0) return
			near.push(other)
			weight.push(share)
		}
		add(cell)
		for (let i = adjOffset[cell]; i < adjOffset[cell + 1]; i++) {
			const beside = adjList[i]
			add(beside)
			for (let j = adjOffset[beside]; j < adjOffset[beside + 1]; j++)
				add(adjList[j])
		}
	}
	starts[numRegions] = near.length
	const missing = new Float32Array(numRegions)
	for (let round = 0; round < rounds; round++) {
		for (let cell = 0; cell < numRegions; cell++) {
			if (!include[cell]) continue
			let sum = 0
			let total = 0
			for (let i = starts[cell]; i < starts[cell + 1]; i++) {
				sum += weight[i] * fitted[near[i]]
				total += weight[i]
			}
			missing[cell] = values[cell] - sum / total
		}
		for (let cell = 0; cell < numRegions; cell++)
			if (include[cell]) fitted[cell] += STEP * missing[cell]
	}
	return fitted
}

export const CELL_FIELD = { fit, kernel }
