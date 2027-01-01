import { BLOCKS } from "@/ui/genesis/renderer/settlement-sprawl/layout/blocks"
import type { Yard } from "@/ui/genesis/renderer/settlement-sprawl/layout/blocks/types"
import { CIRCUIT } from "@/ui/genesis/renderer/settlement-sprawl/layout/circuit"
import type {
	ApproachParams,
	GroundsParams,
	Seat,
	SeatParams,
	StandParams,
} from "@/ui/genesis/renderer/settlement-sprawl/layout/landmarks/types"
import { PLANE } from "@/ui/genesis/renderer/settlement-sprawl/layout/plane"
import type { TownPoint } from "@/ui/genesis/renderer/settlement-sprawl/layout/plane/types"
import { SITE } from "@/ui/genesis/renderer/settlement-sprawl/layout/site"
import type { Plan } from "@/ui/genesis/renderer/settlement-sprawl/layout/types"

/** Radii from which towns have each building, in house widths. */
const HALL_FROM = 2.6
const BELFRY_FROM = 3.2
const CATHEDRAL_FROM = 4.1
const WAYS = 20
const LEAST_ROOM = 0.45
const LEAST_SIZE = 1.15
/** Open ground a building wants on each side of its middle, against its size. */
const ROOM_FOR_SIZE = 0.55
/** Places along each street where a way to a building may join it. */
const STOPS = 12

/** Finds the roomiest place for a large building, near one distance from the market. */
function seat({ plan, yards, out }: SeatParams): Seat {
	const { site, outline, roll } = plan
	const spun = roll()
	let best: Seat = { at: site.centre, room: -1 }
	for (let way = 0; way < WAYS; way++)
		for (const share of [-0.2, -0.1, 0, 0.1, 0.2].map((by) => out + by)) {
			const ray = Math.round(((way + spun) * SITE.rays) / WAYS) % SITE.rays
			const at = PLANE.between({
				from: site.centre,
				to: CIRCUIT.edge({ outline, ray }),
				share,
			})
			const room = Math.min(
				CIRCUIT.depth({ outline, point: at }) * 0.9,
				...[...plan.streets, plan.innerWall].map((path) =>
					PLANE.distance({ point: at, path }),
				),
				...yards.map(
					({ centre, across }) => PLANE.length([centre, at]) - across,
				),
			)
			if (room > best.room) best = { at, room }
		}
	return best
}

/** Ground a large building keeps for itself: a court in front, and all that it would hide behind. */
function yardOf({ foot, size }: GroundsParams): Yard {
	const [front, back] = [0.5, 0.75 * size]
	return {
		centre: [foot[0], foot[1] + BLOCKS.waist + (back - front) / 2],
		across: 0.5 * size + 0.32,
		up: (front + back) / 2,
	}
}

/** Leads a street from the court of a building to the nearest one in the town. */
function approach({ plan, foot }: ApproachParams): void {
	const { streets, innerWall, town } = plan
	const from: TownPoint = [foot[0], foot[1] - 0.1]
	const to = streets
		.flatMap((path) => {
			const total = PLANE.length(path)
			return Array.from({ length: STOPS }, (_, k) =>
				PLANE.pointAt({ path, length: (total * (k + 0.5)) / STOPS }),
			)
		})
		.filter(([, up]) => up < from[1])
		.sort((a, b) => PLANE.length([from, a]) - PLANE.length([from, b]))[0]
	if (!to || !town.walled) return
	if (innerWall.length && PLANE.crossing({ path: innerWall, from, to })) return
	streets.push([from, to])
	plan.ways.push({ kind: "street", path: [from, to], outlying: false })
}

/** Puts a large building where there is room for it, smaller where room is short, and returns the ground it takes. */
function stand({ kind, size: wanted, ...params }: StandParams): Yard[] {
	const { at, room } = seat(params)
	if (room < LEAST_ROOM) return []
	const size = Math.min(wanted, Math.max(LEAST_SIZE, room / ROOM_FOR_SIZE))
	const foot: TownPoint = [at[0], at[1] - 0.3 * size]
	params.plan.marks.push({ foot, kind, size, outlying: false })
	if (kind === "keep" || kind === "cathedral")
		approach({ plan: params.plan, foot })
	return [yardOf({ foot, size })]
}

/** Puts up the large buildings, a different set in each town, and returns the ground to keep clear around them and the market. */
function build(plan: Plan): Yard[] {
	const { site, town, radius, roll } = plan
	const [x, y] = site.centre
	const room = Math.min(1.05, 0.4 + radius * 0.11)
	const yards: Yard[] = [{ centre: [x, y], across: room, up: room * 0.6 }]
	if (radius > HALL_FROM && roll() < 0.8)
		plan.marks.push({
			foot: [x, y - 0.3],
			kind: "market",
			size: 1.05,
			outlying: false,
		})
	const cathedral =
		radius > CATHEDRAL_FROM || (radius > BELFRY_FROM && roll() < 0.25)
	if (town.isCapital)
		yards.push(
			...stand({
				plan,
				yards,
				kind: "keep",
				size: Math.min(1.75, 1.25 + radius * 0.07),
				out: 0.68,
			}),
		)
	yards.push(
		...stand({
			plan,
			yards,
			kind: cathedral ? "cathedral" : "church",
			size: cathedral
				? Math.min(1.7, 1.2 + radius * 0.07)
				: Math.min(1.4, 1.05 + radius * 0.06),
			out: 0.36,
		}),
	)
	if (radius > BELFRY_FROM && roll() < 0.7)
		yards.push(...stand({ plan, yards, kind: "belfry", size: 1.35, out: 0.34 }))
	return yards
}

export const LANDMARKS = { build }
