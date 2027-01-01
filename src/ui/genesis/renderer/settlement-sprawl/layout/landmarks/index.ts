import { GREAT_TEMPLE_GLYPHS } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/great-temples"
import { BLOCKS } from "@/ui/genesis/renderer/settlement-sprawl/layout/blocks"
import type { Yard } from "@/ui/genesis/renderer/settlement-sprawl/layout/blocks/types"
import { CIRCUIT } from "@/ui/genesis/renderer/settlement-sprawl/layout/circuit"
import { CIVIC } from "@/ui/genesis/renderer/settlement-sprawl/layout/civic"
import type {
	ApproachParams,
	CrownParams,
	GroundsParams,
	QuarterMarketParams,
	Seat,
	SeatParams,
	StandParams,
} from "@/ui/genesis/renderer/settlement-sprawl/layout/landmarks/types"
import { MONUMENTS } from "@/ui/genesis/renderer/settlement-sprawl/layout/monuments"
import { PLANE } from "@/ui/genesis/renderer/settlement-sprawl/layout/plane"
import type { TownPoint } from "@/ui/genesis/renderer/settlement-sprawl/layout/plane/types"
import { SITE } from "@/ui/genesis/renderer/settlement-sprawl/layout/site"
import type {
	Plan,
	PlannedHouse,
} from "@/ui/genesis/renderer/settlement-sprawl/layout/types"
import { WATERFRONT } from "@/ui/genesis/renderer/settlement-sprawl/layout/waterfront"
import type { SettlementStyle } from "@/ui/genesis/shared/settlement-styles/types"

/** Radii from which towns have each building, in house widths. */
const HALL_FROM = 2.6
const BELFRY_FROM = 3.2
const CATHEDRAL_FROM = 4.1
const ARENA_FROM = 3.6
/** Radius from which a city has one great temple, in most such cities, and a second market. */
const GREAT_TEMPLE_FROM = 4.9
const GREAT_TEMPLE_CHANCE = 0.8
const SECOND_MARKET_FROM = 4.6
const GREAT_TEMPLE_SIZE = { least: 1.75, most: 2.4 }
/** Chance that a large town of each style has a ground for games or fights, where it is not the usual one in four. */
const ARENAS: Partial<Record<SettlementStyle, number>> = {
	mediterranean: 0.8,
	pyramid: 0.8,
	domed: 0.4,
	yurt: 0.4,
	pueblo: 0.4,
	tibetan: 0.1,
	arctic: 0,
}
/** The great hall or sheds of a market grow with the town. */
const marketSize = (radius: number): number =>
	Math.min(1.45, 0.8 + radius * 0.13)
/** Ground that a second market wants on each side of its middle. */
const MARKET_ROOM = 0.8
/** Stalls before a second market, from the foot of its hall. */
const ROW_OF_STALLS: readonly TownPoint[] = [
	[-0.62, -0.34],
	[0, -0.44],
	[0.62, -0.34],
]
/** Stalls around the square, from its middle and against its size. */
const STALLS: readonly TownPoint[] = [
	[-0.74, 0.12],
	[0.74, 0.16],
	[-0.5, -0.5],
	[0.56, -0.56],
	[-0.2, -0.95],
]
/** Ground between a large building and an inner wall, which would hide its foot. */
const WALL_ROOM = 0.35
/** How far up the view the town wall reaches from its foot. */
const WALL_RISE = 0.35
const MARKET_EDGE = 0.55
/** A wonder is never drawn smaller than this. */
const WONDER_SIZE = { least: 1.7, most: 2.1 }
const WAYS = 20
const LEAST_ROOM = 0.45
const RISE = 0.35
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
function stand({ kind, size: wanted, least, ...params }: StandParams): Yard[] {
	const { at, room } = seat(params)
	if (room < LEAST_ROOM) return []
	const size = Math.min(wanted, Math.max(least, room / ROOM_FOR_SIZE))
	const foot: TownPoint = [at[0], at[1] - 0.3 * size]
	params.plan.marks.push({ foot, kind, size, outlying: false })
	if (kind === "keep" || kind === "cathedral" || kind === "greatTemple")
		approach({ plan: params.plan, foot })
	return [yardOf({ foot, size })]
}

/** Lays out the market: an open square with a hall at its back, and stalls around a well. */
function square({ market, outline, radius, roll, marks, hill }: Plan): Yard {
	const [x, y] = market
	const across = Math.min(1.45, 0.3 + radius * 0.22)
	const up = Math.min(0.85, 0.24 + radius * 0.12)
	const yard = { centre: [x, y + 0.05], across, up } as const
	if (radius < HALL_FROM) return yard
	const size = marketSize(radius)
	const hall = {
		foot: [x, y + up * 0.1],
		kind: "market",
		size,
		outlying: false,
	} as const
	const well = {
		foot: [x + 0.06, y - up * 0.55],
		kind: "well",
		size: 0.5,
		outlying: false,
	} as const
	const stalls = STALLS.filter(() => roll() > 0.15).map(
		([side, rise]) =>
			({
				foot: [x + side * across, y + rise * up + 0.06 * (roll() - 0.5)],
				kind: "stall",
				size: 0.58 + 0.08 * roll(),
				outlying: false,
			}) as const,
	)
	// Where the town is narrow, the market keeps only what fits on dry ground.
	marks.push(
		...[...(!hill && roll() < 0.8 ? [hall] : []), well, ...stalls].filter(
			({ foot }) => CIRCUIT.depth({ outline, point: foot }) > MARKET_EDGE,
		),
	)
	// The hall rises behind the square, and would hide whatever stood there.
	const raised = 0.3 * (size - 1)
	return {
		centre: [x, yard.centre[1] + raised],
		across,
		up: up + raised,
	}
}

