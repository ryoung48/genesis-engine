import type {
	AlongParams,
	CornersParams,
	EdgeParams,
	GatewaysParams,
	InsideParams,
	Outline,
	PullParams,
	Run,
	RunParams,
	SettleParams,
	Side,
	SmoothRunsParams,
	StretchParams,
	TraceParams,
	UnwindParams,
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
const WALL_SIDE = 2.2
/** Half the side of wall that holds a gate. */
const GATE_HALF = 0.85
/** Roads that come in closer together than this share a gate. */
const GATE_APART = 2.6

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

/** How strongly the town reaches out along a ray, for the roads that draw it that way. */
function pull({ angle, pulls }: PullParams): number {
	return pulls.reduce((most, toward) => {
		const off = Math.abs(
			Math.atan2(Math.sin(angle - toward), Math.cos(angle - toward)),
		)
		return Math.max(most, Math.exp(-((off / 0.34) ** 2)))
	}, 0)
}

/** Rays through the corners of a square wall. */
const squareCorners = (turn: number): number[] =>
	[1, 3, 5, 7].map((half) => (turn + (half * RAYS) / 8 + RAYS) % RAYS)

/** Edge of a square with the ground of a circle one wide. */
function square(angle: number): number {
	return (
		Math.sqrt(Math.PI) /
		2 /
		Math.max(Math.abs(Math.cos(angle)), Math.abs(Math.sin(angle)))
	)
}

/** Draws the edge of the built ground: a ring of its own shape for each town, drawn out along its roads, that stops at the water and swells inland to make up for it. */
function trace({ site, radius, pulls, turn, roll }: TraceParams): Outline {
	// Some towns grew evenly, and others are long or many-cornered.
	const wild = 0.7 + 0.9 * roll()
	const swings = [
		{ turns: 1, size: 0.05 },
		{ turns: 2, size: 0.13 },
		{ turns: 3, size: 0.085 },
		{ turns: 5, size: 0.045 },
	].map(({ turns, size }) => ({
		turns,
		size: size * wild,
		phase: roll() * 2 * Math.PI,
	}))
	const ring = Array.from(
		{ length: RAYS },
		(_, k) =>
			radius *
			(turn === null
				? swings.reduce(
						(sum, { turns, size, phase }) =>
							sum + size * Math.sin(turns * k * TURN + phase),
						0.97 + 0.13 * pull({ angle: k * TURN, pulls }),
					)
				: square((k - turn) * TURN)),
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
	const ease = turn === null ? 1.04 : 1.1
	for (let pass = 0; pass < 3; pass++) {
		const before = [...reaches]
		for (let k = 0; k < RAYS; k++)
			reaches[k] = Math.min(
				before[k],
				((before.at(k - 1)! + before[(k + 1) % RAYS]) / 2) * ease,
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

function rayAt({ outline, point }: InsideParams): number {
	const [x, y] = outline.site.centre
	const angle = PLANE.angle([point[0] - x, point[1] - y])
	return ((Math.round(angle / TURN) % RAYS) + RAYS) % RAYS
}

/** The edge of the town along a run. An open run starts and ends at the water. */
function edgePath({ outline, run }: RunParams): TownPoint[] {
	const { centre, shore } = outline.site
	const path = run.rays.map((ray) => edge({ outline, ray }))
	if (run.closed) return [...path, path[0]]
	const [before, after] = [
		(run.rays[0] + RAYS - 1) % RAYS,
		(run.rays.at(-1)! + 1) % RAYS,
	].map((ray) =>
		PLANE.step({
			from: centre,
			heading: PLANE.ray(ray * TURN),
			length: Math.min(shore[ray] - 0.12, outline.reaches[ray] + 0.6),
		}),
	)
	return [before, ...path, after]
}

/** Turns a closed run so that it starts far from every gate. */
function unwind({ run, rays }: UnwindParams): Run {
	if (!run.closed) return run
	let first = run.rays[0]
	let most = -1
	for (const ray of run.rays) {
		const room = Math.min(
			...rays.map((other) => {
				const off = Math.abs(ray - other)
				return Math.min(off, RAYS - off)
			}),
		)
		if (room <= most) continue
		most = room
		first = ray
	}
	return { ...run, rays: run.rays.map((_, k) => (first + k) % RAYS) }
}

function alongOf({ path, point }: AlongParams): number {
	let best = 0
	let least = Number.POSITIVE_INFINITY
	let total = 0
	for (let k = 0; k < path.length; k++) {
		if (k) total += PLANE.length([path[k - 1], path[k]])
		const away = PLANE.length([path[k], point])
		if (away >= least) continue
		least = away
		best = total
	}
	return best
}

/** Places of the gates along a stretch of wall, one for each road or for a few that come in together. */
function gateways({ path, wanted, closed }: GatewaysParams): number[] {
	const total = PLANE.length(path)
	const margin = closed ? 0 : Math.min(1.5, total / 2)
	const places = wanted
		.map((point) =>
			Math.min(total - margin, Math.max(margin, alongOf({ path, point }))),
		)
		.sort((a, b) => a - b)
	return places.filter((at, k) => k === 0 || at - places[k - 1] > GATE_APART)
}

/** Places of the towers along a stretch of wall, with the sides that hold gates. */
function corners({ outline, run, wanted, pins, roll }: CornersParams): Side[] {
	const { dry, probe } = outline.site
	const path = edgePath({ outline, run })
	const total = PLANE.length(path)
	const gates = gateways({ path, wanted, closed: run.closed })
	const sides: Side[] = []
	const at = (length: number) => PLANE.pointAt({ path, length })
	const turns = pins.map((point) => alongOf({ path, point }))
	const wall = ({ from, to }: StretchParams) => {
		const stops = [
			from,
			...turns
				.filter((turn) => turn > from + 0.3 && turn < to - 0.3)
				.sort((a, b) => a - b),
			to,
		]
		for (let k = 1; k < stops.length; k++)
			straight({ from: stops[k - 1], to: stops[k] })
	}
	const straight = ({ from, to }: StretchParams) => {
		const pieces = Math.max(1, Math.round((to - from) / WALL_SIDE))
		const stops = Array.from({ length: pieces + 1 }, (_, k) =>
			k === 0 || k === pieces
				? from + ((to - from) * k) / pieces
				: from +
					((to - from) * (k + (pins.length ? 0 : 0.5) * (roll() - 0.5))) /
						pieces,
		)
		for (let k = 1; k < stops.length; k++) {
			const [start, end] = [at(stops[k - 1]), at(stops[k])]
			const middle = PLANE.between({ from: start, to: end, share: 0.5 })
			// A straight side that would cut across a bay goes round it instead.
			if (!dry && probe(middle) === null) {
				const round = at((stops[k - 1] + stops[k]) / 2)
				sides.push({ from: start, to: round, gate: false })
				sides.push({ from: round, to: end, gate: false })
			} else sides.push({ from: start, to: end, gate: false })
		}
	}
	let reached = 0
	for (const gate of gates) {
		const from = Math.max(reached, gate - GATE_HALF)
		const to = Math.min(total, gate + GATE_HALF)
		if (from - reached > 0.3) wall({ from: reached, to: from })
		sides.push({
			from: sides.at(-1)?.to ?? at(from),
			to: at(to),
			gate: true,
		})
		reached = to
	}
	if (total - reached > 0.3) {
		const start = sides.length
		wall({ from: reached, to: total })
		if (start && sides[start]) sides[start].from = sides[start - 1].to
	}
	if (run.closed && sides.length) sides[sides.length - 1].to = sides[0].from
	return sides
}

/** Moves the edge of the town onto the straight sides of its wall, so that houses fill the ground up to it and stay inside. */
function settle({ outline, sides }: SettleParams): void {
	const [x, y] = outline.site.centre
	const flat = ([across, up]: TownPoint) => {
		const off: TownPoint = [across - x, up - y]
		const length = PLANE.spread(off)
		const angle = PLANE.angle(off)
		return [length * Math.cos(angle), length * Math.sin(angle)]
	}
	for (const { from, to } of sides) {
		const [a, b] = [flat(from), flat(to)]
		const [runX, runY] = [b[0] - a[0], b[1] - a[1]]
		const first = Math.ceil(Math.atan2(a[1], a[0]) / TURN)
		const turn = Math.atan2(
			a[0] * b[1] - a[1] * b[0],
			a[0] * b[0] + a[1] * b[1],
		)
		const last = Math.floor((Math.atan2(a[1], a[0]) + turn) / TURN)
		for (let ray = first; ray <= last; ray++) {
			const [cos, sin] = [Math.cos(ray * TURN), Math.sin(ray * TURN)]
			const across = cos * runY - sin * runX
			if (Math.abs(across) < 1e-6) continue
			const reach = (a[0] * runY - a[1] * runX) / across
			if (reach > 0) outline.reaches[((ray % RAYS) + RAYS) % RAYS] = reach
		}
	}
}

export const CIRCUIT = {
	trace,
	squareCorners,
	edge,
	depth,
	rayAt,
	unwind,
	corners,
	settle,
}
