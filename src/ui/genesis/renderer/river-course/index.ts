import { CatmullRomCurve3, Vector3 } from "three"
import type { RiverVertex } from "@/model/geography/terrain/rivers/types"
import { VEC3 } from "@/model/shared/math/vec3"
import type { Vec3 } from "@/model/shared/math/vec3/types"
import { HASH } from "@/model/shared/random/hash"
import type {
	BendParams,
	DisplaceParams,
	MainCourseParams,
	MixParams,
	RiverBend,
	RiverCourse,
	RiverCourseParams,
	RiverPath,
	RiverSample,
	RiverSampleParams,
	SideCourseParams,
	SideCoursesParams,
	SmoothedLineParams,
	WanderParams,
} from "@/ui/genesis/renderer/river-course/types"

// Lengths are in globe radii: a bend averages about 45 km on an Earth-sized world, near the default 50 km between
// regions, so a river keeps close to its own regions. Real bends are far smaller and would not show on the map
const BEND_LENGTH = 0.007
const BEND_STEPS = 5
const PATH_STEPS = 6
const CURVE_STEPS = 3
// Shortest and longest bends against the average; bends of one size read as a coiled spring
const BEND_LENGTHS = { min: 0.35, max: 1.9 }
// Sideways reach of a bend against its length. The skewed odds leave most reaches gentle, with a wide loop now and then
const SWINGS = { min: 0.12, max: 0.75, skew: 1.6 }
// Pulls the widest part of a bend up and down the river, so a wide loop has a narrower neck
const LOOP_SKEW = 0.4
// Leans a bend up or down the river by up to this share of its swing
const BEND_LEAN = 0.5
// Small irregularities along every bend and side channel, against the average bend length
const WANDER = 0.04
// Drop in elevation per globe radius at which bends are half as wide as on level ground
const HALF_FLAT_SLOPE = 3
const MIN_FLATNESS = 0.3
const SIDE_CHANCE = 0.26
const SIDE_MIN_FLATNESS = 0.45
const SIDE_MIN_STRENGTH = 0.2
const SIDE_FLOW_SHARE = 0.12

const CHANNEL = {
	length: 1,
	swing: 2,
	side: 3,
	sideLength: 4,
	sideWidth: 5,
	lean: 6,
	wander: 7,
	sideWander: 8,
} as const

const positionKey = ([lon, lat]: RiverVertex) => `${lon},${lat}`

function toUnit([lon, lat]: RiverVertex): Vec3 {
	const lam = (lon * Math.PI) / 180
	const phi = (lat * Math.PI) / 180
	const cosPhi = Math.cos(phi)
	return [cosPhi * Math.cos(lam), cosPhi * Math.sin(lam), Math.sin(phi)]
}

// A generated river steps between region centres, which leaves a zigzag; each free point moves halfway to the middle of
// its neighbours. Joins and ends stay put, so tributaries still meet their river
function smoothed({ line, anchored }: SmoothedLineParams): Vector3[] {
	const points = line.map((vertex) => new Vector3(...toUnit(vertex)))
	return points.map((point, i) =>
		anchored[i]
			? point
			: points[i - 1]
					.clone()
					.add(points[i + 1])
					.multiplyScalar(0.25)
					.addScaledVector(point, 0.5),
	)
}

function pathOf(params: SmoothedLineParams): RiverPath {
	const controls = smoothed(params)
	const curve = new CatmullRomCurve3(controls, false, "centripetal")
	const points = curve
		.getPoints((controls.length - 1) * PATH_STEPS)
		.map((p) => VEC3.unit([p.x, p.y, p.z]))
	const distances = [0]
	for (let i = 1; i < points.length; i++)
		distances.push(
			distances[i - 1] +
				Math.hypot(
					points[i][0] - points[i - 1][0],
					points[i][1] - points[i - 1][1],
					points[i][2] - points[i - 1][2],
				),
		)
	return { points, distances }
}

