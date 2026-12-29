import { GROUND } from "@/model/geography/terrain/local-terrain/ground"
import { LATTICE } from "@/model/geography/terrain/local-terrain/lattice"
import { SPATIAL_BINS } from "@/model/geography/terrain/local-terrain/spatial-bins"
import { MEANDERS } from "@/model/geography/terrain/local-terrain/waterways/meanders"
import type {
	BedParams,
	Channels,
	ChannelsParams,
	CourseParams,
	CoursePoint,
	DistanceParams,
	JoinParams,
	MeetingParams,
	ReachesParams,
	RiverCourse,
	RiverLine,
	RiverPoint,
	SettleBedsParams,
	SmallRiversParams,
	ValleyBendParams,
	Waterways,
	WaterwaysParams,
} from "@/model/geography/terrain/local-terrain/waterways/types"
import { VEC3 } from "@/model/shared/math/vec3"
import type { Vec3, Vec3Pair } from "@/model/shared/math/vec3/types"

// The least river taken from the globe's drainage, in m3/s. Smaller streams come from the local valleys
const LEAST_FLOW = 40
const LEAST_FALL_KM = 0.0005
const BED_WINDOW = 8
const SMOOTHING_PASSES = 4
// Joins farther than this are not joins
const JOIN_KM = 16
const DENSE_KM = 0.8
// Two bent courses this close have met
const TOUCH_KM = 0.2
// Bends of a valley longer than its river's own meanders, by position, so rivers near each other bend alike
const VALLEY_BENDS = [
	{ lengthKm: 26, reachKm: 2.6 },
	{ lengthKm: 8.5, reachKm: 0.95 },
]
const RUN = 32
// A river swells from a brook, or from what other rivers bring it, to its full flow over this distance
const SOURCE = { km: 28, share: 0.004 }
// Points of a middle line between two looks at the ground, about 4 km, and the looks eased together
const SETTLE_STEP = 5
const SETTLE_WINDOW = 2
// Widest a river can stray from its middle line, in km, when looking for rivers near a window
const STRAY_KM = 24

const distance2 = ({ xyz, at, point }: DistanceParams) =>
	(xyz[3 * at] - point[0]) ** 2 +
	(xyz[3 * at + 1] - point[1]) ** 2 +
	(xyz[3 * at + 2] - point[2]) ** 2

const apart = ({ a, b }: Vec3Pair) =>
	Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])

// Valley floors that never rise downstream
function bedsOf({ world, cells }: BedParams): Float32Array {
	const { drainTarget } = world.rivers
	const count = world.mesh.numRegions
	const beds = new Float32Array(count)
	const starts = new Int32Array(count + 1)
	for (const target of drainTarget) if (target >= 0) starts[target + 1]++
	for (let cell = 0; cell < count; cell++) starts[cell + 1] += starts[cell]
	const next = starts.slice()
	const feeders = new Int32Array(starts[count])
	for (let cell = 0; cell < count; cell++)
		if (drainTarget[cell] >= 0) feeders[next[drainTarget[cell]]++] = cell
	const stack: number[] = []
	const placed = new Uint8Array(count)
	const floorOf = (cell: number) =>
		Math.max(
			0,
			world.elevation_km[cell] - GROUND.floorShare * cells.reliefKm[cell],
		)
	for (let cell = 0; cell < count; cell++) {
		const kind = cells.water[cell]
		if (drainTarget[cell] >= 0 && kind === GROUND.water.none) continue
		beds[cell] =
			kind === GROUND.water.sea
				? 0
				: kind === GROUND.water.lake
					? cells.lakeKm[cell]
					: floorOf(cell)
		placed[cell] = 1
		stack.push(cell)
	}
	while (stack.length) {
		const cell = stack.pop()!
		for (let i = starts[cell]; i < starts[cell + 1]; i++) {
			const feeder = feeders[i]
			if (placed[feeder]) continue
			placed[feeder] = 1
			beds[feeder] = Math.max(beds[cell] + LEAST_FALL_KM, floorOf(feeder))
			stack.push(feeder)
		}
	}
	return beds
}

// Bed heights along a river that only fall, eased so that no cell shows as a step
function fallingBeds(beds: number[]): number[] {
	let lowest = Number.POSITIVE_INFINITY
	const falling = beds.map((bed) => {
		lowest = Math.min(lowest, bed)
		return lowest
	})
	return falling.map((_, at) => {
		const from = Math.max(0, at - BED_WINDOW)
		const to = Math.min(falling.length - 1, at + BED_WINDOW)
		let sum = 0
		for (let k = from; k <= to; k++) sum += falling[k]
		return sum / (to - from + 1)
	})
}

