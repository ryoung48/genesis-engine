import { CatmullRomCurve3, Vector3 } from "three"
import type { RiverVertex } from "@/model/geography/terrain/rivers/types"
import { MATH } from "@/model/shared/math/core"
import { VEC3 } from "@/model/shared/math/vec3"
import type { Vec3, Vec3Pair } from "@/model/shared/math/vec3/types"
import { HASH } from "@/model/shared/random/hash"
import type {
	ArmParams,
	BendsParams,
	BetweenParams,
	CourseParams,
	InterpolateParams,
	MeetingParams,
	PartedParams,
	PartParams,
	PathSample,
	PathSampleParams,
	ReachEndParams,
	ReachParams,
	RiverBend,
	RiverCourse,
	RiverCourseParams,
	RiverPath,
	RiverStrand,
	StrandParams,
	WaveParams,
} from "@/ui/genesis/renderer/river-course/types"

// Lengths are in globe radii. The largest river is about 12 km wide on an Earth-sized world, a few times too wide, so
// that its width, bends and islands show at the map's closest zooms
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

// Islands are measured in river widths
const ISLAND_LENGTHS = { min: 4, max: 13 }
const ISLAND_GAPS = { min: 1, max: 26, skew: 1.3 }
const ISLAND_ROOM = { min: 0.95, max: 2 }
const ISLAND_ROOM_SHARE = 0.36
const NARROW_ARMS = { min: 0.2, max: 0.6 }
const WIDE_ARMS = { min: 0.75, max: 0.95 }
const ISLAND_MIN_FLATNESS = 0.4
const ISLAND_MIN_SIZE = 0.2
const MIN_ISLAND_STEPS = 6
// Pieces of a river overlap by this many points, which hides the seams between them
const OVERLAP = 1
// Straight distance against length along the river; round a tighter loop the arms would run into each other
const ISLAND_MIN_STRAIGHTNESS = 0.7
const MAX_PARTING_DEPTH = 2

// Sand reaches this share of the river's width past the water: a thin rim, and a bar inside each bend
const SAND_RIM = 0.1
const SAND_BAR = 0.75

const CHANNEL = {
	length: 1,
	swing: 2,
	lean: 3,
	swell: 4,
	islandGap: 5,
	islandLength: 6,
	islandRoom: 7,
	narrowArm: 8,
	wideArm: 9,
	side: 10,
	sand: 11,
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
			flatness,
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
	const flatness: number[] = []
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
			flatness.push(bend.flatness)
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
		flatness: [],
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
		course.flatness.push(interpolate({ values: flatness, at: control }))
		course.elevations.push(interpolate({ values: elevations, at }))
		course.regimes.push(line[Math.round(at)][4])
	})
	return course
}

const slice = ({ course, from, to }: ReachParams): RiverCourse => ({
	points: course.points.slice(from, to + 1),
	widths: course.widths.slice(from, to + 1),
	sizes: course.sizes.slice(from, to + 1),
	flatness: course.flatness.slice(from, to + 1),
	elevations: course.elevations.slice(from, to + 1),
	regimes: course.regimes.slice(from, to + 1),
})

function reachEnd({ course, from, length }: ReachEndParams): number {
	let to = from
	let covered = 0
	while (to < course.points.length - 1 && covered < length) {
		covered += stepLength({ a: course.points[to], b: course.points[to + 1] })
		to++
	}
	return to
}

function acrossAt(points: Vec3[], i: number): Vec3 {
	const along = direction({
		a: points[Math.max(0, i - 1)],
		b: points[Math.min(points.length - 1, i + 1)],
	})
	return VEC3.unit(VEC3.cross({ a: points[i], b: along }))
}

// One arm of a parted river: the reach's own curve, eased sideways and back so that both ends lie in the whole river
function arm({ reach, offset, end, width }: ArmParams): RiverCourse {
	const last = reach.points.length - 1
	const ease = reach.points.map((_, i) =>
		i === last ? 0 : Math.sin((Math.PI * i) / last) ** 0.75,
	)
	return {
		...reach,
		points: reach.points.map((point, i) =>
			shifted(point, acrossAt(reach.points, i), offset * ease[i]),
		),
		widths: reach.widths.map(
			(whole, i) => whole * (end + (width - end) * ease[i]),
		),
	}
}

