import type {
	IconLayoutParams,
	IconLayoutStep,
} from "@/ui/genesis/renderer/terrain-icon-overlay/layout/types"

const LEVEL_RATIO = 0.8
const CLASS_STEP = 1.5
const BUCKETS = 1 << 20

function bucket(level: number, x: number, y: number, z: number): number {
	const mixed =
		Math.imul(x, 73856093) ^
		Math.imul(y, 19349663) ^
		Math.imul(z, 83492791) ^
		Math.imul(level, 50331653)
	return (mixed ^ (mixed >>> 15)) & (BUCKETS - 1)
}

/** Places the icons that fit at the largest size, then adds more at each smaller size. Placed icons never move. */
function* steps({
	positions,
	spacing,
	order,
	rank,
	largestConsidered,
	once,
	largest,
	smallest,
}: IconLayoutParams): Generator<IconLayoutStep> {
	const count = spacing.length
	const fits = new Float32Array(count)
	// One grid per spacing class, so tight forests never search dune-sized cells.
	const classOf = Int8Array.from(spacing, (value) =>
		Math.ceil(Math.log2(value) / CLASS_STEP),
	)
	const classes = [...new Set(classOf)]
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
		const insert = (i: number) => {
			const cell = size * 2 ** (CLASS_STEP * classOf[i])
			const key = bucket(
				classOf[i],
				Math.floor(positions[3 * i] / cell),
				Math.floor(positions[3 * i + 1] / cell),
				Math.floor(positions[3 * i + 2] / cell),
			)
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
			for (const level of classes) {
				const cell = size * 2 ** (CLASS_STEP * level)
				const reach = (size * spacing[i] + cell) / 2
				const from = (axis: number) =>
					Math.floor((positions[3 * i + axis] - reach) / cell)
				const to = (axis: number) =>
					Math.floor((positions[3 * i + axis] + reach) / cell)
				const toX = to(0)
				const toY = to(1)
				const toZ = to(2)
				const fromY = from(1)
				const fromZ = from(2)
				for (let x = from(0); x <= toX; x++)
					for (let y = fromY; y <= toY; y++)
						for (let z = fromZ; z <= toZ; z++)
							for (let j = head[bucket(level, x, y, z)]; j >= 0; j = next[j])
								if (rank[j] >= rank[i] && tooClose(i, j)) {
									blocker[i] = j
									return true
								}
			}
			return false
		}
		head.fill(-1)
		for (const i of placed) insert(i)
		waiting = waiting.filter((i) => {
			if (size > largestConsidered[i]) return true
			if (blocked(i)) return !once[i]
			fits[i] = size
			placed.push(i)
			insert(i)
			return false
		})
		yield { fits, nextSize: size * LEVEL_RATIO }
	}
}

export const ICON_LAYOUT = { steps }
