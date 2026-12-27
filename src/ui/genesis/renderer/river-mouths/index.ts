import type { RiverVertex } from "@/model/geography/terrain/rivers/types"
import { MESH } from "@/model/mesh"
import { MATH } from "@/model/shared/math/core"
import { VEC3 } from "@/model/shared/math/vec3"
import type { Vec3 } from "@/model/shared/math/vec3/types"
import { RIVER_COURSE } from "@/ui/genesis/renderer/river-course"
import type {
	IntoParams,
	NearestParams,
	OpenedParams,
	OpenStrand,
	Reach,
	ReachesParams,
	ReachWaterParams,
	ShoreParams,
	TraceParams,
	WaterBesideParams,
} from "@/ui/genesis/renderer/river-mouths/types"

// Lengths are in river widths. Over FADE the river's colour gives way to the lake's or the sea's
const FADE = 3.5
// A river entering standing water widens over FUNNEL up to the shore, and goes on widening as it fades. One leaving a
// lake narrows from a smaller opening
const FUNNEL = 4
const INFLOW = { shore: 1.6, end: 2.6 }
const OUTFLOW = { shore: 1.25, end: 1.6 }
const SAND_FADE = 1.5
// A bend can clip the corner of a lake, or of the land beside one, without the river entering or leaving it
const MIN_REACH = 2.5
// Imported rivers can stop on the last region before their lake or sea. A mouth is carried over the nearest edge of that
// region; a source only when it all but touches the water, since most sources near a lake do not drain it
const MOUTH_LIMIT = 0.45
const SOURCE_LIMIT = 0.15

const positionKey = ([lon, lat]: RiverVertex) => `${lon},${lat}`

const toPoint = ([lon, lat]: RiverVertex): Vec3 => {
	const [lam, phi] = [(lon * Math.PI) / 180, (lat * Math.PI) / 180]
	return [
		Math.cos(phi) * Math.cos(lam),
		Math.cos(phi) * Math.sin(lam),
		Math.sin(phi),
	]
}

const distanceTo = ({ mesh: { r_xyz }, point, start }: NearestParams) =>
	Math.hypot(
		r_xyz[3 * start] - point[0],
		r_xyz[3 * start + 1] - point[1],
		r_xyz[3 * start + 2] - point[2],
	)

function nearest({ mesh, point, start }: NearestParams): number {
	let region = start
	let distance = distanceTo({ mesh, point, start })
	for (let moved = true; moved; ) {
		moved = false
		const from = region
		for (let j = mesh.adjOffset[from]; j < mesh.adjOffset[from + 1]; j++) {
			const next = distanceTo({ mesh, point, start: mesh.adjList[j] })
			if (next >= distance) continue
			distance = next
			region = mesh.adjList[j]
			moved = true
		}
	}
	return region
}

function waterBeside({
	vertex,
	ground: { mesh, isLand },
	region,
	limit,
}: WaterBesideParams): RiverVertex | null {
	if (!isLand[region]) return null
	const point = toPoint(vertex)
	const own = distanceTo({ mesh, point, start: region })
	const { r_xyz } = mesh
	const center: Vec3 = [
		r_xyz[3 * region],
		r_xyz[3 * region + 1],
		r_xyz[3 * region + 2],
	]
	let closest: number | null = null
	let least = limit
	for (let j = mesh.adjOffset[region]; j < mesh.adjOffset[region + 1]; j++) {
		const start = mesh.adjList[j]
		if (isLand[start]) continue
		const away = distanceTo({ mesh, point, start })
		const spacing = distanceTo({ mesh, point: center, start })
		const share = (away ** 2 - own ** 2) / (2 * spacing ** 2)
		if (share > least) continue
		least = share
		closest = start
	}
	if (closest === null) return null
	const { lonDeg, latDeg } = VEC3.lonLatDeg([
		r_xyz[3 * closest],
		r_xyz[3 * closest + 1],
		r_xyz[3 * closest + 2],
	])
	return [lonDeg, latDeg, vertex[2], vertex[3], vertex[4]]
}

// Carries rivers that stop just short of a lake or the sea into it. An end shared with another river is a meeting
function reachWater({
	lines,
	ground,
	regionAt,
}: ReachWaterParams): RiverVertex[][] {
	const uses = new Map<string, number>()
	for (const line of lines)
		for (const vertex of line)
			uses.set(positionKey(vertex), (uses.get(positionKey(vertex)) ?? 0) + 1)
	const beyond = (vertex: RiverVertex, limit: number) =>
		uses.get(positionKey(vertex)) === 1
			? waterBeside({
					vertex,
					ground,
					region: regionAt(vertex[0], vertex[1]),
					limit,
				})
			: null
	return lines.map((line) => {
		if (line.length < 2) return line
		const source = beyond(line[0], SOURCE_LIMIT)
		const mouth = beyond(line[line.length - 1], MOUTH_LIMIT)
		return source || mouth
			? [...(source ? [source] : []), ...line, ...(mouth ? [mouth] : [])]
			: line
	})
}

