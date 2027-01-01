import { CIRCUIT } from "@/ui/genesis/renderer/settlement-sprawl/layout/circuit"
import type { Run } from "@/ui/genesis/renderer/settlement-sprawl/layout/circuit/types"
import type { Entry } from "@/ui/genesis/renderer/settlement-sprawl/layout/entries/types"
import { HILL } from "@/ui/genesis/renderer/settlement-sprawl/layout/hill"
import type {
	Hill,
	Terrace,
} from "@/ui/genesis/renderer/settlement-sprawl/layout/hill/types"
import type {
	ClimbParams,
	DivertParams,
	Level,
	RaiseParams,
	Rock,
	RockParams,
	TerracesParams,
} from "@/ui/genesis/renderer/settlement-sprawl/layout/mountain/types"
import { PLANE } from "@/ui/genesis/renderer/settlement-sprawl/layout/plane"
import type { TownPoint } from "@/ui/genesis/renderer/settlement-sprawl/layout/plane/types"
import { SITE } from "@/ui/genesis/renderer/settlement-sprawl/layout/site"
import type { Plan } from "@/ui/genesis/renderer/settlement-sprawl/layout/types"

/** Rays at the back of the town that the rock takes up, and those at its middle that no road can come in by. */
const BACK = { first: 4, last: 32 }
const SHEER = { first: 11, last: 25 }
/** Gates stand below the lowest terrace, between these rays. */
const GATES = { first: 38, last: 70 }
/** How far the rock rises past the edge that the town would have had, and how much of the town it takes. */
const RISE = 0.62
const ROCK_SHARE = 0.42
/** Ground left between the rock and the sea. */
const STRAND = 0.3
/** Height of each terrace, space between them, and where the lowest starts, against the town's radius. */
const DROP = 0.4
const STEP = 1.28
const LOWEST = -0.06
const SHORTEST_EDGE = 1.3
const LOOK = 0.3
/** Clear ground below the citadel, where the stairs end. */
const LANDING = 0.2
const STROKE = 0.12

const isBack = (ray: number): boolean => ray >= BACK.first && ray <= BACK.last

/** The stretches of land that are left to wall once the rock guards the back. */
function frontRuns({ runs }: Plan["outline"]): Run[] {
	return runs.flatMap((run) => {
		if (run.wet) return [run]
		// A closed ring is opened at the rock first.
		const from = run.closed ? run.rays.indexOf(BACK.last + 1) : 0
		const rays = [...run.rays.slice(from), ...run.rays.slice(0, from)]
		const pieces: number[][] = [[]]
		for (const ray of rays)
			if (isBack(ray)) pieces.push([])
			else pieces[pieces.length - 1].push(ray)
		return pieces
			.filter(({ length }) => length > 2)
			.map((rays) => ({ wet: false, closed: false, rays }))
	})
}

/** Sends a road that comes in beside the rock round the walls to a gate below it. Returns null where the walls are in its way all along. */
function divert({ plan: { outline }, entry }: DivertParams): Entry | null {
	if (entry.ray >= GATES.first && entry.ray <= GATES.last) return entry
	const ray =
		entry.ray > SITE.rays / 4 && entry.ray < GATES.first
			? GATES.first
			: GATES.last
	const gate = CIRCUIT.edge({ outline, ray })
	const first = entry.path.findIndex((to) =>
		[0.2, 0.35, 0.5, 0.65, 0.8, 1].every(
			(share) =>
				CIRCUIT.depth({
					outline,
					point: PLANE.between({ from: gate, to, share }),
				}) < -0.1,
		),
	)
	if (first < 0) return null
	return {
		...entry,
		ray,
		at: entry.path[first],
		path: entry.path.slice(first),
		along: entry.along + entry.out * first,
	}
}

/** Draws the town's ground out at the back to make room for the rock, and returns the face of it. */
function rockOf({ plan, lean }: RaiseParams): Rock {
	const { outline, site } = plan
	const rays = Array.from(
		{ length: BACK.last - BACK.first + 1 },
		(_, k) => BACK.first + k,
	)
	const swell = rays.map((_, k) => {
		const along = k / (rays.length - 1)
		// The peak leans toward the higher ground.
		return Math.sin(Math.PI * along ** (1 + 0.5 * lean)) ** 0.8
	})
	rays.forEach((ray, k) => {
		outline.reaches[ray] = Math.min(
			outline.reaches[ray] * (1 + RISE * swell[k]),
			Math.max(outline.reaches[ray], site.shore[ray] - STRAND),
		)
	})
	const top = rays.map((ray) => CIRCUIT.edge({ outline, ray }))
	return {
		top,
		foot: top.map((to, k) =>
			PLANE.between({
				from: site.centre,
				to,
				share: 1 - ROCK_SHARE * swell[k],
			}),
		),
	}
}