// Rivers too small for the globe to draw, each followed from its head to the larger river, lake or sea it ends in
function smallRivers({ world, cells, beds }: SmallRiversParams): RiverLine[] {
	const { flow, drawn, drainTarget } = world.rivers
	const count = world.mesh.numRegions
	const small = (cell: number) =>
		flow[cell] >= LEAST_FLOW &&
		!drawn[cell] &&
		cells.water[cell] === GROUND.water.none &&
		drainTarget[cell] >= 0
	const main = new Int32Array(count).fill(-1)
	for (let cell = 0; cell < count; cell++) {
		if (!small(cell)) continue
		const target = drainTarget[cell]
		if (small(target) && (main[target] < 0 || flow[cell] > flow[main[target]]))
			main[target] = cell
	}
	const lines: RiverLine[] = []
	for (let head = 0; head < count; head++) {
		if (!small(head) || main[head] >= 0) continue
		const regions = [head]
		let cell = head
		while (small(cell)) {
			const target = drainTarget[cell]
			regions.push(target)
			if (!small(target) || main[target] !== cell) break
			cell = target
		}
		let points = regions.map((region) =>
			VEC3.at({ xyz: cells.xyz, cell: region }),
		)
		for (let pass = 0; pass < SMOOTHING_PASSES; pass++)
			points = points.map((point, at) => {
				if (at === 0 || at === points.length - 1) return point
				const [a, b] = [points[at - 1], points[at + 1]]
				return VEC3.unit([
					point[0] / 2 + (a[0] + b[0]) / 4,
					point[1] / 2 + (a[1] + b[1]) / 4,
					point[2] / 2 + (a[2] + b[2]) / 4,
				])
			})
		const flows = regions.map((region) => flow[region])
		// The last cell carries the flow of the river it belongs to
		flows[flows.length - 1] = flows[flows.length - 2]
		lines.push({
			points,
			flows,
			regions,
			beds: regions.map((region) => beds[region]),
		})
	}
	return lines
}

function joinOf({ lines, index, byRegion, world }: JoinParams): number {
	const { points, flows, regions } = lines[index]
	const end = points[points.length - 1]
	const from = points[Math.max(0, points.length - 3)]
	const last = regions[regions.length - 1]
	const flow = flows[flows.length - 1]
	let best = -1
	let shortest = Number.POSITIVE_INFINITY
	for (const region of [last, world.rivers.drainTarget[last]])
		for (const { line, at } of byRegion.get(region) ?? []) {
			if (line === index || lines[line].flows[at] < flow * 0.8) continue
			const other = lines[line].points[at]
			const gap = apart({ a: other, b: end })
			// Rather a point ahead of the river than one it has already passed
			const detour = gap + 0.3 * apart({ a: other, b: from })
			if (gap >= JOIN_KM / world.params.planetRadiusKm || detour >= shortest)
				continue
			shortest = detour
			best = line
		}
	return best
}

function build({ world, cells, rivers }: WaterwaysParams): Waterways {
	const beds = bedsOf({ world, cells })
	const lines: RiverLine[] = [
		...rivers.map(({ points, flows, regions }) => ({
			points,
			flows,
			regions,
			beds: fallingBeds(regions.map((region) => beds[region])),
		})),
		...smallRivers({ world, cells, beds }),
	]
	const byRegion = new Map<number, RiverPoint[]>()
	lines.forEach((line, index) => {
		line.regions.forEach((region, at) => {
			const list = byRegion.get(region)
			if (list) list.push({ line: index, at })
			else byRegion.set(region, [{ line: index, at }])
		})
	})
	const arriving = new Map<number, number>()
	for (const { regions, flows } of lines) {
		const last = regions[regions.length - 1]
		const flow = flows[flows.length - 1]
		arriving.set(last, (arriving.get(last) ?? 0) + flow)
	}
	const starts = new Int32Array(lines.length + 1)
	lines.forEach((line, index) => {
		starts[index + 1] = starts[index] + line.points.length
	})
	const total = starts[lines.length]
	const xyz = new Float32Array(3 * total)
	const lineAt = new Int32Array(total)
	lines.forEach((line, index) => {
		line.points.forEach((point, at) => {
			xyz.set(point, 3 * (starts[index] + at))
			lineAt[starts[index] + at] = index
		})
	})
	return {
		starts,
		xyz,
		flows: Float32Array.from(lines.flatMap((line) => line.flows)),
		bedKm: Float32Array.from(lines.flatMap((line) => line.beds)),
		joins: Int32Array.from(lines, (_, index) =>
			joinOf({ lines, index, byRegion, world }),
		),
		firstShare: Float32Array.from(lines, ({ regions, flows }) =>
			Math.min(
				1,
				Math.max(SOURCE.share, (arriving.get(regions[0]) ?? 0) / flows[0]),
			),
		),
		bins: SPATIAL_BINS.build({ points: xyz, itemOf: (at) => lineAt[at] }),
	}
}