/** Opens a lesser market in a quarter of a large city, with a row of stalls before its hall. */
function quarterMarket({ plan, yards }: QuarterMarketParams): Yard[] {
	const { at, room } = seat({ plan, yards, out: 0.62 })
	if (room < MARKET_ROOM) return []
	const size = Math.min(marketSize(plan.radius), room / ROOM_FOR_SIZE)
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
	const ground = yardOf({ foot, size })
	return [
		{
			centre: [ground.centre[0], ground.centre[1] - 0.15],
			across: Math.max(ground.across, 1),
			up: ground.up + 0.15,
		},
	]
}

/** Crowns a hill with the castle of a capital, or the temple of another town, inside a wall of its own. */
function crown({ plan, hill }: CrownParams): Yard {
	const { town, radius } = plan
	const { middle, across, up, rise, rim } =
		hill.terraces[hill.terraces.length - 1]
	const [x, y] = middle
	plan.marks.push({
		foot: [x, y - 0.3 * up],
		kind: town.isCapital
			? "keep"
			: radius > BELFRY_FROM
				? "cathedral"
				: "church",
		size: Math.min(1.7, 1.05 * across),
		outlying: false,
	})
	if (across > 1.7)
		for (const side of [-1, 1])
			plan.marks.push({
				foot: [x + side * 0.68 * across, y + 0.1 * up],
				kind: side > 0 ? "tall" : "gable",
				size: 0.8,
				outlying: false,
			})
	if (town.walled)
		for (let side = 1; side < rim.length; side++) {
			const [from, to] = [rim[side - 1], rim[side]]
			plan.ways.push({
				kind: to[0] > from[0] ? "wall" : "farWall",
				path: [from, to],
				outlying: false,
			})
			plan.marks.push({
				foot: from,
				kind: "turret",
				size: 0.85,
				outlying: false,
			})
		}
	const gate = PLANE.between({ from: rim[0], to: rim[1], share: 0.5 })
	if (town.walled)
		plan.marks.push({
			foot: [gate[0], gate[1] - 0.02],
			kind: "gate",
			size: 0.9,
			outlying: false,
		})
	plan.ways.push({
		kind: "steps",
		path: [[gate[0], gate[1] - rise - 0.1], gate],
		outlying: false,
	})
	const [top, bottom] = [y + up + 0.3, y - up - rise - 0.1]
	return {
		centre: [x, (top + bottom) / 2],
		across: across + 0.3,
		up: (top - bottom) / 2,
	}
}

/** Whether the town's wonder stands outside it, or has been put at the end of the breakwater. */
function isOutdoors({ town, marks }: Plan): boolean {
	const { wonder } = town
	return (
		wonder !== null &&
		(MONUMENTS.outlying.has(wonder) ||
			marks.some(({ kind }) => kind === wonder))
	)
}

/** Puts up the large buildings, a different set in each town, and returns the ground to keep clear around them and the market. */
function build(plan: Plan): Yard[] {
	const { town, radius, roll, hill } = plan
	const yards: Yard[] = [square(plan)]
	if (hill) yards.push(crown({ plan, hill }))
	const cathedral =
		radius > CATHEDRAL_FROM || (radius > BELFRY_FROM && roll() < 0.25)
	if (town.isCapital && !hill)
		yards.push(
			...stand({
				plan,
				yards,
				kind: "keep",
				size: Math.min(1.75, 1.25 + radius * 0.07),
				least: LEAST_SIZE,
				out: 0.68,
			}),
		)
	const { wonder } = town
	if (wonder && !isOutdoors(plan))
		yards.push(
			...stand({
				plan,
				yards,
				kind: wonder,
				size: WONDER_SIZE.most,
				least: WONDER_SIZE.least,
				out: WATERFRONT.wonders.some((kind) => kind === wonder) ? 0.75 : 0.5,
			}),
		)
	const great =
		radius > GREAT_TEMPLE_FROM &&
		town.style in GREAT_TEMPLE_GLYPHS.styles &&
		roll() < GREAT_TEMPLE_CHANCE
			? stand({
					plan,
					yards,
					kind: "greatTemple",
					size: GREAT_TEMPLE_SIZE.most,
					least: GREAT_TEMPLE_SIZE.least,
					out: 0.5,
				})
			: []
	yards.push(
		...great,
		...stand({
			plan,
			yards,
			kind: cathedral && !great.length ? "cathedral" : "church",
			size:
				cathedral && !great.length
					? Math.min(1.7, 1.2 + radius * 0.07)
					: Math.min(1.4, 1.05 + radius * 0.06),
			least: LEAST_SIZE,
			out: 0.36,
		}),
	)
	if (radius > BELFRY_FROM && roll() < 0.7)
		yards.push(
			...stand({
				plan,
				yards,
				kind: "belfry",
				size: 1.35,
				out: 0.34,
				least: LEAST_SIZE,
			}),
		)
	if (radius > ARENA_FROM && roll() < (ARENAS[town.style] ?? 0.25))
		yards.push(
			...stand({
				plan,
				yards,
				kind: "arena",
				size: 1.7,
				out: 0.66,
				least: LEAST_SIZE,
			}),
		)
	if (radius > SECOND_MARKET_FROM) yards.push(...quarterMarket({ plan, yards }))
	const shipyard = CIVIC.launch({ plan, yards })
	if (shipyard) yards.push(yardOf(shipyard))
	let wanted = CIVIC.allowed(plan)
	for (const choice of CIVIC.choose(plan)) {
		if (wanted < 1) break
		const taken = stand({ plan, yards, least: LEAST_SIZE, ...choice })
		if (taken.length) wanted--
		yards.push(...taken)
	}
	return yards
}

export const LANDMARKS = { build }
