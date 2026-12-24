import type { IconLayoutParams } from "@/ui/genesis/renderer/terrain-icon-overlay/layout/types"

const LEVEL_RATIO = 0.84
const BUCKETS = 1 << 16

function bucket(x: number, y: number, z: number): number {
	return (
		(Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791)) &
		(BUCKETS - 1)
	)
}

/** Largest icon size at which each icon still fits; 0 when it never does. */
function largestFittingSize({
	positions,
	spacing,
	order,
	largest,
	smallest,
}: IconLayoutParams): Float32Array {
	const count = spacing.length
	const fits = new Float32Array(count)
	const widest = spacing.reduce((max, value) => Math.max(max, value), 0)
	const head = new Int32Array(BUCKETS)
	const next = new Int32Array(count)
	const blocker = new Int32Array(count).fill(-1)
	const placed: number[] = []
	let waiting = order
	for (
		let size = largest;
		size >= smallest && waiting.length > 0;
		size *= LEVEL_RATIO
	) {
		const cell = size * widest
		const at = (i: number, axis: number) =>
			Math.floor(positions[3 * i + axis] / cell)
		const insert = (i: number) => {
			const key = bucket(at(i, 0), at(i, 1), at(i, 2))
			next[i] = head[key]
			head[key] = i
		}
		const tooClose = (i: number, j: number) => {
			const clear = (size * (spacing[i] + spacing[j])) / 2
			const distance =
				(positions[3 * i] - positions[3 * j]) ** 2 +
				(positions[3 * i + 1] - positions[3 * j + 1]) ** 2 +
				(positions[3 * i + 2] - positions[3 * j + 2]) ** 2
			return distance < clear * clear
		}
		const blocked = (i: number) => {
			if (blocker[i] >= 0 && tooClose(i, blocker[i])) return true
			const x = at(i, 0)
			const y = at(i, 1)
			const z = at(i, 2)
			for (let dx = -1; dx <= 1; dx++)
				for (let dy = -1; dy <= 1; dy++)
					for (let dz = -1; dz <= 1; dz++)
						for (
							let j = head[bucket(x + dx, y + dy, z + dz)];
							j >= 0;
							j = next[j]
						)
							if (tooClose(i, j)) {
								blocker[i] = j
								return true
							}
			return false
		}
		head.fill(-1)
		for (const i of placed) insert(i)
		waiting = waiting.filter((i) => {
			if (blocked(i)) return true
			fits[i] = size
			placed.push(i)
			insert(i)
			return false
		})
	}
	return fits
}

export const ICON_LAYOUT = { largestFittingSize }
