import { BLOCKS } from "@/ui/genesis/renderer/settlement-sprawl/layout/blocks"
import type { Yard } from "@/ui/genesis/renderer/settlement-sprawl/layout/blocks/types"
import { CIRCUIT } from "@/ui/genesis/renderer/settlement-sprawl/layout/circuit"
import { PLANE } from "@/ui/genesis/renderer/settlement-sprawl/layout/plane"
import type {
	GroundsParams,
	Seat,
	SeatParams,
} from "@/ui/genesis/renderer/settlement-sprawl/layout/seats/types"
import { SITE } from "@/ui/genesis/renderer/settlement-sprawl/layout/site"

/** Ground between a large building and an inner wall, which would hide its foot. */
const WALL_ROOM = 0.35
/** How far up the view the town wall reaches from its foot. */
const WALL_RISE = 0.35
/** Open ground before a building, in house widths; a wonder's is deep enough that no house hides its foot. */
const COURT = { usual: 0.5, wonder: 0.95 }
const WAYS = 20
const RISE = 0.35

/** Finds the roomiest place for a large building, near one distance from the market. */
function find({ plan, yards, out }: SeatParams): Seat {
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
				// Its walls rise up the view, over whatever edge lies beyond.
				CIRCUIT.depth({ outline, point: [at[0], at[1] + RISE] }) * 0.9,
				// A wall on the near side stands in front of whatever is close behind it.
				CIRCUIT.depth({ outline, point: [at[0], at[1] - WALL_RISE] }) * 0.9,
				PLANE.distance({ point: at, path: plan.innerWall }) - WALL_ROOM,
				...[...plan.streets, ...plan.barriers].map((path) =>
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
function yardOf({ foot, size, court }: GroundsParams): Yard {
	const [front, back] = [court, 0.75 * size]
	return {
		centre: [foot[0], foot[1] + BLOCKS.waist + (back - front) / 2],
		across: 0.5 * size + 0.32,
		up: (front + back) / 2,
	}
}

export const SEATS = { find, yardOf, court: COURT }
