import type {
	PickParams,
	WeightsParams,
} from "@/model/shared/random/weighted-sampling/types"

function pick({ weights, roll }: PickParams): number {
	const total = weights.reduce((a, b) => a + b, 0)
	if (total === 0)
		return Math.min(weights.length - 1, Math.floor(roll * weights.length))
	let remaining = roll * total
	for (let index = 0; index < weights.length; index++) {
		remaining -= weights[index]
		if (remaining < 0) return index
	}
	return weights.length - 1
}

function weights({ counts, type }: WeightsParams): number[] {
	const totals = counts.reduce((sum, row) => sum + row[type], 0)
	const pooledTotal = counts.reduce(
		(sum, row) => sum + row.reduce((a, b) => a + b, 0),
		0,
	)
	return counts.map(
		(row) =>
			(row[type] + row.reduce((a, b) => a + b, 0) / pooledTotal) / (totals + 1),
	)
}

export const WEIGHTED_SAMPLING = { pick, weights }
