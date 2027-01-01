import { CIVIC_GLYPHS } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/civic"
import { CIRCUIT } from "@/ui/genesis/renderer/settlement-sprawl/layout/circuit"
import type {
	CivicChoice,
	CivicRule,
	LaunchParams,
	MakeWayParams,
	Shipyard,
} from "@/ui/genesis/renderer/settlement-sprawl/layout/civic/types"
import { PLANE } from "@/ui/genesis/renderer/settlement-sprawl/layout/plane"
import type {
	TownPath,
	TownPoint,
} from "@/ui/genesis/renderer/settlement-sprawl/layout/plane/types"
import type { Plan } from "@/ui/genesis/renderer/settlement-sprawl/layout/types"

/** Radius at which a city has room for its first public building, and how much more each other one takes. */
const FIRST_FROM = 3.7
const EACH = 1.1
const RULES: readonly CivicRule[] = [
	{
		kind: "university",
		size: 1.6,
		out: 0.6,
		from: 4.3,
		usual: 0.5,
		known: { domed: 0.8, gabled: 0.65 },
	},
	{
		kind: "bathhouse",
		size: 1.4,
		out: 0.55,
		from: 3.7,
		usual: 0.35,
		known: {
			mediterranean: 0.8,
			domed: 0.8,
			towerhouse: 0.8,
			japanese: 0.7,
			indic: 0.6,
		},
	},
	{
		kind: "theatre",
		size: 1.6,
		out: 0.7,
		from: 3.7,
		usual: 0.35,
		known: { mediterranean: 0.8, pagoda: 0.5, domed: 0.2 },
	},
	{
		kind: "park",
		size: 1.6,
		out: 0.72,
		from: 3.7,
		usual: 0.45,
		known: { japanese: 0.7, pagoda: 0.7, domed: 0.6 },
	},
]
const YARD_FROM = 3.6
const YARD_CHANCE = 0.6
const YARD_SIZE = 1.55
/** Share of the quay, at each end, that is left to the towers and the breakwater. */
const QUAY_ENDS = 0.18
/** Least ground around the middle of a shipyard, and least water around its slip, in house widths. */
const YARD_ROOM = 0.6
const SLIP_ROOM = 0.6
const SLIP = 0.85
/** A boat this close to a jetty belongs to it. */
const BERTH = 0.8

const allowed = ({ radius }: Plan): number =>
	Math.max(0, Math.floor((radius - FIRST_FROM) / EACH) + 1)

/** The public buildings that a city would like, in the order it would build them. */
function choose({ radius, roll, town }: Plan): CivicChoice[] {
	const { style } = town
	return RULES.filter(
		({ kind, from }) => radius >= from && CIVIC_GLYPHS.isBuilt({ kind, style }),
	)
		.map((rule) => ({
			rule,
			margin: (rule.known[style] ?? rule.usual) - roll(),
		}))
		.filter(({ margin }) => margin > 0)
		.sort((a, b) => b.margin - a.margin)
		.map(({ rule: { kind, size, out } }) => ({ kind, size, out }))
}

/** Takes up the jetties and boats that lie too close to a slip. */
function makeWay({ plan, slip }: MakeWayParams): void {
	const { ways, marks } = plan
	const crowds = (path: TownPath) =>
		slip.some((point) => PLANE.distance({ point, path }) < SLIP_ROOM) ||
		path.some((point) => PLANE.distance({ point, path: slip }) < SLIP_ROOM)
	const piers = ways.filter(({ kind, path }) => kind === "pier" && crowds(path))
	for (const pier of piers) ways.splice(ways.indexOf(pier), 1)
	const boats = marks.filter(
		({ kind, foot }) =>
			(kind === "skiff" || kind === "ship") &&
			[slip, ...piers.map(({ path }) => path)].some(
				(path) => PLANE.distance({ point: foot, path }) < BERTH,
			),
	)
	for (const boat of boats) marks.splice(marks.indexOf(boat), 1)
}

/** Lays down a ship on the waterfront of a port, with a slip to launch it from. */
function launch({ plan, yards }: LaunchParams): Shipyard | null {
	const { site, outline, radius, roll, town, ways, marks } = plan
	if (radius < YARD_FROM) return null
	if (!CIVIC_GLYPHS.isBuilt({ kind: "shipyard", style: town.style }))
		return null
	const quays = ways.filter(
		({ kind, path }) =>
			kind === "quay" &&
			CIRCUIT.depth({ outline, point: path[path.length >> 1] }) > -1,
	)
	if (!quays.length || roll() > YARD_CHANCE) return null
	const inTheWay = [
		...plan.streets,
		...plan.barriers,
		...ways
			.filter(({ kind }) => kind === "wall" || kind === "farWall")
			.map(({ path }) => path),
	]
	const fixed = ways
		.filter(({ kind }) => kind === "mole" || kind === "bridge")
		.map(({ path }) => path)
	const dry = (point: TownPoint) => site.probe(point) !== null
	let best: { foot: TownPoint; slip: TownPoint[] } | null = null
	let most = YARD_ROOM
	for (const { path } of quays) {
		const total = PLANE.length(path)
		for (let share = QUAY_ENDS; share <= 1 - QUAY_ENDS; share += 0.04) {
			const shore = PLANE.pointAt({ path, length: share * total })
			const heading = PLANE.heading([site.centre, shore])
			const middle = PLANE.step({
				from: shore,
				heading,
				length: -0.55 * YARD_SIZE,
			})
			const foot: TownPoint = [middle[0], middle[1] - 0.3 * YARD_SIZE]
			const end = PLANE.step({ from: shore, heading, length: SLIP })
			const grounded = [-0.42, 0.42].every((side) =>
				[0, 0.5].every((up) =>
					dry([foot[0] + side * YARD_SIZE, foot[1] + up * YARD_SIZE]),
				),
			)
			if (!grounded || dry(end)) continue
			const slipRoom = Math.min(
				...fixed.map((other) =>
					Math.min(
						PLANE.distance({ point: end, path: other }),
						PLANE.distance({ point: shore, path: other }),
					),
				),
				...marks
					.filter(({ kind }) => kind !== "skiff" && kind !== "ship")
					.map((mark) => PLANE.length([mark.foot, end])),
			)
			if (slipRoom < SLIP_ROOM) continue
			const room = Math.min(
				...inTheWay.map((other) =>
					PLANE.distance({ point: middle, path: other }),
				),
				...yards.map(
					({ centre, across }) => PLANE.length([centre, middle]) - across,
				),
			)
			if (room > most) {
				most = room
				best = { foot, slip: [shore, end] }
			}
		}
	}
	if (!best) return null
	const shipyard: Shipyard = {
		foot: best.foot,
		kind: "shipyard",
		size: YARD_SIZE,
		outlying: false,
	}
	makeWay({ plan, slip: best.slip })
	marks.push(shipyard)
	ways.push({ kind: "pier", path: best.slip, outlying: false })
	return shipyard
}

export const CIVIC = { allowed, choose, launch }