function valleyBend({ context, point }: ValleyBendParams): Vec3 {
	const { noise, lattice } = context
	const by: Vec3 = [0, 0, 0]
	for (const { lengthKm, reachKm } of VALLEY_BENDS) {
		const f = lattice.radiusKm / lengthKm
		for (let axis = 0; axis < 3; axis++)
			by[axis] +=
				(reachKm / lattice.radiusKm) *
				noise.shape.noise3D(
					point[0] * f + axis * 31.7,
					point[1] * f + lengthKm,
					point[2] * f,
				)
	}
	const lift = VEC3.dot({ a: by, b: point })
	return VEC3.unit([
		point[0] + by[0] - lift * point[0],
		point[1] + by[1] - lift * point[1],
		point[2] + by[2] - lift * point[2],
	])
}

// A river runs on its valley's floor, never above the ground beside it, and never uphill
function settleBeds({ context, points, beds }: SettleBedsParams): void {
	const { cells, noise } = context
	const count = beds.length
	const ground: number[] = []
	for (let at = 0; at < count + SETTLE_STEP - 1; at += SETTLE_STEP) {
		const k = 3 * Math.min(at, count - 1)
		const point: Vec3 = [points[k], points[k + 1], points[k + 2]]
		ground.push(GROUND.floorAt({ cells, noise, point }))
	}
	const eased = ground.map((_, at) => {
		const from = Math.max(0, at - SETTLE_WINDOW)
		const beside = ground.slice(from, at + SETTLE_WINDOW + 1)
		return beside.reduce((sum, height) => sum + height, 0) / beside.length
	})
	let lowest = Number.POSITIVE_INFINITY
	for (let at = 0; at < count; at++) {
		const k = Math.floor(at / SETTLE_STEP)
		const t = at / SETTLE_STEP - k
		const next = eased[Math.min(eased.length - 1, k + 1)]
		const floor = eased[k] + (next - eased[k]) * t
		lowest = Math.min(lowest, beds[at], floor)
		beds[at] = lowest
	}
}

// The first point of a river's lower half that touches the river it ends in, or -1
function firstMeeting({ points, downstream, reach }: MeetingParams): number {
	const count = points.length / 3
	const { runs, xyz } = downstream
	for (let at = Math.max(1, count >> 1); at < count; at++) {
		const point = [points[3 * at], points[3 * at + 1], points[3 * at + 2]]
		for (let run = 0; 4 * run < runs.length; run++) {
			const middle = runs.subarray(4 * run, 4 * run + 3)
			if (
				Math.sqrt(distance2({ xyz: middle, at: 0, point })) >
				runs[4 * run + 3] + reach
			)
				continue
			const to = Math.min(xyz.length / 3 - 1, (run + 1) * RUN)
			for (let k = run * RUN; k <= to; k++)
				if (distance2({ xyz, at: k, point }) < reach * reach) return at
		}
	}
	return -1
}

function runsOf(xyz: Float64Array): Float32Array {
	const segments = xyz.length / 3 - 1
	const runs = new Float32Array(4 * Math.ceil(segments / RUN))
	for (let run = 0; 4 * run < runs.length; run++) {
		const from = run * RUN
		const to = Math.min(segments, from + RUN)
		const middle = (from + to) >> 1
		const center = [xyz[3 * middle], xyz[3 * middle + 1], xyz[3 * middle + 2]]
		let reach = 0
		for (let at = from; at <= to; at++)
			reach = Math.max(reach, distance2({ xyz, at, point: center }))
		runs.set([...center, Math.sqrt(reach)], 4 * run)
	}
	return runs
}

