import type {
	CornersParams,
	EdgeParams,
	GatesParams,
	InsideParams,
	Outline,
	Run,
	SmoothRunsParams,
	TraceParams,
} from "@/ui/genesis/renderer/settlement-sprawl/layout/circuit/types"
import { PLANE } from "@/ui/genesis/renderer/settlement-sprawl/layout/plane"
import type { TownPoint } from "@/ui/genesis/renderer/settlement-sprawl/layout/plane/types"
import { SITE } from "@/ui/genesis/renderer/settlement-sprawl/layout/site"

const RAYS = SITE.rays
const TURN = (2 * Math.PI) / RAYS
/** Strip left clear between the town and the water, in house widths. */
const STRAND = 0.34
/** How far a town squeezed by water may swell inland to make up its ground. */
const MOST_SWELL = 1.4
/** Shorter stretches of waterside are walled like the rest, and shorter stretches of land between waters are not walled. */
const SHORTEST_FRONT = 2.2
const SHORTEST_WALL = 2.4
/** Length of wall between towers, in house widths. */
const WALL_SIDE = 2.3

function runsOf(wet: readonly boolean[]): Run[] {
	const first = wet.findIndex((is, k) => is !== wet.at(k - 1))
	if (first < 0)
		return [{ wet: wet[0], closed: true, rays: Array.from(wet, (_, k) => k) }]
	const runs: Run[] = []
	for (let k = 0; k < RAYS; k++) {
		const ray = (first + k) % RAYS
		const last = runs.at(-1)
		if (last?.wet === wet[ray]) last.rays.push(ray)
		else runs.push({ wet: wet[ray], closed: false, rays: [ray] })
	}
	return runs
}

function smoothRuns({ wet, reaches }: SmoothRunsParams): Run[] {
	for (const [is, shortest] of [
		[true, SHORTEST_FRONT],
		[false, SHORTEST_WALL],
	] as const)
		for (const run of runsOf(wet)) {
			if (run.closed || run.wet !== is) continue
			const span = run.rays.reduce((sum, ray) => sum + reaches[ray] * TURN, 0)
			if (span < shortest) for (const ray of run.rays) wet[ray] = !is
		}
	// With water all round there is no land side left to wall, so the wall follows the shore.
	return wet.every(Boolean) ? runsOf(wet.map(() => false)) : runsOf(wet)
}

/** Draws the edge of the built ground: an uneven ring that stops at the water and swells inland to make up for it. */
function trace({ site, radius, roll }: TraceParams): Outline {
	const swings = [
		{ turns: 2, size: 0.09, phase: roll() * 2 * Math.PI },
		{ turns: 3, size: 0.07, phase: roll() * 2 * Math.PI },
		{ turns: 5, size: 0.035, phase: roll() * 2 * Math.PI },
	]
	const ring = Array.from(
		{ length: RAYS },
		(_, k) =>
			radius *
			swings.reduce(
				(sum, { turns, size, phase }) =>
					sum + size * Math.sin(turns * k * TURN + phase),
				1,
			),
	)
	const rooms = site.shore.map((shore) => Math.max(0.3, shore - STRAND))
	const wanted = ring.reduce((sum, reach) => sum + reach ** 2, 0)
	let swell = 1
	for (let pass = 0; pass < 4 && !site.dry; pass++) {
		const filled = ring.reduce(
			(sum, reach, k) => sum + Math.min(reach * swell, rooms[k]) ** 2,
			0,
		)
		swell = Math.min(MOST_SWELL, swell * Math.sqrt(wanted / filled))
	}
	const wet = ring.map((reach, k) => rooms[k] < reach * swell)
	const reaches = ring.map((reach, k) => Math.min(reach * swell, rooms[k]))
	const runs = site.dry ? runsOf(wet) : smoothRuns({ wet, reaches })
	// Eases the town round headlands, where a ray slips past and runs on.
	for (let pass = 0; pass < 3; pass++) {
		const before = [...reaches]
		for (let k = 0; k < RAYS; k++)
			reaches[k] = Math.min(
				before[k],
				((before.at(k - 1)! + before[(k + 1) % RAYS]) / 2) * 1.04,
			)
	}
	return { site, reaches, runs }
}

function edge({ outline, ray }: EdgeParams): TownPoint {
	return PLANE.step({
		from: outline.site.centre,
		heading: PLANE.ray(ray * TURN),
		length: outline.reaches[ray],
	})
}

/** How far inside the edge a place is, less than nothing when it is outside. */
function depth({ outline, point }: InsideParams): number {
	const [x, y] = outline.site.centre
	const off: TownPoint = [point[0] - x, point[1] - y]
	const at = (PLANE.angle(off) / TURN + RAYS) % RAYS
	const ray = Math.floor(at) % RAYS
	const next = outline.reaches[(ray + 1) % RAYS]
	const reach =
		outline.reaches[ray] + (next - outline.reaches[ray]) * (at - ray)
	return reach - PLANE.spread(off)
}

/** Places of the towers along a stretch of wall. An open stretch starts and ends at the water. */
function corners({ outline, run, roll }: CornersParams): TownPoint[] {
	const { centre, shore, probe } = outline.site
	const path = run.rays.map((ray) => edge({ outline, ray }))
	if (run.closed) path.push(path[0])
	else
		for (const [end, ray] of [
			[0, (run.rays[0] + RAYS - 1) % RAYS],
			[path.length, (run.rays.at(-1)! + 1) % RAYS],
		])
			path.splice(
				end,
				0,
				PLANE.step({
					from: centre,
					heading: PLANE.ray(ray * TURN),
					length: Math.min(shore[ray] - 0.12, outline.reaches[ray] + 0.6),
				}),
			)
	const total = PLANE.length(path)
	const sides = Math.max(run.closed ? 6 : 1, Math.round(total / WALL_SIDE))
	const result: TownPoint[] = []
	for (let side = 0; side <= sides; side++) {
		const end = side === 0 || side === sides
		const point = PLANE.pointAt({
			path,
			length:
				end && !run.closed
					? (total * side) / sides
					: (total * (side + 0.36 * (roll() - 0.5))) / sides,
		})
		const last = result.at(-1)
		// A straight side that would cut across a bay goes round it instead.
		if (
			last &&
			!outline.site.dry &&
			probe(PLANE.between({ from: last, to: point, share: 0.5 })) === null
		)
			result.push(
				PLANE.pointAt({ path, length: (total * (side - 0.5)) / sides }),
			)
		result.push(point)
	}
	if (run.closed) result[result.length - 1] = result[0]
	return result
}

/** Sides of a stretch of wall that have gates, spread evenly along it. */
function gates({ corners, closed, radius }: GatesParams): number[] {
	const sides = corners.length - 1
	const wanted = Math.min(
		Math.ceil(sides / 2),
		Math.max(1, Math.round(sides / (radius > 5 ? 4.4 : 3.6))),
	)
	if (!closed)
		return Array.from({ length: wanted }, (_, gate) =>
			Math.floor(((gate + 0.5) * sides) / wanted),
		)
	let south = 0
	for (let side = 0; side < sides; side++)
		if (
			corners[side][1] + corners[side + 1][1] <
			corners[south][1] + corners[south + 1][1]
		)
			south = side
	return Array.from(
		{ length: wanted },
		(_, gate) => (south + Math.round((gate * sides) / wanted)) % sides,
	)
}

export const CIRCUIT = { trace, edge, depth, corners, gates }
