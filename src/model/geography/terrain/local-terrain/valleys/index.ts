import { GROUND } from "@/model/geography/terrain/local-terrain/ground"
import { LANDMARKS } from "@/model/geography/terrain/local-terrain/landmarks"
import { LATTICE } from "@/model/geography/terrain/local-terrain/lattice"
import { FLOOD } from "@/model/geography/terrain/local-terrain/valleys/flood"
import type {
	BlurParams,
	CarveParams,
	FinishParams,
	GatherParams,
	GroundSampler,
	LiftParams,
	LowerBedsParams,
	ResampleParams,
	ValleyFields,
} from "@/model/geography/terrain/local-terrain/valleys/types"
import { WATERWAYS } from "@/model/geography/terrain/local-terrain/waterways"

// Slope of a stream falls with the 0.45 power of the ground it drains (Whipple and Tucker 1999)
const CONCAVITY = 0.45
const ERODE = 1.6
// Ground that feeds the smallest stream, in km2
const HILLSLOPE_KM2 = 0.35
// Loose rock lies no steeper than about 37 degrees, and the slopes of a gentle country are gentler
const STEEPEST = { most: 0.75, least: 0.03, perSteepness: 5 }
const CREEP = 0.1
const LEAST_FALL_KM = 1e-6
// Mean height over about this distance is held to the globe's
const HOLD_KM = 11
// The lift that holds it, against the lift that keeps the valleys as steep as they are
const HOLD = { now: 0.12, lasting: 0.2, least: -0.92, most: 3, spare: 0.05 }
// The sea stood lower while valleys were cut, so on a steep coast they drown into inlets
const DROWNED = { least: 0.004, more: 0.05, steepness: 0.12 }
const BED_DEPTH_KM = 0.003
const LAKE_DEPTH_KM = { shore: 0.004, deep: 0.12 }

// Land is never lower than this, so a river's bed near its mouth doesn't let the sea in
const SHORE_KM = 0.0012
const FLOOD_PLAIN = { widths: 5, gorge: 0.4, steepness: 0.05 }
const BANK_KM = { foot: 0.002, rise: 0.004 }
const PEAK = { over: 1.08, knee: 0.75 }

function resample({
	values,
	columns,
	rows,
	factor,
	grid,
	jitter,
}: ResampleParams): Float32Array {
	const out = new Float32Array(grid.columns * grid.rows)
	for (let y = 0; y < grid.rows; y++)
		for (let x = 0; x < grid.columns; x++) {
			const at = y * grid.columns + x
			const v = Math.max(
				0,
				Math.min(rows - 1.0001, (y + (jitter ? jitter.y[at] : 0)) / factor),
			)
			const u = Math.max(
				0,
				Math.min(columns - 1.0001, (x + (jitter ? jitter.x[at] : 0)) / factor),
			)
			const x0 = Math.floor(u)
			const y0 = Math.floor(v)
			const fx = u - x0
			const fy = v - y0
			const k = y0 * columns + x0
			out[at] =
				(values[k] * (1 - fx) + values[k + 1] * fx) * (1 - fy) +
				(values[k + columns] * (1 - fx) + values[k + columns + 1] * fx) * fy
		}
	return out
}

const groundOn =
	({ ground, grid, jitter }: GroundSampler) =>
	(values: Float32Array) =>
		resample({
			values,
			columns: ground.grid.columns,
			rows: ground.grid.rows,
			factor: ground.step / grid.stride,
			grid,
			jitter,
		})

// Scattered points back onto the even grid
function gather({ heights, jitter, grid }: GatherParams): Float32Array {
	const { columns, rows } = grid
	const out = new Float32Array(columns * rows)
	const reach2 = 2.25
	for (let y = 0; y < rows; y++)
		for (let x = 0; x < columns; x++) {
			let sum = 0
			let total = 0
			for (let j = Math.max(0, y - 1); j <= Math.min(rows - 1, y + 1); j++)
				for (
					let i = Math.max(0, x - 1);
					i <= Math.min(columns - 1, x + 1);
					i++
				) {
					const at = j * columns + i
					const dx = i + jitter.x[at] - x
					const dy = j + jitter.y[at] - y
					const distance2 = dx * dx + dy * dy
					const t = 1 - distance2 / reach2
					if (t <= 0) continue
					const share = (t * t) / (distance2 + 0.12)
					sum += share * heights[at]
					total += share
				}
			out[y * columns + x] = sum / total
		}
	return out
}

function blur({ values, columns, rows, radius }: BlurParams): Float32Array {
	let from = values
	for (let pass = 0; pass < 2; pass++) {
		for (const [step, length, lines, lineStep] of [
			[1, columns, rows, columns],
			[columns, rows, columns, 1],
		]) {
			const to = new Float32Array(columns * rows)
			for (let line = 0; line < lines; line++) {
				const start = line * lineStep
				let sum = 0
				let held = 0
				for (let k = 0; k < Math.min(radius, length); k++) {
					sum += from[start + k * step]
					held++
				}
				for (let k = 0; k < length; k++) {
					if (k + radius < length) {
						sum += from[start + (k + radius) * step]
						held++
					}
					if (k - radius - 1 >= 0) {
						sum -= from[start + (k - radius - 1) * step]
						held--
					}
					to[start + k * step] = sum / held
				}
			}
			from = to
		}
	}
	return from
}