function part({ reach, seed, salt, depth }: PartParams): RiverCourse[] {
	const roll = (channel: number) => HASH.unit({ seed, channel, salt })
	const middle = reach.widths[reach.widths.length >> 1]
	const length = reach.points
		.slice(1)
		.reduce(
			(sum, point, i) => sum + stepLength({ a: reach.points[i], b: point }),
			0,
		)
	const wide = between({ range: WIDE_ARMS, roll: roll(CHANNEL.wideArm) })
	const narrow = between({ range: NARROW_ARMS, roll: roll(CHANNEL.narrowArm) })
	const room = Math.min(
		length * ISLAND_ROOM_SHARE,
		middle *
			((wide + narrow) / 2 +
				between({ range: ISLAND_ROOM, roll: roll(CHANNEL.islandRoom) })),
	)
	const side = roll(CHANNEL.side) < 0.5 ? -1 : 1
	const share = narrow / (wide + narrow)
	return [
		arm({
			reach,
			offset: side * room * (1 - share),
			end: narrow,
			width: narrow,
		}),
		...parted({
			course: arm({ reach, offset: -side * room * share, end: 1, width: wide }),
			seed: HASH.keyed({ seed, key: `${salt}` }),
			depth: depth + 1,
		}),
	]
}

// Cuts a river into whole reaches and parted ones, whose arms can part again
function parted({ course, seed, depth }: PartedParams): RiverCourse[] {
	if (depth >= MAX_PARTING_DEPTH) return [course]
	const strands: RiverCourse[] = []
	const last = course.points.length - 1
	let whole = 0
	let at = 0
	for (let salt = 0; at < last; salt++) {
		const roll = (channel: number) => HASH.unit({ seed, channel, salt })
		const width = course.widths[at]
		const from = reachEnd({
			course,
			from: at,
			length:
				width *
				between({
					range: ISLAND_GAPS,
					roll: roll(CHANNEL.islandGap) ** ISLAND_GAPS.skew,
				}),
		})
		const length =
			width *
			between({ range: ISLAND_LENGTHS, roll: roll(CHANNEL.islandLength) })
		const to = reachEnd({ course, from, length })
		at = Math.max(from, at + 1)
		if (to >= last || to - from < MIN_ISLAND_STEPS) continue
		const chord = stepLength({ a: course.points[from], b: course.points[to] })
		if (chord < length * ISLAND_MIN_STRAIGHTNESS) continue
		const reach = slice({ course, from, to })
		if (
			Math.min(...reach.flatness) < ISLAND_MIN_FLATNESS ||
			Math.min(...reach.sizes) < ISLAND_MIN_SIZE ||
			Math.min(...reach.elevations) <= 0
		)
			continue
		if (from > whole)
			strands.push(
				slice({
					course,
					from: Math.max(0, whole - OVERLAP),
					to: from + OVERLAP,
				}),
			)
		strands.push(...part({ reach, seed, salt, depth }))
		whole = to
		at = to
	}
	strands.push(slice({ course, from: Math.max(0, whole - OVERLAP), to: last }))
	return strands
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

// Bending a river moves it off the vertex it shares with a tributary, and an island can open there. The tributary ends
// in the nearest water, preferring the side it comes from
function meeting({ strands, vertex, from }: MeetingParams): Vec3 {
	let best = vertex
	let nearest = Number.POSITIVE_INFINITY
	for (const { points } of strands)
		for (const point of points) {
			const detour =
				stepLength({ a: point, b: vertex }) +
				0.5 * stepLength({ a: point, b: from })
			if (detour >= nearest) continue
			nearest = detour
			best = point
		}
	return best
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
	const traced = new Map<number, RiverStrand[]>()
	const placed = (seed: number): RiverStrand[] => {
		const done = traced.get(seed)
		if (done) return done
		traced.set(seed, [])
		const river = rivers[seed]
		const end = river[river.length - 1]
		const [, , inflow] = river[river.length - 2]
		// The last vertex of a tributary carries the flow of the river it joins
		const line: RiverVertex[] =
			(owners.get(positionKey(end)) ?? seed) === seed
				? river
				: [...river.slice(0, -1), [end[0], end[1], inflow, end[3], end[4]]]
		const met = (vertex: RiverVertex, from: RiverVertex) => {
			const owner = owners.get(positionKey(vertex))
			return owner === undefined || owner === seed
				? toUnit(vertex)
				: meeting({
						strands: placed(owner),
						vertex: toUnit(vertex),
						from: toUnit(from),
					})
		}
		const course = courseOf({
			line,
			source: met(line[0], line[1]),
			mouth: met(line[line.length - 1], line[line.length - 2]),
			seed,
			sizeOf,
		})
		const strands = parted({ course, seed, depth: 0 }).map((strand, salt) =>
			strandOf({
				course: strand,
				phase: HASH.unit({ seed, channel: CHANNEL.sand, salt }),
			}),
		)
		traced.set(seed, strands)
		return strands
	}
	// Smaller rivers first, so a river is drawn over the mouths of its tributaries
	return rivers
		.map((_, seed) => placed(seed))
		.sort((a, b) => (a.at(-1)?.sizes[0] ?? 0) - (b.at(-1)?.sizes[0] ?? 0))
		.flat()
}

export const RIVER_COURSE = { trace }
