import type {
	BinsNearParams,
	BinsParams,
	FindParams,
	SpatialBins,
} from "@/model/geography/terrain/local-terrain/spatial-bins/types"
import type { Vec3 } from "@/model/shared/math/vec3/types"

const PER_UNIT = 48
const SIDE = 128
const binOf = (value: number) => Math.floor((value + 1.1) * PER_UNIT)
const keyOf = ([x, y, z]: Vec3) => (x * SIDE + y) * SIDE + z

function build({ points, itemOf }: BinsParams): SpatialBins {
	const count = points.length / 3
	const keyAt = new Int32Array(count)
	for (let at = 0; at < count; at++)
		keyAt[at] = keyOf([
			binOf(points[3 * at]),
			binOf(points[3 * at + 1]),
			binOf(points[3 * at + 2]),
		])
	const order = Int32Array.from(keyAt.keys()).sort(
		(a, b) => keyAt[a] - keyAt[b] || a - b,
	)
	const keys: number[] = []
	const starts: number[] = []
	const items: number[] = []
	let last = -1
	for (const at of order) {
		const item = itemOf(at)
		if (keyAt[at] !== last) {
			last = keyAt[at]
			keys.push(last)
			starts.push(items.length)
		} else if (items[items.length - 1] === item) continue
		items.push(item)
	}
	starts.push(items.length)
	return {
		keys: Int32Array.from(keys),
		starts: Int32Array.from(starts),
		items: Int32Array.from(items),
	}
}

function find({ keys, key }: FindParams): number {
	let low = 0
	let high = keys.length - 1
	while (low <= high) {
		const middle = (low + high) >> 1
		if (keys[middle] === key) return middle
		if (keys[middle] < key) low = middle + 1
		else high = middle - 1
	}
	return -1
}

// Everything binned within reach of a point, and some beyond it, each item once and in ascending order
function near({ bins, center, reach }: BinsNearParams): number[] {
	const found = new Set<number>()
	const [x0, y0, z0] = center.map((value) => binOf(value - reach))
	const [x1, y1, z1] = center.map((value) => binOf(value + reach))
	for (let x = x0; x <= x1; x++)
		for (let y = y0; y <= y1; y++)
			for (let z = z0; z <= z1; z++) {
				const at = find({ keys: bins.keys, key: keyOf([x, y, z]) })
				if (at < 0) continue
				for (let k = bins.starts[at]; k < bins.starts[at + 1]; k++)
					found.add(bins.items[k])
			}
	return [...found].sort((a, b) => a - b)
}

export const SPATIAL_BINS = { build, near }