function sampleAt({ line, path, distance }: RiverSampleParams): RiverSample {
	const { points, distances } = path
	let low = 0
	let high = distances.length - 1
	while (high - low > 1) {
		const middle = (low + high) >> 1
		if (distances[middle] <= distance) low = middle
		else high = middle
	}
	const span = distances[high] - distances[low] || 1
	const t = Math.max(0, Math.min(1, (distance - distances[low]) / span))
	const mix = (a: Vec3, b: Vec3): Vec3 => [
		a[0] + (b[0] - a[0]) * t,
		a[1] + (b[1] - a[1]) * t,
		a[2] + (b[2] - a[2]) * t,
	]
	const tangentAt = (i: number): Vec3 => {
		const a = points[Math.max(0, i - 2)]
		const b = points[Math.min(points.length - 1, i + 2)]
		return VEC3.unit([b[0] - a[0], b[1] - a[1], b[2] - a[2]])
	}
	const point = VEC3.unit(mix(points[low], points[high]))
	const along = VEC3.unit(mix(tangentAt(low), tangentAt(high)))
	const at = (low + t) / PATH_STEPS
	const before = Math.min(line.length - 1, Math.floor(at))
	const after = Math.min(line.length - 1, before + 1)
	const between = (field: 2 | 3) =>
		line[before][field] +
		(line[after][field] - line[before][field]) * (at - before)
	return {
		point,
		along,
		across: VEC3.cross({ a: point, b: along }),
		flow: between(2),
		elevation: between(3),
		regime: line[Math.min(line.length - 1, Math.round(at))][4],
	}
}

// Every stretch between two joins holds a whole number of bends, so the river passes straight through each join
function bendsOf({ line, path, anchors, seed }: BendParams): RiverBend[] {
	const bends: RiverBend[] = []
	for (let a = 1; a < anchors.length; a++) {
		const start = path.distances[anchors[a - 1] * PATH_STEPS]
		const length = path.distances[anchors[a] * PATH_STEPS] - start
		const count = Math.max(1, Math.round(length / BEND_LENGTH))
		const weights = Array.from(
			{ length: count },
			(_, i) =>
				BEND_LENGTHS.min +
				(BEND_LENGTHS.max - BEND_LENGTHS.min) *
					HASH.unit({ seed, channel: CHANNEL.length, salt: bends.length + i }),
		)
		const total = weights.reduce((sum, weight) => sum + weight, 0)
		let from = start
		for (const weight of weights) {
			const to = from + (length * weight) / total
			const upper = sampleAt({ line, path, distance: from })
			const lower = sampleAt({ line, path, distance: to })
			const slope =
				Math.abs(upper.elevation - lower.elevation) / (to - from || 1)
			const flatness = Math.max(MIN_FLATNESS, 1 / (1 + slope / HALF_FLAT_SLOPE))
			const size =
				SWINGS.min +
				(SWINGS.max - SWINGS.min) *
					HASH.unit({ seed, channel: CHANNEL.swing, salt: bends.length }) **
						SWINGS.skew
			bends.push({
				from,
				to,
				swing: (bends.length % 2 ? -1 : 1) * size * flatness * (to - from),
				lean:
					BEND_LEAN *
					(2 * HASH.unit({ seed, channel: CHANNEL.lean, salt: bends.length }) -
						1),
				flatness,
				flow: lower.flow,
				elevation: lower.elevation,
			})
			from = to
		}
	}
	return bends
}

function displace({ sample, across, along }: DisplaceParams): Vec3 {
	const { point } = sample
	return VEC3.unit([
		point[0] + sample.across[0] * across + sample.along[0] * along,
		point[1] + sample.across[1] * across + sample.along[1] * along,
		point[2] + sample.across[2] * across + sample.along[2] * along,
	])
}

// Sum of three waves whose lengths share no common multiple, so it never visibly repeats
function wanderAt({ distance, phase }: WanderParams): number {
	const turn = (distance / BEND_LENGTH) * 2 * Math.PI
	return (
		WANDER *
		BEND_LENGTH *
		(Math.sin(turn * 1.13 + phase * 40) +
			0.7 * Math.sin(turn * 1.87 + phase * 90) +
			0.45 * Math.sin(turn * 3.31 + phase * 170))
	)
}

const emptyCourse = (): RiverCourse => ({
	points: [],
	flows: [],
	elevations: [],
	regimes: [],
})

// Rounds the corners left where two bends of different size meet
function rounded(course: RiverCourse): RiverCourse {
	const last = course.points.length - 1
	const curve = new CatmullRomCurve3(
		course.points.map((point) => new Vector3(...point)),
		false,
		"centripetal",
	)
	const mix = ({ values, index }: MixParams) => {
		const at = index / CURVE_STEPS
		const before = Math.min(last, Math.floor(at))
		const after = Math.min(last, before + 1)
		return values[before] + (values[after] - values[before]) * (at - before)
	}
	const points = curve
		.getPoints(last * CURVE_STEPS)
		.map((p) => VEC3.unit([p.x, p.y, p.z]))
	return {
		points,
		flows: points.map((_, index) => mix({ values: course.flows, index })),
		elevations: points.map((_, index) =>
			mix({ values: course.elevations, index }),
		),
		regimes: points.map(
			(_, index) => course.regimes[Math.round(index / CURVE_STEPS)],
		),
	}
}

