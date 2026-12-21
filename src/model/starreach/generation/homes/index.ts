import type {
	HomesParams,
	PickHomesParams,
} from "@/model/starreach/generation/homes/types"

function pick({
	order,
	positions,
	count,
	minSqDist,
}: PickHomesParams): number[] | null {
	const chosen: number[] = []
	for (const candidate of order) {
		const cx = positions.x[candidate]!
		const cy = positions.y[candidate]!
		let ok = true
		for (const h of chosen) {
			const dx = positions.x[h]! - cx
			const dy = positions.y[h]! - cy
			if (dx * dx + dy * dy < minSqDist) {
				ok = false
				break
			}
		}
		if (!ok) continue
		chosen.push(candidate)
		if (chosen.length === count) return chosen
	}
	return null
}

function select({ config, positions, rng }: HomesParams): Int32Array | null {
	const indices: number[] = []
	for (let i = 0; i < positions.x.length; i++) indices.push(i)
	const order = rng.shuffle(indices)
	const tiers = [config.spacing.idealSqDistBetween, config.spacing.minSqDistBetween]
	for (const minSqDist of tiers) {
		const homes = pick({ order, positions, count: config.count, minSqDist })
		if (homes) return Int32Array.from(homes)
	}
	return null
}

export const HOMES = { select }
