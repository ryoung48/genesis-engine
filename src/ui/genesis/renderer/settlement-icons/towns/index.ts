import { SOLIDS } from "@/ui/genesis/renderer/settlement-icons/solids"
import type {
	Point,
	Solid,
} from "@/ui/genesis/renderer/settlement-icons/solids/types"
import type {
	EncloseParams,
	Enclosure,
	Lots,
	TownBuilders,
	TownDetail,
	TownParams,
	TownPlan,
} from "@/ui/genesis/renderer/settlement-icons/towns/types"
import type { TownStyle } from "@/ui/genesis/renderer/settlement-icons/types"

const { block, drum, gate, hall, house, pennant, wall } = SOLIDS

const HEXAGON: readonly Point[] = [
	[-0.22, 1],
	[-1, 0.42],
	[-0.86, -0.5],
	[-0.3, -1],
	[0.5, -0.9],
	[1, -0.2],
	[0.9, 0.55],
	[0.22, 1],
]

const BUILDERS: Record<TownStyle, TownBuilders> = {
	gabled: {
		home: ({ at, scale: k, detail, index }) => [
			house({
				at,
				z: 0,
				len: 27 * k,
				wide: 20 * k,
				high: 24 * k,
				rise: 25 * k,
				turned: index % 2 === 1,
				detailed: detail === "full",
				chimney: index % 2 === 0,
				timbered: index % 3 === 1,
				tiled: false,
			}),
		],
		landmark: ({ at, scale: k, detail }) => [
			house({
				at,
				z: 0,
				len: 30 * k,
				wide: 19 * k,
				high: 38 * k,
				rise: 30 * k,
				turned: false,
				detailed: detail === "full",
				chimney: false,
				timbered: false,
				tiled: false,
			}),
			block({
				at: [at[0] + 25 * k, at[1] + 16 * k],
				z: 0,
				half: 13 * k,
				high: 58 * k,
				top: "pyramid",
				rise: 44 * k,
				door: true,
			}),
		],
		seat: ({ at: [x, y], scale: k }) => [
			drum({
				at: [x - 31 * k, y - 4 * k],
				z: 0,
				r: 14 * k,
				high: 54 * k,
				top: "cone",
				rise: 36 * k,
				finial: false,
				door: false,
			}),
			block({
				at: [x, y],
				z: 0,
				half: 27 * k,
				high: 62 * k,
				top: "battlement",
				rise: 8 * k,
				door: true,
			}),
			drum({
				at: [x + 31 * k, y + 2 * k],
				z: 0,
				r: 14 * k,
				high: 64 * k,
				top: "cone",
				rise: 38 * k,
				finial: false,
				door: false,
			}),
			pennant({ at: [x, y + 1], z: 56 * k, high: 52 * k }),
		],
		tower: ({ at, scale: k }) => [
			drum({
				at,
				z: 0,
				r: 17 * k,
				high: 42 * k,
				top: "cone",
				rise: 36 * k,
				finial: false,
				door: false,
			}),
		],
		gate: ({ at, scale: k }) => [
			gate({ at, z: 0, half: 21 * k, high: 36 * k, top: "battlement" }),
		],
		corners: [
			[-0.34, 0.94],
			[-1, 0],
			[-0.34, -0.94],
			[0.42, -0.9],
			[1, 0],
			[0.34, 0.94],
		],
		rounded: true,
		toothed: true,
	},
	mediterranean: {
		home: ({ at, scale: k, detail, index }) => [
			house({
				at,
				z: 0,
				len: 28 * k,
				wide: 21 * k,
				high: 27 * k,
				rise: 14 * k,
				turned: index % 3 !== 1,
				detailed: detail === "full",
				chimney: false,
				timbered: false,
				tiled: true,
			}),
		],
		landmark: ({ at, scale: k }) => [
			drum({
				at,
				z: 0,
				r: 32 * k,
				high: 34 * k,
				top: "dome",
				rise: 36 * k,
				finial: true,
				door: true,
			}),
		],
		seat: ({ at: [x, y], scale: k, detail }) => [
			block({
				at: [x + 40 * k, y - 10 * k],
				z: 0,
				half: 11 * k,
				high: 74 * k,
				top: "pyramid",
				rise: 16 * k,
				door: false,
			}),
			drum({
				at: [x - 4 * k, y - 8 * k],
				z: 24 * k,
				r: 29 * k,
				high: 26 * k,
				top: "dome",
				rise: 34 * k,
				finial: false,
				door: false,
			}),
			house({
				at: [x, y + 6 * k],
				z: 0,
				len: 38 * k,
				wide: 19 * k,
				high: 26 * k,
				rise: 13 * k,
				turned: true,
				detailed: detail === "full",
				chimney: false,
				timbered: false,
				tiled: true,
			}),
			pennant({ at: [x - 4 * k, y - 7 * k], z: 82 * k, high: 40 * k }),
		],
		tower: ({ at, scale: k }) => [
			block({
				at,
				z: 0,
				half: 15 * k,
				high: 46 * k,
				top: "pyramid",
				rise: 16 * k,
				door: false,
			}),
		],
		gate: ({ at, scale: k }) => [
			gate({ at, z: 0, half: 23 * k, high: 38 * k, top: "tiles" }),
		],
		corners: HEXAGON,
		rounded: false,
		toothed: false,
	},
	domed: {
		home: ({ at, scale: k, index }) => [
			block({
				at,
				z: 0,
				half: (index % 3 === 1 ? 26 : 23) * k,
				high: (index % 2 ? 30 : 36) * k,
				top: "flat",
				rise: 3 * k,
				door: true,
			}),
		],
		landmark: ({ at, scale: k }) => [
			block({
				at,
				z: 0,
				half: 27 * k,
				high: 42 * k,
				top: "flat",
				rise: 0,
				door: true,
			}),
			drum({
				at: [at[0], at[1] + 1],
				z: 42 * k,
				r: 22 * k,
				high: 5 * k,
				top: "dome",
				rise: 32 * k,
				finial: true,
				door: false,
			}),
		],
		seat: ({ at: [x, y], scale: k }) => [
			...[-1, 1].map((side) =>
				drum({
					at: [x + side * 46 * k, y - 6 * k],
					z: 0,
					r: 8 * k,
					high: 76 * k,
					top: "dome",
					rise: 15 * k,
					finial: true,
					door: false,
				}),
			),
			block({
				at: [x, y],
				z: 0,
				half: 34 * k,
				high: 38 * k,
				top: "flat",
				rise: 0,
				door: true,
			}),
			drum({
				at: [x, y + 1],
				z: 38 * k,
				r: 28 * k,
				high: 10 * k,
				top: "dome",
				rise: 38 * k,
				finial: false,
				door: false,
			}),
			pennant({ at: [x, y + 2], z: 85 * k, high: 36 * k }),
		],
		tower: ({ at, scale: k }) => [
			block({
				at,
				z: 0,
				half: 16 * k,
				high: 42 * k,
				top: "pyramid",
				rise: 13 * k,
				door: false,
			}),
		],
		gate: ({ at, scale: k }) => [
			gate({ at, z: 0, half: 25 * k, high: 42 * k, top: "battlement" }),
		],
		corners: HEXAGON,
		rounded: false,
		toothed: false,
	},
	pagoda: {
		home: ({ at, scale: k, detail, index }) => [
			hall({
				at,
				z: 0,
				len: 26 * k,
				wide: 17 * k,
				high: 22 * k,
				rise: 24 * k,
				turned: index % 2 === 0,
				detailed: detail === "full",
			}),
		],
		landmark: ({ at, scale: k, detail }) => [
			hall({
				at,
				z: 0,
				len: 32 * k,
				wide: 21 * k,
				high: 30 * k,
				rise: 32 * k,
				turned: true,
				detailed: detail === "full",
			}),
		],
		seat: ({ at, scale: k, detail }) => [
			...[0, 1, 2].map((tier) =>
				hall({
					at: [at[0], at[1] + tier * 0.1],
					z: tier * 27 * k,
					len: (29 - 6 * tier) * k,
					wide: (25 - 5 * tier) * k,
					high: 21 * k,
					rise: (tier === 2 ? 28 : 15) * k,
					turned: false,
					detailed: detail === "full" && tier === 0,
				}),
			),
			pennant({ at: [at[0], at[1] + 1], z: 100 * k, high: 32 * k }),
		],
		tower: ({ at, scale: k }) => [
			hall({
				at,
				z: 0,
				len: 14 * k,
				wide: 14 * k,
				high: 40 * k,
				rise: 20 * k,
				turned: false,
				detailed: false,
			}),
		],
		gate: ({ at, scale: k }) => [
			gate({ at, z: 0, half: 27 * k, high: 32 * k, top: "eaves" }),
		],
		corners: [
			[-0.95, 0.86],
			[-0.78, -0.86],
			[0.78, -0.86],
			[0.95, 0.86],
		],
		rounded: false,
		toothed: false,
	},
}