function mainCourse({
	line,
	path,
	bends,
	seed,
}: MainCourseParams): RiverCourse {
	const course = emptyCourse()
	const phase = HASH.unit({ seed, channel: CHANNEL.wander, salt: 0 })
	bends.forEach((bend, index) => {
		for (let step = index ? 1 : 0; step <= BEND_STEPS; step++) {
			const t = step / BEND_STEPS
			const distance = bend.from + (bend.to - bend.from) * t
			const sample = sampleAt({ line, path, distance })
			const rise = Math.sin(Math.PI * t)
			course.points.push(
				displace({
					sample,
					across: bend.swing * rise + wanderAt({ distance, phase }) * rise,
					along:
						Math.abs(bend.swing) *
						(bend.lean * rise ** 2 - LOOP_SKEW * Math.sin(2 * Math.PI * t)),
				}),
			)
			course.flows.push(sample.flow)
			course.elevations.push(sample.elevation)
			course.regimes.push(sample.regime)
		}
	})
	return rounded(course)
}

// A side channel leaves where one bend ends and rejoins where a later one does. It spans an odd number of bends, so the
// first and last swing the same way and the channel can take the other side without crossing the river at either end
function sideCourse({
	line,
	path,
	bends,
	seed,
	first,
	count,
}: SideCourseParams): RiverCourse {
	const course = emptyCourse()
	const { from, swing } = bends[first]
	const { to } = bends[first + count - 1]
	const roll = HASH.unit({ seed, channel: CHANNEL.sideWidth, salt: first })
	const clearance = Math.max(
		0,
		...bends
			.slice(first + 1, first + count)
			.map((bend) => -Math.sign(swing) * bend.swing),
	)
	const width =
		-Math.sign(swing) *
		(clearance + (to - from) * (count === 1 ? 0.34 : 0.14) * (0.6 + 0.8 * roll))
	const lean =
		HASH.unit({ seed, channel: CHANNEL.lean, salt: first + bends.length }) - 0.5
	const phase = HASH.unit({ seed, channel: CHANNEL.sideWander, salt: first })
	const steps = count * BEND_STEPS
	for (let step = 0; step <= steps; step++) {
		const t = step / steps
		const distance = from + (to - from) * t
		const sample = sampleAt({ line, path, distance })
		const rise = Math.sin(Math.PI * t)
		course.points.push(
			displace({
				sample,
				across:
					width * rise ** 0.8 + 1.6 * wanderAt({ distance, phase }) * rise,
				along: Math.abs(width) * lean * rise ** 2,
			}),
		)
		course.flows.push(sample.flow * SIDE_FLOW_SHARE)
		course.elevations.push(sample.elevation)
		course.regimes.push(sample.regime)
	}
	return rounded(course)
}

function sideCourses(params: SideCoursesParams): RiverCourse[] {
	const { bends, seed, strongFlow } = params
	const courses: RiverCourse[] = []
	const splits = (bend: RiverBend | undefined) =>
		bend !== undefined &&
		bend.flatness >= SIDE_MIN_FLATNESS &&
		bend.flow >= strongFlow &&
		bend.elevation > 0
	for (let first = 1; first < bends.length; first++) {
		if (HASH.unit({ seed, channel: CHANNEL.side, salt: first }) >= SIDE_CHANCE)
			continue
		const pick = HASH.unit({ seed, channel: CHANNEL.sideLength, salt: first })
		const count = pick < 0.5 ? 1 : 3
		let fits = true
		for (let i = 0; i < count; i++) fits &&= splits(bends[first + i])
		if (!fits) continue
		courses.push(sideCourse({ ...params, first, count }))
	}
	return courses
}

function trace({ lines, minFlow, maxFlow }: RiverCourseParams): RiverCourse[] {
	const uses = new Map<string, number>()
	for (const line of lines)
		for (const vertex of line) {
			const key = positionKey(vertex)
			uses.set(key, (uses.get(key) ?? 0) + 1)
		}
	const strongFlow =
		(1 + minFlow) * ((1 + maxFlow) / (1 + minFlow)) ** SIDE_MIN_STRENGTH - 1
	const courses: RiverCourse[] = []
	lines.forEach((line, seed) => {
		if (line.length < 2) return
		const anchored = line.map(
			(vertex, i) =>
				i === 0 ||
				i === line.length - 1 ||
				(uses.get(positionKey(vertex)) ?? 0) > 1,
		)
		const path = pathOf({ line, anchored })
		const anchors = line.flatMap((_, i) => (anchored[i] ? [i] : []))
		const bends = bendsOf({ line, path, anchors, seed })
		courses.push(
			...sideCourses({ line, path, bends, seed, strongFlow }),
			mainCourse({ line, path, bends, seed }),
		)
	})
	return courses
}

export const RIVER_COURSE = { trace }