// A river leaves its last cell well above the sea. Its bed comes down to the water by the time it meets the shore
function lowerBeds({ bedKm, targetKm, inland }: LowerBedsParams): void {
	for (let at = 0; at < bedKm.length; at++) {
		const t = Math.min(1, Math.max(0, (inland[at] - 0.15) / 0.45))
		if (t >= 1) continue
		const low = Math.min(bedKm[at], Math.max(0, targetKm[at] * 0.45))
		bedKm[at] = low + (bedKm[at] - low) * t * t * (3 - 2 * t)
	}
}

// Valleys cut by running water, from coarse to fine. A window reads nothing but the survey and the wider valleys under
// it, so it comes out the same whoever asks for it
function carve({
	cells,
	noise,
	lattice,
	courses,
	seed,
	window,
	stages,
	start,
}: CarveParams): ValleyFields {
	const ground = GROUND.shape({ cells, noise, lattice, window })
	let done: ValleyFields | null = start
	let push: Float32Array = start ? start.push : new Float32Array(0)
	for (const { stride, rounds, bumps } of stages) {
		const grid = {
			...window,
			columns: Math.floor(((window.columns - 1) * window.stride) / stride) + 1,
			rows: Math.floor(((window.rows - 1) * window.stride) / stride) + 1,
			stride,
		}
		const { columns, rows } = grid
		const count = columns * rows
		const metric = LATTICE.metricOf({ spec: lattice, grid })
		const jitter = LATTICE.scatter({ seed, grid })
		const points = LATTICE.pointsOf({ spec: lattice, grid, jitter })
		const on = groundOn({ ground, grid, jitter })
		const targetKm = on(ground.targetKm)
		const steepness = on(ground.steepness)
		const lake = on(ground.lake)
		const lakeKm = on(ground.lakeKm)
		const from = done
		const lift = ({ values, jitter }: LiftParams) =>
			from
				? resample({
						values,
						columns: from.grid.columns,
						rows: from.grid.rows,
						factor: from.grid.stride / stride,
						grid,
						jitter,
					})
				: values
		const heights = from
			? lift({ values: from.heights, jitter })
			: targetKm.slice()
		const inflow = start ? lift({ values: from!.drainage, jitter: null }) : null
		push = from ? lift({ values: push, jitter: null }) : new Float32Array(count)
		const f = lattice.radiusKm / bumps.lengthKm
		for (let at = 0; at < count; at++) {
			const x = points[3 * at] * f
			const y = points[3 * at + 1] * f
			const z = points[3 * at + 2] * f
			heights[at] +=
				bumps.height *
				steepness[at] *
				(0.7 * noise.shape.noise3D(x, y, z) +
					0.45 * noise.coast.noise3D(x * 2.2, y * 2.2, z * 2.2))
		}
		const channels = WATERWAYS.channels({
			context: courses,
			grid,
			points,
			reachOf: () => 1.3 * metric.spacingKm,
		})
		lowerBeds({ bedKm: channels.bedKm, targetKm, inland: on(ground.inland) })
		const outlet = new Uint8Array(count)
		const held = new Uint8Array(count)
		const entering = new Float32Array(count)
		for (let at = 0; at < count; at++) {
			const sea = -(
				DROWNED.least +
				DROWNED.more * Math.min(1, steepness[at] / DROWNED.steepness)
			)
			if (targetKm[at] < sea) heights[at] = targetKm[at]
			else if (lake[at] > 0)
				heights[at] =
					lakeKm[at] -
					LAKE_DEPTH_KM.shore -
					LAKE_DEPTH_KM.deep * Math.min(1, lake[at])
			else if (channels.gapKm[at] < 0.75 * metric.spacingKm)
				heights[at] =
					Math.max(channels.bedKm[at], Math.min(targetKm[at], 0)) - BED_DEPTH_KM
			else continue
			outlet[at] = 1
		}
		// The rim keeps the height the wider valleys gave it, and passes on the water that crosses it
		for (const { at, inner } of FLOOD.rim(grid)) {
			if (outlet[at]) continue
			if (inflow && heights[inner] < heights[at]) {
				held[at] = 1
				entering[at] = Math.exp(inflow[at])
			} else outlet[at] = 1
		}
		const radius = Math.max(2, Math.round(HOLD_KM / metric.spacingKm))
		const wanted =
			stride > 2 ? blur({ values: targetKm, columns, rows, radius }) : null
		const drained = new Float32Array(count)
		const steepest = steepness.map((slope) =>
			Math.min(STEEPEST.most, STEEPEST.least + STEEPEST.perSteepness * slope),
		)
		const lengths = FLOOD.stepLengths({ grid, metric, jitter })
		for (let round = 0; round < rounds; round++) {
			const { order, receiver, reach, reached } = FLOOD.drain({
				heights,
				outlet,
				grid,
				lengths,
				jitter,
			})
			drained.fill(metric.cellKm2)
			for (let k = reached - 1; k >= 0; k--) {
				const at = order[k]
				if (entering[at] > drained[at]) drained[at] = entering[at]
				if (receiver[at] !== at) drained[receiver[at]] += drained[at]
			}
			if (wanted && round % 2 === 0) {
				const mean = blur({ values: heights, columns, rows, radius })
				for (let at = 0; at < count; at++) {
					const short = wanted[at] - mean[at]
					const usual = ERODE * steepness[at]
					push[at] = Math.max(
						HOLD.least * usual,
						Math.min(
							HOLD.most * usual + HOLD.spare,
							push[at] + HOLD.lasting * short,
						),
					)
					if (!outlet[at] && !held[at]) heights[at] += HOLD.now * short
				}
			}
			for (const at of FLOOD.upstreamOrder(receiver)) {
				if (outlet[at] || held[at]) continue
				const to = receiver[at]
				const length = Math.max(0.35 * metric.spacingKm, reach[at])
				const cut =
					(ERODE * Math.max(drained[at], HILLSLOPE_KM2) ** CONCAVITY) / length
				const height =
					(heights[at] + ERODE * steepness[at] + push[at] + cut * heights[to]) /
					(1 + cut)
				heights[at] = Math.max(
					heights[to] + LEAST_FALL_KM,
					Math.min(heights[to] + steepest[at] * length, height),
				)
			}
			const before = heights.slice()
			for (let y = 1; y < rows - 1; y++)
				for (let x = 1; x < columns - 1; x++) {
					const at = y * columns + x
					if (outlet[at] || held[at]) continue
					const east = before[at + 1]
					const west = before[at - 1]
					const north = before[at + columns]
					const south = before[at - columns]
					const crept =
						before[at] +
						CREEP * ((east + west + north + south) / 4 - before[at])
					// Loose rock slides to every side, not only to the stream, so a ridge never ends in a wall
					heights[at] = Math.min(
						crept,
						east + steepest[at] * lengths[8 * at],
						west + steepest[at] * lengths[8 * at + 1],
						north + steepest[at] * lengths[8 * at + 2],
						south + steepest[at] * lengths[8 * at + 3],
					)
				}
		}
		done = {
			grid,
			heights: gather({ heights, jitter, grid }),
			drainage: drained.map(Math.log),
			push,
		}
	}
	return done!
}

