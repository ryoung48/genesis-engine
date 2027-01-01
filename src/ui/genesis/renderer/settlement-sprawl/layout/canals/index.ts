import type {
	ArcParams,
	DigParams,
	MouthParams,
	ReachOutParams,
} from "@/ui/genesis/renderer/settlement-sprawl/layout/canals/types"
import { CIRCUIT } from "@/ui/genesis/renderer/settlement-sprawl/layout/circuit"
import { PLANE } from "@/ui/genesis/renderer/settlement-sprawl/layout/plane"
import type {
	TownPath,
	TownPoint,
} from "@/ui/genesis/renderer/settlement-sprawl/layout/plane/types"
import { SITE } from "@/ui/genesis/renderer/settlement-sprawl/layout/site"
import type { Plan } from "@/ui/genesis/renderer/settlement-sprawl/layout/types"

const TURN = (2 * Math.PI) / SITE.rays
/** Radius from which a town has two rings of canals, and how far out they run. */
const TWO_RINGS_FROM = 4.2
const ONE_RING = [0.6]
const TWO_RINGS = [0.44, 0.77]
/** Canals that join the two rings, by share of the way round. */
const LINKS = [0.22, 0.5, 0.78]
/** Rays that a link keeps from the roads that come in. */
const LINK_ROOM = 4
/** A canal runs on into open water by this much, so that its mouth is open. */
const MOUTH = 0.08
const FARTHEST_MOUTH = 1.8
const WALL_ROOM = 0.22
/** Share of the waterfront, at each end, that a ring may come out on. */
const FRONT_SHARE = 0.36
/** Half the length of a footbridge, and the least space between two. */
const SPAN = 0.3
const APART = 0.55
/** Jetties keep this far from the mouth of a canal. */
const MOUTH_ROOM = 0.38

function dig({ plan, path }: DigParams): void {
	plan.barriers.push(path)
	plan.ways.push(
		{ kind: "canalBank", path, outlying: false },
		{ kind: "canal", path, outlying: false },
	)
	for (const end of [path[0], path[path.length - 1]])
		for (let k = plan.ways.length - 1; k >= 0; k--)
			if (
				plan.ways[k].kind === "pier" &&
				PLANE.distance({ point: end, path: plan.ways[k].path }) < MOUTH_ROOM
			)
				plan.ways.splice(k, 1)
}

/** Takes a canal on to the open water ahead of it, or to the town's wall when there is none. */
function reachOut({ plan, from, heading }: ReachOutParams): TownPoint {
	for (let length = 0; length < FARTHEST_MOUTH; length += 0.1) {
		const at = PLANE.step({ from, heading, length })
		if (plan.site.probe(at) === null)
			return PLANE.step({ from, heading, length: length + MOUTH })
	}
	// Inland it ends under the wall.
	return PLANE.step({
		from,
		heading,
		length: Math.max(
			0,
			CIRCUIT.depth({ outline: plan.outline, point: from }) - WALL_ROOM,
		),
	})
}

/** The way from the end of a ring round to the waterfront, or straight out to it. */
function mouth({ plan, ray, turn, length }: MouthParams): TownPath {
	const { centre, shore } = plan.site
	const front = plan.outline.runs
		.filter(({ wet }) => wet)
		.reduce((sum, { rays }) => sum + rays.length, 0)
	const path: TownPoint[] = []
	const most = Math.max(1, Math.floor(front * FRONT_SHARE))
	for (let k = 1; k <= most; k++) {
		const at = (ray + turn * k + SITE.rays) % SITE.rays
		const arrived = shore[at] <= length || k === most
		path.push(
			PLANE.step({
				from: centre,
				heading: PLANE.ray(at * TURN),
				length: arrived ? shore[at] + MOUTH : length,
			}),
		)
		if (arrived) break
	}
	return path
}

/** A canal that leaves the waterfront, runs round the town inside its wall, and comes back to the water. */
function arc({ plan, land, share }: ArcParams): TownPath {
	const { outline, site } = plan
	const [first, last] = [land[0], land[land.length - 1]]
	const end = (ray: number) => share * outline.reaches[ray]
	return [
		...mouth({ plan, ray: first, turn: -1, length: end(first) }).toReversed(),
		...land
			.filter((_, k) => k % 2 === 0 || k === land.length - 1)
			.map((ray) =>
				PLANE.between({
					from: site.centre,
					to: CIRCUIT.edge({ outline, ray }),
					share,
				}),
			),
		...mouth({ plan, ray: last, turn: 1, length: end(last) }),
	]
}

/** Digs rings of canals between the market and the walls. Returns false where the town has no waterfront for them to start from. */
function ring(plan: Plan): boolean {
	const { outline, entries, radius, site } = plan
	const front = outline.runs
		.filter(({ wet }) => wet)
		.sort((a, b) => b.rays.length - a.rays.length)[0]
	if (!front || front.closed) return false
	const start = front.rays[front.rays.length - 1] + 1
	const land = Array.from(
		{ length: SITE.rays - front.rays.length },
		(_, k) => (start + k) % SITE.rays,
	)
	const shares = radius > TWO_RINGS_FROM ? TWO_RINGS : ONE_RING
	for (const share of shares) dig({ plan, path: arc({ plan, land, share }) })
	if (shares.length < 2) return true
	for (const link of LINKS) {
		const ray = land[Math.round(link * (land.length - 1))]
		const near = entries.some(({ ray: other }) => {
			const off = Math.abs(ray - other)
			return Math.min(off, SITE.rays - off) < LINK_ROOM
		})
		if (near) continue
		const to = CIRCUIT.edge({ outline, ray })
		dig({
			plan,
			path: shares.map((share) =>
				PLANE.between({ from: site.centre, to, share }),
			),
		})
	}
	return true
}

/** Digs a canal where a planned town would have a lesser street. */
function straight({ plan, path: [from, to] }: DigParams): void {
	const heading = PLANE.heading([from, to])
	dig({
		plan,
		path: [
			reachOut({ plan, from, heading: [-heading[0], -heading[1]] }),
			reachOut({ plan, from: to, heading }),
		],
	})
}

/** Carries every street over the canals it meets. */
function span(plan: Plan): void {
	const canals = plan.ways.filter(({ kind }) => kind === "canal")
	const built: TownPoint[] = []
	for (const street of plan.streets)
		for (let piece = 1; piece < street.length; piece++) {
			const [from, to] = [street[piece - 1], street[piece]]
			const heading = PLANE.heading([from, to])
			for (const { path } of canals)
				for (let k = 1; k < path.length; k++) {
					const at = PLANE.crossing({
						path: [path[k - 1], path[k]],
						from,
						to,
					})
					if (!at || built.some((other) => PLANE.length([other, at]) < APART))
						continue
					built.push(at)
					plan.ways.push({
						kind: "footbridge",
						path: [-SPAN, SPAN].map((length) =>
							PLANE.step({ from: at, heading, length }),
						),
						outlying: false,
					})
				}
		}
}

export const CANALS = { ring, straight, span }
