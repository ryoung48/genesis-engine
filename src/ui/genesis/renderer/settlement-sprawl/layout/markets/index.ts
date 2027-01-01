import type { Yard } from "@/ui/genesis/renderer/settlement-sprawl/layout/blocks/types"
import { CIRCUIT } from "@/ui/genesis/renderer/settlement-sprawl/layout/circuit"
import type { SpreadParams } from "@/ui/genesis/renderer/settlement-sprawl/layout/markets/types"
import { PLANE } from "@/ui/genesis/renderer/settlement-sprawl/layout/plane"
import type { TownPoint } from "@/ui/genesis/renderer/settlement-sprawl/layout/plane/types"
import { SEATS } from "@/ui/genesis/renderer/settlement-sprawl/layout/seats"
import type { BuiltUpParams } from "@/ui/genesis/renderer/settlement-sprawl/layout/seats/types"
import type {
	Plan,
	PlannedHouse,
} from "@/ui/genesis/renderer/settlement-sprawl/layout/types"
import type { SettlementStyle } from "@/ui/genesis/shared/settlement-styles/types"

/** Radii from which a town has a hall or stalls, an open market besides its main one, and a second hall. */
const TRADE_FROM = 2.6
const OPEN_MARKET_FROM = 3.8
const SECOND_HALL_FROM = 4.6
/** Chance that a town large enough has another open market. */
const OPEN_MARKET_CHANCE = 0.75
/** Chance that the main square of each style is all stalls and has no hall, where it is not the usual one in four. */
const OPEN_SQUARES: Partial<Record<SettlementStyle, number>> = {
	pyramid: 0.85,
	thatched: 0.75,
	lodge: 0.75,
	polynesian: 0.75,
	pueblo: 0.75,
	yurt: 0.6,
	andean: 0.6,
	mudbrick: 0.5,
}
const USUAL_OPEN_SQUARES = 0.25
/** The great hall or sheds of a market grow with the town. */
const hallSize = (radius: number): number => Math.min(1.45, 0.8 + radius * 0.13)
/** Ground that a second hall, and an open market, want on each side of their middle. */
const HALL_ROOM = 0.8
const OPEN_ROOM = { least: 0.72, most: 1.35 }
/** Ground a hall takes on each side of its middle, against its size. */
const ROOM_FOR_SIZE = 0.55
/** Stalls before a second hall, from its foot. */
const ROW_OF_STALLS: readonly TownPoint[] = [
	[-0.62, -0.34],
	[0, -0.44],
	[0.62, -0.34],
]
/** Stalls around a square with a hall, from its middle and against its size. */
const STALLS: readonly TownPoint[] = [
	[-0.74, 0.12],
	[0.74, 0.16],
	[-0.5, -0.5],
	[0.56, -0.56],
	[-0.2, -0.95],
]
/** Room for each stall along its row, and between rows. */
const PITCH = 0.57
const ROW = 0.42
/** Share of the pitches that stand empty, and of the rest that hold only heaps of goods. */
const EMPTY = 0.15
const WARES = 0.3
const LANE = 0.16
const MARKET_EDGE = 0.55

const isInside = ({ outline }: Plan, foot: TownPoint): boolean =>
	CIRCUIT.depth({ outline, point: foot }) > MARKET_EDGE

/** Sets out rows of stalls and goods around a well, clear of the streets. */
function spread({ plan, centre, across, up }: SpreadParams): Yard {
	const { roll, marks, streets } = plan
	const [x, y] = centre
	const well: TownPoint = [x, y - 0.1]
	const rows = Math.max(2, Math.floor((2 * up) / ROW))
	const pitches = Math.max(2, Math.floor((2 * across) / PITCH))
	const set: PlannedHouse[] = [
		{ foot: well, kind: "well", size: 0.5, outlying: false },
	]
	for (let row = 0; row < rows; row++)
		for (let pitch = 0; pitch < pitches; pitch++) {
			if (roll() < EMPTY) continue
			const foot: TownPoint = [
				x +
					(pitch - (pitches - 1) / 2 + (row % 2 ? 0.2 : -0.2)) * PITCH +
					0.08 * (roll() - 0.5),
				y + ((rows - 1) / 2 - row) * ROW - 0.12 + 0.05 * (roll() - 0.5),
			]
			const wares = roll() < WARES
			const size = wares ? 0.38 : 0.56 + 0.08 * roll()
			if (PLANE.length([foot, well]) < 0.38) continue
			const point: TownPoint = [foot[0], foot[1] + 0.1]
			if (streets.some((path) => PLANE.distance({ point, path }) < LANE))
				continue
			set.push({ foot, kind: wares ? "wares" : "stall", size, outlying: false })
		}
	marks.push(...set.filter(({ foot }) => isInside(plan, foot)))
	return { centre: [x, y + 0.1], across: across + 0.2, up: up + 0.2 }
}

