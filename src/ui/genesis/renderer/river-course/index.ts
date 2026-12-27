import { CatmullRomCurve3, Vector3 } from "three"
import type { RiverVertex } from "@/model/geography/terrain/rivers/types"
import { MATH } from "@/model/shared/math/core"
import { VEC3 } from "@/model/shared/math/vec3"
import type { Vec3, Vec3Pair } from "@/model/shared/math/vec3/types"
import { HASH } from "@/model/shared/random/hash"
import type {
	BendsParams,
	BetweenParams,
	CourseParams,
	EntryParams,
	GapParams,
	InterpolateParams,
	MeetingParams,
	PathSample,
	PathSampleParams,
	RiverBend,
	RiverCourse,
	RiverCourseParams,
	RiverPath,
	RiverStrand,
	StrandParams,
	TrimParams,
	WaveParams,
} from "@/ui/genesis/renderer/river-course/types"

// Lengths are in globe radii. The largest river is about 12 km wide on an Earth-sized world, a few times too wide, so
// that its width and bends show at the map's closest zooms
const WIDTHS = { min: 0.0004, max: 0.0019 }
// Bend length against river width. Meander length grows in step with width, at 7 to 11 widths for a full wave (Leopold
// and Wolman 1960). One bend is half a wave, so these are about twice as long, nearer the Amazon's long bends
const BEND_RATIO = 7.5
const BEND_LENGTHS = { min: 0.45, max: 1.9 }
// Sideways reach of a bend against its length. The skewed odds leave most reaches gentle, with a wide loop now and then
const SWINGS = { min: 0.08, max: 0.62, skew: 1.3 }
// Pulls the widest part of a bend up and down the river, so a wide loop has a narrower neck
const LOOP_SKEW = 0.3
const BEND_LEAN = 0.5
const BEND_STEPS = 5
// Points between two steps of a bend: a wide river shows its corners up close
const CURVE_STEPS = { small: 2, large: 4 }
const LARGE_SIZE = 0.4
const PATH_STEPS = 6
const SMOOTHING_PASSES = 4
// Drop in elevation per globe radius at which bends are half as wide as on level ground
const HALF_FLAT_SLOPE = 3
const MIN_FLATNESS = 0.3
// Swelling and narrowing along a river, as a share of its width, over a stretch of this many widths
const SWELL = 0.28
const SWELL_LENGTH = 14

// Sand reaches this share of the river's width past the water: a thin rim, and a bar inside each bend
const SAND_RIM = 0.1
const SAND_BAR = 0.75

const CHANNEL = {
	length: 1,
	swing: 2,
	lean: 3,
	swell: 4,
	sand: 5,
} as const

const positionKey = ([lon, lat]: RiverVertex) => `${lon},${lat}`

const between = ({ range: { min, max }, roll }: BetweenParams) =>
	min + (max - min) * roll

const stepLength = ({ a, b }: Vec3Pair) =>
	Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2])

const direction = ({ a, b }: Vec3Pair): Vec3 =>
	VEC3.unit([b[0] - a[0], b[1] - a[1], b[2] - a[2]])

const shifted = (point: Vec3, by: Vec3, distance: number): Vec3 =>
	VEC3.unit([
		point[0] + by[0] * distance,
		point[1] + by[1] * distance,
		point[2] + by[2] * distance,
	])

function toUnit([lon, lat]: RiverVertex): Vec3 {
	const lam = (lon * Math.PI) / 180
	const phi = (lat * Math.PI) / 180
	const cosPhi = Math.cos(phi)
	return [cosPhi * Math.cos(lam), cosPhi * Math.sin(lam), Math.sin(phi)]
}

function interpolate({ values, at }: InterpolateParams): number {
	const before = Math.min(values.length - 1, Math.floor(at))
	const after = Math.min(values.length - 1, before + 1)
	return values[before] + (values[after] - values[before]) * (at - before)
}

function curveThrough(points: Vec3[], steps: number): Vec3[] {
	return new CatmullRomCurve3(
		points.map((point) => new Vector3(...point)),
		false,
		"centripetal",
	)
		.getPoints((points.length - 1) * steps)
		.map((p) => VEC3.unit([p.x, p.y, p.z]))
}

// Two waves whose lengths share no common multiple, so the sum never visibly repeats. Runs from -1 to 1
const wave = ({ turn, phase }: WaveParams) =>
	0.6 * Math.sin(2 * Math.PI * (turn + phase * 7)) +
	0.4 * Math.sin(2 * Math.PI * (turn * 2.37 + phase * 13))

