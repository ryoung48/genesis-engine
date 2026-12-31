import type { GridSpec } from "@/model/geography/terrain/local-terrain/lattice/types"
import type {
	Drainage,
	FloodParams,
	RimPoint,
	StepLengthsParams,
} from "@/model/geography/terrain/local-terrain/valleys/flood/types"
import { MinHeap } from "@/model/shared/min-heap"

const STEP_X = [1, -1, 0, 0, 1, 1, -1, -1]
const STEP_Y = [0, 0, 1, -1, 1, -1, 1, -1]
// Fall given to flat ground, in km per km, uneven so that streams on it do not run straight
const FLAT_FALL = 1e-4

// Length in km of each point's eight steps, which stay the same while the valleys are cut
function stepLengths({
	grid,
	metric,
	jitter,
}: StepLengthsParams): Float32Array {
	const { columns, rows } = grid
	const lengths = new Float32Array(8 * columns * rows)
	for (let y = 0; y < rows; y++)
		for (let x = 0; x < columns; x++) {
			const at = y * columns + x
			for (let side = 0; side < 8; side++) {
				const ox = x + STEP_X[side]
				const oy = y + STEP_Y[side]
				if (ox < 0 || oy < 0 || ox >= columns || oy >= rows) continue
				const other = oy * columns + ox
				const sx = STEP_X[side] + jitter.x[other] - jitter.x[at]
				const sy = STEP_Y[side] + jitter.y[other] - jitter.y[at]
				const across = metric.xx * sx + metric.xy * sy
				const up = metric.yy * sy
				lengths[8 * at + side] = Math.sqrt(across * across + up * up)
			}
		}
	return lengths
}

// Priority flood (Barnes, Lehman and Mulla 2014): water leaves every hollow over its lowest edge
function drain({
	heights,
	outlet,
	grid,
	lengths,
	jitter,
}: FloodParams): Drainage {
	const { columns, rows } = grid
	const count = columns * rows
	const order = new Int32Array(count)
	const receiver = new Int32Array(count)
	const reach = new Float32Array(count)
	const level = new Float32Array(count)
	const seen = new Uint8Array(count)
	const heap = new MinHeap(level)
	for (let at = 0; at < count; at++) {
		receiver[at] = at
		if (!outlet[at]) continue
		seen[at] = 1
		level[at] = heights[at]
		heap.push(at)
	}
	let reached = 0
	while (heap.size) {
		const at = heap.pop()
		order[reached++] = at
		const x = at % columns
		const y = (at / columns) | 0
		for (let side = 0; side < 8; side++) {
			const ox = x + STEP_X[side]
			const oy = y + STEP_Y[side]
			if (ox < 0 || oy < 0 || ox >= columns || oy >= rows) continue
			const other = oy * columns + ox
			if (seen[other]) continue
			seen[other] = 1
			const length = lengths[8 * at + side]
			receiver[other] = at
			reach[other] = length
			const uneven = 0.15 + Math.abs(jitter.x[other] + jitter.y[at])
			level[other] = Math.max(
				heights[other],
				level[at] + FLAT_FALL * uneven * length,
			)
			heap.push(other)
		}
	}
	for (let y = 0; y < rows; y++)
		for (let x = 0; x < columns; x++) {
			const at = y * columns + x
			if (outlet[at] || level[at] > heights[at]) continue
			let steepest = 0
			for (let side = 0; side < 8; side++) {
				const ox = x + STEP_X[side]
				const oy = y + STEP_Y[side]
				if (ox < 0 || oy < 0 || ox >= columns || oy >= rows) continue
				const other = oy * columns + ox
				const length = lengths[8 * at + side]
				const slope = (heights[at] - level[other]) / length
				if (slope <= steepest) continue
				steepest = slope
				receiver[at] = other
				reach[at] = length
			}
		}
	return { order, receiver, reach, reached }
}

// Outlets first, then every point after the one it drains to (Braun and Willett 2013)
function upstreamOrder(receiver: Int32Array): Int32Array {
	const count = receiver.length
	const starts = new Int32Array(count + 1)
	for (let at = 0; at < count; at++)
		if (receiver[at] !== at) starts[receiver[at] + 1]++
	for (let at = 0; at < count; at++) starts[at + 1] += starts[at]
	const next = starts.slice()
	const feeders = new Int32Array(count)
	for (let at = 0; at < count; at++)
		if (receiver[at] !== at) feeders[next[receiver[at]]++] = at
	const order = new Int32Array(count)
	let filled = 0
	for (let at = 0; at < count; at++)
		if (receiver[at] === at) order[filled++] = at
	for (let read = 0; read < filled; read++)
		for (let k = starts[order[read]]; k < starts[order[read] + 1]; k++)
			order[filled++] = feeders[k]
	return order
}

// Each point on a grid's rim with the point just inside it
function rim({ columns, rows }: GridSpec): RimPoint[] {
	const points: RimPoint[] = []
	for (let x = 0; x < columns; x++)
		points.push(
			{ at: x, inner: x + columns },
			{ at: (rows - 1) * columns + x, inner: (rows - 2) * columns + x },
		)
	for (let y = 1; y < rows - 1; y++)
		points.push(
			{ at: y * columns, inner: y * columns + 1 },
			{ at: y * columns + columns - 1, inner: y * columns + columns - 2 },
		)
	return points
}

export const FLOOD = { rim, stepLengths, drain, upstreamOrder }
