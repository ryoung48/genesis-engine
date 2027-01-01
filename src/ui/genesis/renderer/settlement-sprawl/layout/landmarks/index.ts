import type { Yard } from "@/ui/genesis/renderer/settlement-sprawl/layout/blocks/types"
import { CIRCUIT } from "@/ui/genesis/renderer/settlement-sprawl/layout/circuit"
import type {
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
const WAYS = 14
const LEAST_ROOM = 0.45

/** Finds the roomiest place for a large building, near one distance from the market. */
function seat({ plan, yards, out }: SeatParams): Seat {
	const { site, outline, roll } = plan
	const spun = roll()
	let best: Seat = { at: site.centre, room: -1 }
	for (let way = 0; way < WAYS; way++)
		for (const share of [out - 0.14, out, out + 0.14]) {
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

/** Puts a large building where there is room for it, and returns the ground it takes. */
function stand({ kind, size, ...params }: StandParams): Yard[] {
	const { at, room } = seat(params)
	if (room < LEAST_ROOM) return []
	const foot: TownPoint = [at[0], at[1] - 0.25 * size]
	params.plan.marks.push({ foot, kind, size, outlying: false })
	return [
		{
			centre: [at[0], at[1] + 0.04 * size],
			across: 0.62 * size,
			up: 0.42 * size,
		},
	]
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
				size: Math.min(2, 1.35 + radius * 0.09),
				out: 0.68,
			}),
		)
	yards.push(
		...stand({
			plan,
			yards,
			kind: cathedral ? "cathedral" : "church",
			size: cathedral
				? Math.min(1.95, 1.3 + radius * 0.08)
				: Math.min(1.4, 1.05 + radius * 0.06),
			out: 0.36,
		}),
	)
	if (radius > BELFRY_FROM && roll() < 0.7)
		yards.push(...stand({ plan, yards, kind: "belfry", size: 1.35, out: 0.34 }))
	return yards
}

export const LANDMARKS = { build }