// A generated river steps between region centres, which leaves a zigzag. Its points ease towards their neighbours, so
// the bends drawn over it are the only ones left
function pathOf({ line, source, mouth }: CourseParams): RiverPath {
	let points = line.map(toUnit)
	points[0] = source
	points[points.length - 1] = mouth
	for (let pass = 0; pass < SMOOTHING_PASSES; pass++)
		points = points.map((point, i) => {
			if (i === 0 || i === points.length - 1) return point
			const [a, b] = [points[i - 1], points[i + 1]]
			return VEC3.unit([
				point[0] / 2 + (a[0] + b[0]) / 4,
				point[1] / 2 + (a[1] + b[1]) / 4,
				point[2] / 2 + (a[2] + b[2]) / 4,
			])
		})
	const curve = curveThrough(points, PATH_STEPS)
	const distances = [0]
	for (let i = 1; i < curve.length; i++)
		distances.push(
			distances[i - 1] + stepLength({ a: curve[i - 1], b: curve[i] }),
		)
	return { points: curve, distances }
}

function samplePath({ path, distance }: PathSampleParams): PathSample {
	const { points, distances } = path
	let low = 0
	let high = distances.length - 1
	while (high - low > 1) {
		const middle = (low + high) >> 1
		if (distances[middle] <= distance) low = middle
		else high = middle
	}
	const span = distances[high] - distances[low] || 1
	const t = MATH.clamp01((distance - distances[low]) / span)
	const mix = (a: Vec3, b: Vec3): Vec3 =>
		VEC3.unit([
			a[0] + (b[0] - a[0]) * t,
			a[1] + (b[1] - a[1]) * t,
			a[2] + (b[2] - a[2]) * t,
		])
	const tangentAt = (i: number) =>
		direction({
			a: points[Math.max(0, i - 2)],
			b: points[Math.min(points.length - 1, i + 2)],
		})
	const point = mix(points[low], points[high])
	const along = mix(tangentAt(low), tangentAt(high))
	return {
		point,
		along,
		across: VEC3.unit(VEC3.cross({ a: point, b: along })),
		at: (low + t) / PATH_STEPS,
	}
}

function bendsOf({ line, path, seed, sizeOf }: BendsParams): RiverBend[] {
	const total = path.distances[path.distances.length - 1]
	const elevations = line.map(([, , , elevation]) => elevation)
	const flows = line.map(([, , flow]) => flow)
	const lengths: number[] = []
	let covered = 0
	while (covered < total) {
		const { at } = samplePath({ path, distance: covered })
		const width = between({
			range: WIDTHS,
			roll: sizeOf(interpolate({ values: flows, at })),
		})
		const roll = HASH.unit({
			seed,
			channel: CHANNEL.length,
			salt: lengths.length,
		})
		const length = width * BEND_RATIO * between({ range: BEND_LENGTHS, roll })
		lengths.push(length)
		covered += length
	}
	const fit = total / covered
	let from = 0
	return lengths.map((length, salt) => {
		const to = from + length * fit
		const [upper, lower] = [from, to].map((distance) =>
			interpolate({
				values: elevations,
				at: samplePath({ path, distance }).at,
			}),
		)
		const slope = Math.abs(upper - lower) / (to - from || 1)
		const flatness = Math.max(MIN_FLATNESS, 1 / (1 + slope / HALF_FLAT_SLOPE))
		const size = between({
			range: SWINGS,
			roll: HASH.unit({ seed, channel: CHANNEL.swing, salt }) ** SWINGS.skew,
		})
		const bend = {
			from,
			to,
			swing: (salt % 2 ? -1 : 1) * size * flatness * (to - from),
			lean:
				BEND_LEAN * (2 * HASH.unit({ seed, channel: CHANNEL.lean, salt }) - 1),
		}
		from = to
		return bend
	})
}