/** Height of the foot of the rock over a place along the town. */
function footOver(rock: Rock, across: number): number {
	const { foot } = rock
	for (let k = 1; k < foot.length; k++) {
		const [right, left] = [foot[k - 1], foot[k]]
		if (across > right[0] || across < left[0]) continue
		const share = (right[0] - across) / (right[0] - left[0] || 1)
		return right[1] + (left[1] - right[1]) * share
	}
	return foot[0][1]
}

/** Finds the edges of the terraces, which run across the slope from one side of the town to the other. */
function levelsOf({ plan, rock, isTaken }: TerracesParams): Level[] {
	const { outline, site, radius, roll } = plan
	const [x, y] = site.centre
	const wide = Math.max(...outline.reaches)
	const highest = Math.max(...rock.foot.map(([, up]) => up))
	const levels: Level[] = []
	for (let up = y + LOWEST * radius + DROP; up < highest - 0.5; up += STEP) {
		const phase = roll() * 2 * Math.PI
		const edges: TownPoint[][] = [[]]
		for (let across = -wide; across <= wide; across += LOOK) {
			const point: TownPoint = [
				x + across,
				up +
					0.13 * Math.sin(across * 0.9 + phase) -
					0.35 * (across / wide) ** 2,
			]
			const open =
				CIRCUIT.depth({ outline, point }) > 0.3 &&
				point[1] < footOver(rock, point[0]) - 0.45 &&
				!isTaken(point)
			if (open) edges[edges.length - 1].push(point)
			else if (edges[edges.length - 1].length) edges.push([])
		}
		const long = edges.filter((edge) => PLANE.length(edge) > SHORTEST_EDGE)
		if (long.length) levels.push({ up, edges: long })
	}
	return levels
}

/** Leads a street along a terrace. */
function walk({ plan, path }: ClimbParams): void {
	plan.streets.push(path)
	plan.ways.push({ kind: "lane", path, outlying: false })
}

/** Cuts the terraces into the slope, with stairs from one to the next up to the citadel. */
function terrace(params: TerracesParams): void {
	const { plan, goal } = params
	const { site, outline, roll } = plan
	let at = plan.market
	let side = roll() < 0.5 ? 1 : -1
	for (const { up, edges } of levelsOf(params)) {
		for (const edge of edges) {
			HILL.slope({
				plan,
				edge,
				middle: site.centre,
				across: Math.max(...outline.reaches),
				rise: DROP,
			})
			plan.ways.push({ kind: "slope", path: edge, outlying: false })
			plan.barriers.push(
				edge,
				edge.map(([x, y]): TownPoint => [x, y - DROP]),
			)
		}
		if (up > goal[1] - DROP) continue
		// Each flight stands on the other side from the one below.
		const edge = edges.reduce((best, other) =>
			PLANE.length(other) > PLANE.length(best) ? other : best,
		)
		const top = PLANE.pointAt({
			path: edge,
			length: PLANE.length(edge) * (0.5 + side * (0.12 + 0.1 * roll())),
		})
		const bottom: TownPoint = [top[0], top[1] - DROP - 0.08]
		walk({ plan, path: [at, bottom] })
		plan.streets.push([bottom, top])
		plan.ways.push({ kind: "steps", path: [bottom, top], outlying: false })
		at = [top[0], top[1] + 0.1]
		side = -side
	}
	walk({ plan, path: [at, goal] })
}