const ENCLOSURES: Record<TownDetail, Enclosure> = {
	full: { middle: [0, 24], size: [128, 90], high: 24, towerScale: 0.74 },
	simple: { middle: [0, 14], size: [70, 48], high: 19, towerScale: 0.74 },
}

const OPEN_LOTS: Record<TownDetail, Lots> = {
	full: {
		seat: [4, -26],
		seatScale: 1,
		homes: [
			[-84, 14],
			[84, 14],
			[30, 78],
		],
		homeScale: 1.05,
	},
	simple: {
		seat: [6, 12],
		seatScale: 0.76,
		homes: [
			[-42, 32],
			[38, 44],
		],
		homeScale: 0.82,
	},
}

const WALLED_LOTS: Record<TownDetail, Lots> = {
	full: {
		seat: [30, -2],
		seatScale: 0.85,
		homes: [
			[-50, -16],
			[-82, 30],
			[-18, 40],
			[84, 30],
			[40, 66],
		],
		homeScale: 0.64,
	},
	simple: {
		seat: [18, 4],
		seatScale: 0.58,
		homes: [[-30, 14]],
		homeScale: 0.5,
	},
}

const ROAD: Solid = {
	depth: -1_000,
	faces: [
		{
			path: "M-46 100 C-66 74 -8 66 -22 44 C-32 30 -14 22 2 14",
			fill: null,
			line: "earth",
			weight: 2.6,
		},
	],
}