function courseOf(params: CourseParams): RiverCourse {
	const { line, seed, sizeOf } = params
	const path = pathOf(params)
	const controls: Vec3[] = []
	const places: number[] = []
	bendsOf({ ...params, path }).forEach((bend, index) => {
		for (let step = index ? 1 : 0; step <= BEND_STEPS; step++) {
			const t = step / BEND_STEPS
			const { point, across, along, at } = samplePath({
				path,
				distance: bend.from + (bend.to - bend.from) * t,
			})
			const rise = step === BEND_STEPS ? 0 : Math.sin(Math.PI * t)
			const drift =
				Math.abs(bend.swing) *
				(bend.lean * rise ** 2 - LOOP_SKEW * Math.sin(2 * Math.PI * t))
			controls.push(
				shifted(shifted(point, across, bend.swing * rise), along, drift),
			)
			places.push(at)
		}
	})
	const flows = line.map(([, , flow]) => flow)
	const steps =
		sizeOf(Math.max(...flows)) >= LARGE_SIZE
			? CURVE_STEPS.large
			: CURVE_STEPS.small
	const points = curveThrough(controls, steps)
	const elevations = line.map(([, , , elevation]) => elevation)
	const phase = HASH.unit({ seed, channel: CHANNEL.swell, salt: 0 })
	const course: RiverCourse = {
		points,
		widths: [],
		sizes: [],
		elevations: [],
		regimes: [],
	}
	let turn = 0
	points.forEach((point, i) => {
		const control = i / steps
		const at = interpolate({ values: places, at: control })
		const size = sizeOf(interpolate({ values: flows, at }))
		const width = between({ range: WIDTHS, roll: size })
		if (i)
			turn += stepLength({ a: points[i - 1], b: point }) / width / SWELL_LENGTH
		course.widths.push(width * (1 + SWELL * wave({ turn, phase })))
		course.sizes.push(size)
		course.elevations.push(interpolate({ values: elevations, at }))
		course.regimes.push(line[Math.round(at)][4])
	})
	return course
}

function acrossAt(points: Vec3[], i: number): Vec3 {
	const along = direction({
		a: points[Math.max(0, i - 1)],
		b: points[Math.min(points.length - 1, i + 1)],
	})
	return VEC3.unit(VEC3.cross({ a: points[i], b: along }))
}

function strandOf({ course, phase }: StrandParams): RiverStrand {
	const { points, widths, sizes, elevations, regimes } = course
	const across = points.map((_, i) => acrossAt(points, i))
	const last = points.length - 1
	const sandLeft: number[] = []
	const sandRight: number[] = []
	let turn = 0
	points.forEach((point, i) => {
		const width = widths[i]
		const [a, b] = [Math.max(0, i - 3), Math.min(last, i + 3)]
		const run = stepLength({ a: points[a], b: points[b] }) || 1
		if (i) turn += stepLength({ a: points[i - 1], b: point }) / width / 9
		const turning = [0, 1, 2].reduce(
			(sum, k) =>
				sum + (across[b][k] - across[a][k]) * (points[b][k] - points[a][k]),
			0,
		)
		// Radii of curvature under about four widths build a full bar
		const curl = MATH.clamp({
			value: (-4 * turning * width) / run ** 2,
			lo: -1,
			hi: 1,
		})
		const patchy = MATH.clamp01(0.6 + 0.8 * wave({ turn, phase }))
		const reach = (inside: number) =>
			width * (0.5 + patchy * (SAND_RIM + SAND_BAR * Math.max(0, inside)))
		sandLeft.push(reach(curl))
		sandRight.push(reach(-curl))
	})
	return {
		points,
		across,
		halfWidths: widths.map((width) => width / 2),
		sandLeft,
		sandRight,
		sizes,
		elevations,
		regimes,
	}
}

// Bending a river moves it off the vertex it shares with a tributary. The tributary ends in the nearest water,
// preferring the side it comes from
function meeting({ river, vertex, from }: MeetingParams): Vec3 {
	let best = vertex
	let nearest = Number.POSITIVE_INFINITY
	for (const point of river.points) {
		const detour =
			stepLength({ a: point, b: vertex }) +
			0.5 * stepLength({ a: point, b: from })
		if (detour >= nearest) continue
		nearest = detour
		best = point
	}
	return best
}

// Distance from a point to a river's water; negative inside it
function gapTo({ river, point }: GapParams): number {
	let gap = Number.POSITIVE_INFINITY
	river.points.forEach((other, i) => {
		gap = Math.min(
			gap,
			stepLength({ a: point, b: other }) - river.halfWidths[i],
		)
	})
	return gap
}

// First point of a course in a river's water. Water a certain gap away cannot be reached sooner than that along the
// course, so the points before it are skipped
function entryInto({ river, points }: EntryParams): number | null {
	let safe = 0
	for (let i = 0; i < points.length; i++) {
		if (i) safe -= stepLength({ a: points[i - 1], b: points[i] })
		if (safe > 0) continue
		safe = gapTo({ river, point: points[i] })
		if (safe < 0) return i
	}
	return null
}