// Valley floors, river beds and the world's greatest height. Reads one point at a time, so it leaves no seam
function finish({
	cells,
	noise,
	lattice,
	courses,
	grid,
	heights,
	topKm,
}: FinishParams) {
	const ground = GROUND.shape({ cells, noise, lattice, window: grid })
	const on = groundOn({ ground, grid, jitter: null })
	const targetKm = on(ground.targetKm)
	const steepness = on(ground.steepness)
	const points = LATTICE.pointsOf({ spec: lattice, grid, jitter: null })
	const channels = WATERWAYS.channels({
		context: courses,
		grid,
		points,
		reachOf: (widthKm) => 6 * widthKm + 0.5,
	})
	lowerBeds({ bedKm: channels.bedKm, targetKm, inland: on(ground.inland) })
	LANDMARKS.finish({
		marks: LANDMARKS.near({
			marks: cells.marks,
			...LATTICE.boundsOf({ spec: lattice, grid }),
			radiusKm: lattice.radiusKm,
		}),
		noise,
		radiusKm: lattice.radiusKm,
		points,
		heights,
		targetKm,
		gapKm: channels.gapKm,
	})
	const top = topKm * PEAK.over
	const knee = PEAK.knee * top
	for (let at = 0; at < heights.length; at++) {
		const gap = channels.gapKm[at]
		if (gap < 1e8) {
			const width = channels.widthKm[at]
			const flat = 1 / (1 + (steepness[at] / FLOOD_PLAIN.steepness) ** 2)
			const plain = width * (FLOOD_PLAIN.gorge + FLOOD_PLAIN.widths * flat)
			const t = Math.min(
				1,
				Math.max(0, (gap - 0.5 * plain) / (1.1 * plain + 0.4)),
			)
			const floor =
				Math.max(channels.bedKm[at], targetKm[at] < 0 ? targetKm[at] : 0.001) +
				BANK_KM.foot +
				BANK_KM.rise * Math.min(1, Math.max(0, gap) / (width + 0.2))
			if (heights[at] > floor)
				heights[at] = floor + (heights[at] - floor) * t * t * (3 - 2 * t)
		}
		if (targetKm[at] > 0 && heights[at] < 0.004) {
			const steep = Math.min(1, steepness[at] / 0.05)
			heights[at] = Math.max(
				heights[at],
				SHORE_KM,
				(0.0027 + 0.3 * Math.min(targetKm[at], 0.01)) * (1 - steep) +
					heights[at] * steep,
			)
		}
		if (heights[at] > knee)
			heights[at] =
				knee +
				(top - knee) * (1 - Math.exp((knee - heights[at]) / (top - knee)))
	}
	return { ground, channels, targetKm }
}

export const VALLEYS = { carve, finish }