// Bends one whole river at a time, so its course is the same whichever window asks for it
function courseOf({ context, river }: CourseParams): RiverCourse | null {
	const done = context.courses.get(river)
	if (done !== undefined) return done
	// Two rivers that end in each other would otherwise wait for each other
	context.courses.set(river, null)
	const { waterways, lattice, seed } = context
	const { starts, xyz, flows, bedKm, joins } = waterways
	const from = starts[river]
	const count = starts[river + 1] - from
	const at = (index: number) => {
		const k = from + Math.max(0, Math.min(count - 1, index))
		return [xyz[3 * k], xyz[3 * k + 1], xyz[3 * k + 2], flows[k], bedKm[k]]
	}
	const dense: number[] = []
	const denseFlows: number[] = []
	const denseBeds: number[] = []
	const push = ({ point, flow, bed }: CoursePoint) => {
		dense.push(...point)
		denseFlows.push(flow)
		denseBeds.push(bed)
	}
	for (let index = 0; index < count - 1; index++) {
		const [a, b, c, d] = [
			at(index - 1),
			at(index),
			at(index + 1),
			at(index + 2),
		]
		const steps = Math.max(
			1,
			Math.round(
				(Math.hypot(c[0] - b[0], c[1] - b[1], c[2] - b[2]) * lattice.radiusKm) /
					DENSE_KM,
			),
		)
		for (let step = 0; step < steps; step++) {
			const t = step / steps
			const curve = (axis: number) =>
				0.5 *
				(2 * b[axis] +
					(c[axis] - a[axis]) * t +
					(2 * a[axis] - 5 * b[axis] + 4 * c[axis] - d[axis]) * t * t +
					(3 * b[axis] - a[axis] - 3 * c[axis] + d[axis]) * t * t * t)
			push({
				point: valleyBend({
					context,
					point: VEC3.unit([curve(0), curve(1), curve(2)]),
				}),
				flow: b[3] + (c[3] - b[3]) * t,
				bed: b[4] + (c[4] - b[4]) * t,
			})
		}
	}
	const end = at(count - 1)
	push({
		point: valleyBend({
			context,
			point: VEC3.unit([end[0], end[1], end[2]]),
		}),
		flow: end[3],
		bed: end[4],
	})
	const share = waterways.firstShare[river]
	if (share < 1) {
		const steps = Math.min(
			denseFlows.length >> 1,
			Math.round(SOURCE.km / DENSE_KM),
		)
		for (let step = 0; step < steps; step++)
			denseFlows[step] *= share + (1 - share) * (step / steps) ** 1.6
	}
	const downstream =
		joins[river] >= 0 ? courseOf({ context, river: joins[river] }) : null
	if (downstream) {
		// The two courses may already have met upstream of the shared cell
		const met = firstMeeting({
			points: dense,
			downstream,
			reach: (1.5 * DENSE_KM) / lattice.radiusKm,
		})
		if (met >= 0) {
			dense.length = 3 * (met + 1)
			denseFlows.length = met + 1
			denseBeds.length = met + 1
		}
		const last = dense.slice(-3) as Vec3
		let best = 0
		for (let k = 1; k < downstream.flows.length; k++)
			if (
				distance2({ xyz: downstream.xyz, at: k, point: last }) <
				distance2({ xyz: downstream.xyz, at: best, point: last })
			)
				best = k
		const mouth: Vec3 = [
			downstream.xyz[3 * best],
			downstream.xyz[3 * best + 1],
			downstream.xyz[3 * best + 2],
		]
		const steps = Math.ceil(
			(apart({ a: last, b: mouth }) * lattice.radiusKm) / DENSE_KM,
		)
		for (let step = 1; step <= steps; step++) {
			const t = step / steps
			push({
				point: VEC3.unit([
					last[0] + (mouth[0] - last[0]) * t,
					last[1] + (mouth[1] - last[1]) * t,
					last[2] + (mouth[2] - last[2]) * t,
				]),
				flow: end[3],
				bed: end[4] + (Math.min(end[4], downstream.bedKm[best]) - end[4]) * t,
			})
		}
	}
	settleBeds({ context, points: dense, beds: denseBeds })
	const bent = MEANDERS.bend({
		xyz: Float64Array.from(dense),
		flows: Float32Array.from(denseFlows),
		bedKm: Float32Array.from(denseBeds),
		radiusKm: lattice.radiusKm,
		seed,
		river,
	})
	// Its last bends may cross the river it ends in, and it goes no further than the first crossing
	const crossing = downstream
		? firstMeeting({
				points: bent.xyz,
				downstream,
				reach: TOUCH_KM / lattice.radiusKm,
			})
		: -1
	const length = crossing < 0 ? bent.flows.length : crossing + 1
	const line = {
		xyz: bent.xyz.subarray(0, 3 * length),
		flows: bent.flows.subarray(0, length),
		bedKm: bent.bedKm.subarray(0, length),
		widthKm: bent.widthKm.subarray(0, length),
	}
	const course = { ...line, runs: runsOf(line.xyz) }
	context.courses.set(river, course)
	return course
}