// Near a meeting the bends of two rivers can cross more than once, which would enclose a strip of land. The course keeps
// only the stretch between the water it leaves and the water it enters
function trimmed({ course, upstream, downstream }: TrimParams): RiverCourse {
	const { points } = course
	const half = points.length >> 1
	const exit =
		upstream &&
		entryInto({ river: upstream, points: points.slice(0, half + 1).reverse() })
	const from = exit === null ? 0 : half - exit
	const start = upstream ? half : 1
	const entry =
		downstream && entryInto({ river: downstream, points: points.slice(start) })
	const to = entry === null ? points.length - 1 : start + entry
	return {
		points: points.slice(from, to + 1),
		widths: course.widths.slice(from, to + 1),
		sizes: course.sizes.slice(from, to + 1),
		elevations: course.elevations.slice(from, to + 1),
		regimes: course.regimes.slice(from, to + 1),
	}
}

// Imported rivers arrive in pieces that meet end to end. The largest piece on each side of a meeting becomes one river
function chained(lines: RiverVertex[][]): RiverVertex[][] {
	const flowOf = (index: number) => lines[index][0][2]
	const largest = (keys: (string | null)[]) => {
		const found = new Map<string, number>()
		keys.forEach((key, index) => {
			if (key === null) return
			const other = found.get(key)
			if (other === undefined || flowOf(index) > flowOf(other))
				found.set(key, index)
		})
		return found
	}
	const starts = largest(
		lines.map((line) => (line.length > 1 ? positionKey(line[0]) : null)),
	)
	const ends = largest(
		lines.map((line) =>
			line.length > 1 ? positionKey(line[line.length - 1]) : null,
		),
	)
	const next = new Map<number, number>()
	const continued = new Set<number>()
	for (const [key, end] of ends) {
		const start = starts.get(key)
		if (start === undefined || start === end) continue
		next.set(end, start)
		continued.add(start)
	}
	const used = new Set<number>()
	const chains: RiverVertex[][] = []
	const follow = (first: number) => {
		const chain: RiverVertex[] = []
		let index: number | undefined = first
		while (index !== undefined && !used.has(index)) {
			used.add(index)
			chain.push(...lines[index].slice(chain.length ? 1 : 0))
			index = next.get(index)
		}
		chains.push(chain)
	}
	lines.forEach((line, index) => {
		if (line.length > 1 && !continued.has(index)) follow(index)
	})
	lines.forEach((line, index) => {
		if (line.length > 1 && !used.has(index)) follow(index)
	})
	return chains
}

function trace({ lines, minFlow, maxFlow }: RiverCourseParams): RiverStrand[] {
	const logMin = Math.log(1 + minFlow)
	const logRange = Math.log(1 + maxFlow) - logMin || 1
	const sizeOf = (flow: number) =>
		MATH.clamp01((Math.log(1 + flow) - logMin) / logRange)
	const rivers = chained(lines)
	const owners = new Map<string, number>()
	rivers.forEach((line, index) => {
		for (const vertex of line.slice(1, -1))
			if (!owners.has(positionKey(vertex)))
				owners.set(positionKey(vertex), index)
	})
	const traced = new Map<number, RiverStrand | null>()
	const placed = (seed: number): RiverStrand | null => {
		const done = traced.get(seed)
		if (done !== undefined) return done
		// Rivers that end on each other would trace each other forever; the second one meets a plain vertex
		traced.set(seed, null)
		const river = rivers[seed]
		const end = river[river.length - 1]
		const [, , inflow] = river[river.length - 2]
		// The last vertex of a tributary carries the flow of the river it joins
		const line: RiverVertex[] =
			(owners.get(positionKey(end)) ?? seed) === seed
				? river
				: [...river.slice(0, -1), [end[0], end[1], inflow, end[3], end[4]]]
		const joined = (vertex: RiverVertex) => {
			const owner = owners.get(positionKey(vertex))
			return owner === undefined || owner === seed ? null : placed(owner)
		}
		const met = (
			river: RiverStrand | null,
			[vertex, from]: [RiverVertex, RiverVertex],
		) =>
			river
				? meeting({ river, vertex: toUnit(vertex), from: toUnit(from) })
				: toUnit(vertex)
		const upstream = joined(line[0])
		const downstream = joined(line[line.length - 1])
		const course = trimmed({
			course: courseOf({
				line,
				source: met(upstream, [line[0], line[1]]),
				mouth: met(downstream, [line[line.length - 1], line[line.length - 2]]),
				seed,
				sizeOf,
			}),
			upstream,
			downstream,
		})
		const strand = strandOf({
			course,
			phase: HASH.unit({ seed, channel: CHANNEL.sand, salt: 0 }),
		})
		traced.set(seed, strand)
		return strand
	}
	// Smaller rivers first, so a river is drawn over the mouths of its tributaries
	return rivers
		.map((_, seed) => placed(seed))
		.filter((strand) => strand !== null)
		.sort((a, b) => a.sizes[0] - b.sizes[0])
}

export const RIVER_COURSE = { trace }