/** Lays out the main market where the streets meet: an open square full of stalls, or one with a hall at its back. */
function square(plan: Plan): Yard {
	const { market, radius, roll, marks, hill, town } = plan
	const [x, y] = market
	const across = Math.min(1.45, 0.3 + radius * 0.22)
	const up = Math.min(0.85, 0.24 + radius * 0.12)
	const yard = { centre: [x, y + 0.05], across, up } as const
	if (radius < TRADE_FROM) return yard
	if (hill || roll() < (OPEN_SQUARES[town.style] ?? USUAL_OPEN_SQUARES))
		return spread({ plan, centre: market, across, up })
	const size = hallSize(radius)
	const set: PlannedHouse[] = [
		{ foot: [x, y + up * 0.1], kind: "market", size, outlying: false },
		{
			foot: [x + 0.06, y - up * 0.55],
			kind: "well",
			size: 0.5,
			outlying: false,
		},
		...STALLS.filter(() => roll() > 0.15).map(
			([side, rise]): PlannedHouse => ({
				foot: [x + side * across, y + rise * up + 0.06 * (roll() - 0.5)],
				kind: "stall",
				size: 0.58 + 0.08 * roll(),
				outlying: false,
			}),
		),
	]
	// Where the town is narrow, the market keeps only what fits on dry ground.
	marks.push(...set.filter(({ foot }) => isInside(plan, foot)))
	// The hall rises behind the square, and would hide whatever stood there.
	const raised = 0.3 * (size - 1)
	return { centre: [x, yard.centre[1] + raised], across, up: up + raised }
}

/** Opens a second hall in a quarter of a large city, with a row of stalls before it. */
function hallQuarter({ plan, yards }: BuiltUpParams): Yard[] {
	const { at, room } = SEATS.find({ plan, yards, out: 0.62 })
	if (room < HALL_ROOM) return []
	const size = Math.min(hallSize(plan.radius), room / ROOM_FOR_SIZE)
	const foot: TownPoint = [at[0], at[1] - 0.1]
	plan.marks.push(
		{ foot, kind: "market", size, outlying: false },
		...ROW_OF_STALLS.map(
			([side, rise]): PlannedHouse => ({
				foot: [foot[0] + side, foot[1] + rise],
				kind: "stall",
				size: 0.58 + 0.08 * plan.roll(),
				outlying: false,
			}),
		),
	)
	const ground = SEATS.yardOf({ foot, size, court: SEATS.court.usual })
	return [
		{
			centre: [ground.centre[0], ground.centre[1] - 0.15],
			across: Math.max(ground.across, 1),
			up: ground.up + 0.15,
		},
	]
}

/** Clears an open square in another quarter, filled with stalls. */
function openQuarter({ plan, yards }: BuiltUpParams): Yard[] {
	const { at, room } = SEATS.find({ plan, yards, out: 0.55 })
	if (room < OPEN_ROOM.least) return []
	const across = Math.min(OPEN_ROOM.most, room)
	return [spread({ plan, centre: at, across, up: 0.62 * across })]
}

/** Opens the lesser markets of a city, away from its main square. */
function quarters({ plan, yards }: BuiltUpParams): Yard[] {
	const { radius, roll } = plan
	const taken: Yard[] = []
	if (radius > SECOND_HALL_FROM) taken.push(...hallQuarter({ plan, yards }))
	if (radius > OPEN_MARKET_FROM && roll() < OPEN_MARKET_CHANCE)
		taken.push(...openQuarter({ plan, yards: [...yards, ...taken] }))
	return taken
}

export const MARKETS = { square, quarters }
