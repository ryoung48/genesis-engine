import { LATTICE } from "@/model/geography/terrain/local-terrain/lattice"
import type {
	CourseLinesParams,
	SmoothLineParams,
	StreamsParams,
} from "@/model/geography/terrain/local-terrain/streams/types"
import type { LocalStream } from "@/model/geography/terrain/local-terrain/types"
import { FLOOD } from "@/model/geography/terrain/local-terrain/valleys/flood"
import { MEANDERS } from "@/model/geography/terrain/local-terrain/waterways/meanders"

// A stream shows from this discharge, in m3/s, about 4 m wide
const LEAST_FLOW = 0.3
const LEAST_KM2 = 3
// In dry country a valley this large still has a bed, with next to no water in it
const DRY_KM2 = 9
const SHORTEST = 4
const TRICKLE = 0.001
const PASSES = 2
// On level ground a stream strays this far from the straightest way down, in points, in waves this many points long
const WINDING = { most: 2.2, wave: 5, steepness: 0.004 }

// Corners cut twice (Chaikin 1974), so a stream does not turn in eighths of a circle
function smoothLine({ x, y, widths }: SmoothLineParams): LocalStream {
	let line = { x, y, widths }
	for (let pass = 0; pass < PASSES; pass++) {
		const next: SmoothLineParams = {
			x: [line.x[0]],
			y: [line.y[0]],
			widths: [line.widths[0]],
		}
		const last = line.x.length - 1
		for (let at = 0; at < last; at++)
			for (const t of [0.25, 0.75]) {
				next.x.push(line.x[at] + (line.x[at + 1] - line.x[at]) * t)
				next.y.push(line.y[at] + (line.y[at + 1] - line.y[at]) * t)
				next.widths.push(
					line.widths[at] + (line.widths[at + 1] - line.widths[at]) * t,
				)
			}
		next.x.push(line.x[last])
		next.y.push(line.y[last])
		next.widths.push(line.widths[last])
		line = next
	}
	const points = new Float32Array(2 * line.x.length)
	line.x.forEach((value, at) => {
		points[2 * at] = value
		points[2 * at + 1] = line.y[at]
	})
	return { points, widths: Float32Array.from(line.widths) }
}

// Streams along the floors of the local valleys, from the way the finished ground drains
function trace({
	seed,
	lattice,
	grid,
	heights,
	drainage,
	targetKm,
	ground,
	channels,
	noise,
}: StreamsParams): LocalStream[] {
	const { columns, rows } = grid
	const count = columns * rows
	const metric = LATTICE.metricOf({ spec: lattice, grid })
	const jitter = LATTICE.scatter({ seed, grid })
	const factor = grid.stride / ground.step
	const cellOf = (at: number) =>
		Math.round(((at / columns) | 0) * factor) * ground.grid.columns +
		Math.round((at % columns) * factor)
	const steepnessAt = (at: number) => ground.steepness[cellOf(at)]
	const water = new Uint8Array(count)
	for (let at = 0; at < count; at++)
		if (
			targetKm[at] < 0 ||
			heights[at] <= 0 ||
			channels.gapKm[at] < 0.5 * metric.spacingKm ||
			ground.lake[cellOf(at)] > 0
		)
			water[at] = 1
	const outlet = water.slice()
	const entering = new Float32Array(count)
	for (const { at, inner } of FLOOD.rim(grid))
		if (heights[inner] < heights[at]) entering[at] = Math.exp(drainage[at])
		else outlet[at] = 1
	const { order, receiver, reached } = FLOOD.drain({
		heights,
		outlet,
		grid,
		lengths: FLOOD.stepLengths({ grid, metric, jitter }),
		jitter,
	})
	const flow = new Float32Array(count)
	const drained = new Float32Array(count).fill(metric.cellKm2)
	const main = new Int32Array(count).fill(-1)
	for (let k = reached - 1; k >= 0; k--) {
		const at = order[k]
		const to = receiver[at]
		drained[at] = Math.max(drained[at], entering[at])
		if (water[at]) continue
		const discharge = drained[at] * ground.runoff[cellOf(at)]
		if (
			drained[at] >= DRY_KM2 ||
			(discharge >= LEAST_FLOW && drained[at] >= LEAST_KM2)
		)
			flow[at] = Math.max(flow[at], discharge, TRICKLE)
		if (to === at) continue
		drained[to] += drained[at]
		if (!flow[at]) continue
		// A stream that reaches drier ground goes on
		if (!water[to]) flow[to] = Math.max(flow[to], flow[at])
		if (main[to] < 0 || flow[at] > flow[main[to]]) main[to] = at
	}
	const streams: LocalStream[] = []
	for (let head = 0; head < count; head++) {
		if (!flow[head] || main[head] >= 0) continue
		const x: number[] = []
		const y: number[] = []
		const widths: number[] = []
		let at = head
		let joined = false
		for (;;) {
			const column = at % columns
			const row = (at / columns) | 0
			const stray = WINDING.most / (1 + steepnessAt(at) / WINDING.steepness)
			const wind = (channel: number) =>
				stray *
				noise.noise3D(
					(grid.i + column) / WINDING.wave,
					(grid.j + row) / WINDING.wave,
					channel,
				)
			x.push(column + jitter.x[at] + wind(0))
			y.push(row + jitter.y[at] + wind(50))
			widths.push(MEANDERS.widthKm(flow[at] || flow[head]))
			const to = receiver[at]
			if (joined || to === at) break
			joined = water[to] > 0 || main[to] !== at
			at = to
		}
		if (x.length >= SHORTEST) streams.push(smoothLine({ x, y, widths }))
	}
	return streams
}

// The rivers that cross an area, in its own coordinates
function courseLines({
	grid,
	runs,
	placeOf,
}: CourseLinesParams): LocalStream[] {
	const lines: LocalStream[] = []
	for (let k = 0; k < runs.length; k++) {
		const [course, from] = runs[k]
		let to = runs[k][2]
		while (
			k + 1 < runs.length &&
			runs[k + 1][0] === course &&
			runs[k + 1][1] === to
		)
			to = runs[++k][2]
		const points = new Float32Array(2 * (to - from + 1))
		for (let at = from; at <= to; at++) {
			const { i, j } = placeOf(course.xyz.subarray(3 * at, 3 * at + 3))
			points[2 * (at - from)] = (i - grid.i) / grid.stride
			points[2 * (at - from) + 1] = (j - grid.j) / grid.stride
		}
		lines.push({ points, widths: course.widthKm.slice(from, to + 1) })
	}
	return lines
}

export const STREAMS = { trace, courseLines }