function reachesOf({ wet, distances, halfWidths }: ReachesParams): Reach[] {
	const reaches: Reach[] = []
	wet.forEach((isWet, i) => {
		const last = reaches[reaches.length - 1]
		if (last?.wet === isWet) last.to = i
		else reaches.push({ from: i, to: i, wet: isWet })
	})
	const lastPoint = wet.length - 1
	return reaches.reduce<Reach[]>((kept, reach) => {
		const previous = kept[kept.length - 1]
		const length =
			distances[Math.min(lastPoint, reach.to + 1)] - distances[reach.from]
		const inside = reach.from > 0 && reach.to < lastPoint
		const clipped = inside && length < MIN_REACH * 2 * halfWidths[reach.from]
		if (previous && (clipped || previous.wet === reach.wet))
			previous.to = reach.to
		else kept.push({ ...reach })
		return kept
	}, [])
}

// Distances along the river to the shore above and below a reach, or null where the river starts or ends in it
function shoresOf({ reaches, index, distances }: ShoreParams) {
	const { from, to } = reaches[index]
	return {
		above: index ? (distances[from - 1] + distances[from]) / 2 : null,
		below:
			index < reaches.length - 1
				? (distances[to] + distances[to + 1]) / 2
				: null,
	}
}

function opened({ strand, regions, ground }: OpenedParams): OpenStrand {
	const { points, halfWidths, sandLeft, sandRight } = strand
	const wet = regions.map((region) => !ground.isLand[region])
	if (!wet.includes(true)) {
		const solid = points.map(() => 1)
		return { ...strand, opacities: solid, sandOpacities: solid, regions }
	}
	const distances = [0]
	for (let i = 1; i < points.length; i++) {
		const [a, b] = [points[i - 1], points[i]]
		distances.push(
			distances[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]),
		)
	}
	const total = distances[distances.length - 1]
	const reaches = reachesOf({ wet, distances, halfWidths })
	const opacities: number[] = []
	const sandOpacities: number[] = []
	const widening: number[] = []
	reaches.forEach((reach, index) => {
		const { above, below } = shoresOf({ reaches, index, distances })
		const length = (below ?? total) - (above ?? 0)
		for (let i = reach.from; i <= reach.to; i++) {
			const width = 2 * halfWidths[i]
			const fromAbove =
				above === null ? null : Math.max(0, distances[i] - above)
			const toBelow = below === null ? null : Math.max(0, below - distances[i])
			if (reach.wet) {
				// Both ends of a lake crossing fade out by its middle, however short it is
				const fade = Math.min(
					FADE * width,
					fromAbove === null || toBelow === null ? length : length / 2,
				)
				const into = ({ away, mouth }: IntoParams) => {
					const t = away === null ? 1 : MATH.clamp01(away / (fade || 1))
					return {
						opacity: 1 - MATH.smoothstep({ edge0: 0, edge1: 1, x: t }),
						size:
							mouth.shore +
							((mouth.end - mouth.shore) * t * fade) / (FADE * width),
					}
				}
				const inflow = into({ away: fromAbove, mouth: INFLOW })
				const outflow = into({ away: toBelow, mouth: OUTFLOW })
				const nearer = inflow.opacity >= outflow.opacity ? inflow : outflow
				opacities.push(nearer.opacity)
				sandOpacities.push(0)
				widening.push(nearer.size)
				continue
			}
			const funnel = ({ away, mouth }: IntoParams) =>
				away === null
					? 1
					: 1 +
						(mouth.shore - 1) * MATH.clamp01(1 - away / (FUNNEL * width)) ** 2
			opacities.push(1)
			sandOpacities.push(
				MATH.clamp01(
					Math.min(fromAbove ?? total, toBelow ?? total) / (SAND_FADE * width),
				),
			)
			widening.push(
				Math.max(
					funnel({ away: fromAbove, mouth: OUTFLOW }),
					funnel({ away: toBelow, mouth: INFLOW }),
				),
			)
		}
	})
	const widened = (values: number[]) =>
		values.map((value, i) => value * widening[i])
	return {
		...strand,
		halfWidths: widened(halfWidths),
		sandLeft: widened(sandLeft),
		sandRight: widened(sandRight),
		opacities,
		sandOpacities,
		regions,
	}
}

function trace({ rivers, ground }: TraceParams): OpenStrand[] {
	const { mesh } = ground
	const regionAt = MESH.buildRegionSpatialIndex(mesh).nearest
	const lines = reachWater({ lines: rivers.lines, ground, regionAt })
	return RIVER_COURSE.trace({ ...rivers, lines }).map((strand) => {
		const { lonDeg, latDeg } = VEC3.lonLatDeg(strand.points[0])
		let start = regionAt(lonDeg, latDeg)
		const regions = strand.points.map((point) => {
			start = nearest({ mesh, point, start })
			return start
		})
		return opened({ strand, regions, ground })
	})
}

export const RIVER_MOUTHS = { trace }