/** The simple drawing keeps only the towers at the sides and the front corners. */
const hasSideTower = ([x, y]: Point) => Math.abs(x) > 0.7 && y >= -0.1

const ARC_STEPS = 8

function enclose({ builders, enclosure, detail }: EncloseParams): Solid[] {
	const { middle, size, high, towerScale } = enclosure
	const place = ([x, y]: Point): Point => [
		middle[0] + x * size[0],
		middle[1] + y * size[1],
	]
	const { corners, rounded, toothed } = builders
	const spots = corners.map(place)
	const walls = corners.map((from, k) => {
		const to = corners[(k + 1) % corners.length]
		const start = Math.atan2(from[1], from[0])
		const end = Math.atan2(to[1], to[0])
		const turn = (end - start + 2 * Math.PI) % (2 * Math.PI)
		const line = rounded
			? Array.from({ length: ARC_STEPS + 1 }, (_, step) => {
					const angle = start + (turn * step) / ARC_STEPS
					return place([Math.cos(angle), Math.sin(angle)])
				})
			: [spots[k], spots[(k + 1) % spots.length]]
		return {
			line,
			middle,
			high,
			near: from[1] + to[1] > 0,
			toothed: toothed && detail === "full",
		}
	})
	const front: Point = [
		middle[0],
		Math.max(...spots.map(([, y]) => y)) + (rounded ? size[1] * 0.06 : 0),
	]
	const yard: Solid = {
		depth: -Infinity,
		faces: [
			{
				path: `M${walls
					.flatMap(({ line }) => line)
					.map((point) => point.join(" "))
					.join(" L")} Z`,
				fill: "yard",
				line: null,
				weight: 0,
			},
		],
	}
	return [
		yard,
		...walls.map((shape) => wall(shape)),
		...spots
			.filter((_at, k) => detail === "full" || hasSideTower(corners[k]))
			.flatMap((at) => builders.tower({ at, scale: towerScale, detail })),
		...builders.gate({ at: front, scale: towerScale, detail }),
	]
}

function plan({ key: { style, kind, walled }, detail }: TownParams): TownPlan {
	const builders = BUILDERS[style as TownStyle]
	const enclosure = ENCLOSURES[detail]
	const lots = (walled ? WALLED_LOTS : OPEN_LOTS)[detail]
	const seat = kind === "capital" ? builders.seat : builders.landmark
	const solids = [
		...seat({ at: lots.seat, scale: lots.seatScale, detail }),
		...lots.homes.flatMap((at, index) =>
			builders.home({ at, scale: lots.homeScale, detail, index }),
		),
		...(detail === "full" ? [ROAD] : []),
		...(walled ? enclose({ builders, enclosure, detail }) : []),
	]
	return {
		reach: detail === "full" ? 160 : 90,
		ground: enclosure.middle,
		groundSize: enclosure.size,
		solids: solids.sort((a, b) => a.depth - b.depth),
	}
}

export const TOWNS = { plan }