// Runs of river near a grid, as [course, first segment, one past the last]
function nearRuns({
	context,
	grid,
}: ReachesParams): [RiverCourse, number, number][] {
	const { lattice, waterways } = context
	const { center, reach } = LATTICE.boundsOf({ spec: lattice, grid })
	const found: [RiverCourse, number, number][] = []
	for (const river of SPATIAL_BINS.near({
		bins: waterways.bins,
		center,
		reach: reach + STRAY_KM / lattice.radiusKm,
	})) {
		const course = courseOf({ context, river })
		if (!course) continue
		const segments = course.flows.length - 1
		for (let run = 0; 4 * run < course.runs.length; run++) {
			const gap = Math.sqrt(
				(course.runs[4 * run] - center[0]) ** 2 +
					(course.runs[4 * run + 1] - center[1]) ** 2 +
					(course.runs[4 * run + 2] - center[2]) ** 2,
			)
			if (gap > reach + course.runs[4 * run + 3] + 4 / lattice.radiusKm)
				continue
			found.push([course, run * RUN, Math.min(segments, (run + 1) * RUN)])
		}
	}
	return found
}

function channels({
	context,
	grid,
	points,
	reachOf,
}: ChannelsParams): Channels {
	const { lattice } = context
	const count = grid.columns * grid.rows
	const out: Channels = {
		gapKm: new Float32Array(count).fill(1e9),
		flow: new Float32Array(count),
		bedKm: new Float32Array(count),
		widthKm: new Float32Array(count),
	}
	const spacing = LATTICE.metricOf({ spec: lattice, grid }).spacingKm
	const R = lattice.radiusKm
	const probe = [0, 0, 0]
	for (const [course, from, to] of nearRuns({ context, grid })) {
		const { xyz, flows, bedKm, widthKm } = course
		const gridAt = (k: number) => {
			probe[0] = xyz[3 * k]
			probe[1] = xyz[3 * k + 1]
			probe[2] = xyz[3 * k + 2]
			const { i, j } = LATTICE.placeOn({
				spec: lattice,
				point: probe,
				face: grid.face,
			})
			return [(i - grid.i) / grid.stride, (j - grid.j) / grid.stride]
		}
		let [x0, y0] = gridAt(from)
		for (let k = from; k < to; k++) {
			const [x1, y1] = gridAt(k + 1)
			const half = widthKm[k] / 2
			// Lattice steps shrink by up to a third towards a face's corners
			const reach = (reachOf(widthKm[k]) + half) / spacing / 0.65 + 1
			const left = Math.max(0, Math.floor(Math.min(x0, x1) - reach))
			const right = Math.min(
				grid.columns - 1,
				Math.ceil(Math.max(x0, x1) + reach),
			)
			const low = Math.max(0, Math.floor(Math.min(y0, y1) - reach))
			const high = Math.min(grid.rows - 1, Math.ceil(Math.max(y0, y1) + reach))
			const ax = xyz[3 * k]
			const ay = xyz[3 * k + 1]
			const az = xyz[3 * k + 2]
			const ex = xyz[3 * k + 3] - ax
			const ey = xyz[3 * k + 4] - ay
			const ez = xyz[3 * k + 5] - az
			const length2 = ex * ex + ey * ey + ez * ez || 1e-18
			for (let y = low; y <= high; y++)
				for (let x = left; x <= right; x++) {
					const cell = y * grid.columns + x
					const px = points[3 * cell] - ax
					const py = points[3 * cell + 1] - ay
					const pz = points[3 * cell + 2] - az
					const t = Math.min(
						1,
						Math.max(0, (px * ex + py * ey + pz * ez) / length2),
					)
					const dx = px - t * ex
					const dy = py - t * ey
					const dz = pz - t * ez
					const gap = R * Math.sqrt(dx * dx + dy * dy + dz * dz) - half
					// The larger river wins where two valleys meet
					if (gap >= out.gapKm[cell]) continue
					out.gapKm[cell] = gap
					out.flow[cell] = flows[k]
					out.bedKm[cell] = bedKm[k] + (bedKm[k + 1] - bedKm[k]) * t
					out.widthKm[cell] = widthKm[k]
				}
			x0 = x1
			y0 = y1
		}
	}
	return out
}

export const WATERWAYS = { build, nearRuns, channels }