/** Draws the rock: a broken ridge with a spur down from each peak, shaded on the side away from the light. */
function draw({ plan, rock, lean }: RockParams): void {
	const { roll, ways } = plan
	const { foot, top } = rock
	const last = top.length - 1
	const at = (along: number, share: number): TownPoint => {
		const place = Math.min(last, Math.max(0, along * last))
		const k = Math.min(last - 1, Math.floor(place))
		const on = (line: TownPoint[]) =>
			PLANE.between({ from: line[k], to: line[k + 1], share: place - k })
		return PLANE.between({ from: on(foot), to: on(top), share })
	}
	const line = (path: TownPoint[]) =>
		ways.push({ kind: "slope", path, outlying: false })
	const peaks = Math.max(3, Math.round(PLANE.length(top) / 2.4))
	// The highest stands over the citadel, and the rest fall away to the walls.
	const highest = 0.5 - 0.12 * lean
	const skyline = (along: number) =>
		1 -
		(0.8 * Math.abs(along - highest)) /
			(along < highest ? highest : 1 - highest)
	const ridge: TownPoint[] = [at(0, 0.05)]
	const summits: number[] = []
	for (let peak = 0; peak < peaks; peak++) {
		const along = (peak + 0.5 + 0.35 * (roll() - 0.5)) / peaks
		summits.push(along)
		ridge.push(at(along, skyline(along) * (0.9 + 0.1 * roll())))
		const gap = (peak + 1 + 0.2 * (roll() - 0.5)) / peaks
		if (peak < peaks - 1)
			ridge.push(at(gap, skyline(gap) * (0.5 + 0.2 * roll())))
	}
	ridge.push(at(1, 0.05))
	// Small breaks keep the long sides from looking ruled.
	const rough = ridge.flatMap((point, k): TownPoint[] => {
		if (!k) return [point]
		const from = ridge[k - 1]
		const jag = () => 0.14 * (roll() - 0.5)
		return [
			...[1 / 3, 2 / 3].map((share): TownPoint => {
				const [x, y] = PLANE.between({ from, to: point, share })
				return [x + jag(), y + jag()]
			}),
			point,
		]
	})
	ways.push({ kind: "ridge", path: rough, outlying: false })
	const crest = rough.toSorted((a, b) => a[0] - b[0])
	summits.forEach((along, peak) => {
		const summit = ridge[1 + 2 * peak]
		const base = at(along - 0.03 * (1 + lean), 0.02)
		const spur = [0, 0.25, 0.5, 0.78].map((share, k): TownPoint => {
			const [x, y] = PLANE.between({ from: summit, to: base, share })
			return [x + (k ? (k % 2 ? 0.09 : -0.07) : 0), y]
		})
		line(spur)
		// The line runs from right to left, so the saddle before a peak lies on its right.
		const saddle = ridge[2 * peak]
		const width = saddle[0] - summit[0]
		const strokes = Math.max(2, Math.round(width / STROKE))
		for (let stroke = 1; stroke < strokes; stroke++) {
			const share = (stroke + 0.3 * (roll() - 0.5)) / strokes
			const across = summit[0] + width * share
			const next = crest.findIndex(([x]) => x > across)
			if (next < 1) continue
			const [a, b] = [crest[next - 1], crest[next]]
			const up = a[1] + ((b[1] - a[1]) * (across - a[0])) / (b[0] - a[0] || 1)
			const deep = Math.max(0, up - footOver(rock, across))
			const length = deep * (0.75 - 0.4 * share) * (0.75 + 0.3 * roll())
			if (length > 0.12)
				line([
					[across, up - 0.05],
					[across - 0.16 * length, up - length],
				])
		}
	})
}

/** Builds a town up the side of a mountain. Returns null where roads or water come in from behind it. */
function raise({ plan, lean }: RaiseParams): Hill | null {
	const { outline, radius, site, entries } = plan
	if (
		outline.runs.some(({ wet, rays }) => wet && rays.some(isBack)) ||
		entries.some(({ ray }) => ray >= SHEER.first && ray <= SHEER.last)
	)
		return null
	const rock = rockOf({ plan, lean })
	outline.runs = frontRuns(outline)
	const diverted = entries
		.map((entry) => divert({ plan, entry }))
		.filter((entry) => entry !== null)
	if (diverted.length < entries.length) return null
	plan.entries = diverted
	const across = Math.min(1.7, Math.max(1.15, 0.28 * radius))
	const seat = site.centre[0] + 0.22 * lean * radius
	const citadel: Terrace = HILL.citadel({
		plan,
		middle: [seat, footOver(rock, seat) - 0.5 * across],
		across,
	})
	const [x, y] = citadel.middle
	const low = y - citadel.up - citadel.rise
	const market: TownPoint = [
		site.centre[0],
		site.centre[1] - 0.4 * radius * PLANE.ray(Math.PI / 2)[1],
	]
	if (
		low - LANDING < site.centre[1] ||
		CIRCUIT.depth({ outline, point: market }) < 0.9
	)
		return null
	terrace({
		plan,
		rock,
		goal: [x, low - LANDING],
		isTaken: (point) =>
			Math.abs(point[0] - x) < across + 0.45 &&
			point[1] > low - 0.35 &&
			point[1] < y + citadel.up + DROP + 0.3,
	})
	draw({ plan, rock, lean })
	// Lines to and fro over the rock, close enough together that nothing is built on it.
	plan.barriers.push(
		rock.foot.map((point, k) => (k % 2 ? rock.top[k] : point)),
		rock.foot.map((point, k) => (k % 2 ? point : rock.top[k])),
		rock.foot,
	)
	return { terraces: [citadel], foot: market }
}

export const MOUNTAIN = { raise }
