import type {
	ArchParams,
	BlockShape,
	CurveParams,
	DrumShape,
	Face,
	FaceStyle,
	GateShape,
	HouseShape,
	LocalPoint,
	Paint,
	PennantShape,
	Point,
	RoofedShape,
	Solid,
	ToothedLineParams,
	WallShape,
} from "@/ui/genesis/renderer/settlement-icons/solids/types"

const ACROSS = 0.87
const DOWN = 0.5
const THIN = 0.5
const BEAM = 0.8

const FILLED: Omit<FaceStyle, "fill"> = { line: "ink", weight: 1 }

const round = (value: number) => Math.round(value * 10) / 10
const open = (points: readonly Point[]) =>
	`M${points.map(([x, y]) => `${round(x)} ${round(y)}`).join(" L")}`
const closed = (points: readonly Point[]) => `${open(points)} Z`

function solid({
	points,
	fill,
}: {
	points: readonly Point[]
	fill: Paint
}): Face {
	return { path: closed(points), fill, ...FILLED }
}

function stroke({
	points,
	line,
}: {
	points: readonly Point[]
	line: Paint
}): Face {
	return {
		path: open(points),
		fill: null,
		line,
		weight: line === "trim" ? BEAM : THIN,
	}
}

const between = (a: Point, b: Point, share: number): Point => [
	a[0] + (b[0] - a[0]) * share,
	a[1] + (b[1] - a[1]) * share,
]
const lifted = ([x, y]: Point, by: number): Point => [x, y - by]

function curve({ from, bend, to }: CurveParams): Point[] {
	return Array.from({ length: 7 }, (_, k) =>
		between(between(from, bend, k / 6), between(bend, to, k / 6), k / 6),
	)
}

function toothed({ from, to, teeth, tall }: ToothedLineParams): Point[] {
	const steps = teeth * 2 - 1
	return Array.from({ length: steps }, (_, k) => {
		const by = k % 2 ? 0 : tall
		return [
			lifted(between(from, to, k / steps), by),
			lifted(between(from, to, (k + 1) / steps), by),
		]
	}).flat()
}

function arch({ on, along, half, from, tall }: ArchParams): Face {
	const top = Array.from({ length: 6 }, (_, k) => {
		const angle = (Math.PI * k) / 5
		return on(
			along - half * Math.cos(angle),
			from + tall - half + half * Math.sin(angle),
		)
	})
	return {
		path: closed([on(along - half, from), ...top, on(along + half, from)]),
		fill: "door",
		line: "ink",
		weight: THIN,
	}
}

function frame({
	at: [x, y],
	z: base,
	turned,
}: Pick<RoofedShape, "at" | "z" | "turned">): (point: LocalPoint) => Point {
	return ({ s, t, z }) => {
		const right = turned ? t : s
		const left = turned ? s : t
		return [x + (right - left) * ACROSS, y + (right + left) * DOWN - base - z]
	}
}

function openings(shape: RoofedShape): Face[] {
	const { len, wide, high, detailed } = shape
	const on = frame(shape)
	const end = (along: number, z: number) => on({ s: len, t: along, z })
	const side = (along: number, z: number) => on({ s: along, t: wide, z })
	const door = arch({
		on: end,
		along: 0,
		half: wide * 0.24,
		from: 0,
		tall: high * 0.72,
	})
	if (!detailed) return [door]
	const window = {
		on: side,
		half: len * 0.09,
		from: high * 0.4,
		tall: high * 0.3,
	}
	return [
		door,
		arch({ ...window, along: -len * 0.45 }),
		arch({ ...window, along: len * 0.4 }),
	]
}

function house(shape: HouseShape): Solid {
	const { at, len, wide, high, rise, turned, detailed, tiled } = shape
	const on = frame(shape)
	const over = wide * 0.16
	const drop = (rise * over) / wide
	const ridge = high + rise
	const gable = turned ? "wall" : "wallShade"
	const side = turned ? "wallShade" : "wall"
	const slope = (t: number): Point[] => [
		on({ s: -len - over, t: 0, z: ridge }),
		on({ s: len + over, t: 0, z: ridge }),
		on({ s: len + over, t, z: high - drop }),
		on({ s: -len - over, t, z: high - drop }),
	]
	const front = slope(wide + over)
	const [ridgeFar, ridgeNear, eaveNear, eaveFar] = front
	const faces: Face[] = [
		solid({ points: slope(-wide - over), fill: turned ? "roof" : "roofShade" }),
		solid({
			points: [
				on({ s: -len, t: wide, z: 0 }),
				on({ s: len, t: wide, z: 0 }),
				on({ s: len, t: wide, z: high }),
				on({ s: -len, t: wide, z: high }),
			],
			fill: side,
		}),
		solid({
			points: [
				on({ s: len, t: wide, z: 0 }),
				on({ s: len, t: -wide, z: 0 }),
				on({ s: len, t: -wide, z: high }),
				on({ s: len, t: 0, z: ridge }),
				on({ s: len, t: wide, z: high }),
			],
			fill: gable,
		}),
	]
	if (shape.timbered && detailed) {
		const beam = (a: LocalPoint, b: LocalPoint) =>
			stroke({ points: [on(a), on(b)], line: "trim" })
		faces.push(
			beam({ s: len, t: wide, z: high }, { s: len, t: -wide, z: high }),
			beam({ s: len, t: wide, z: 0 }, { s: len, t: wide * 0.45, z: high }),
			beam({ s: len, t: -wide, z: 0 }, { s: len, t: -wide * 0.45, z: high }),
			beam({ s: len, t: 0, z: high }, { s: len, t: 0, z: ridge }),
			beam({ s: -len, t: wide, z: 0 }, { s: -len * 0.6, t: wide, z: high }),
			beam({ s: len, t: wide, z: 0 }, { s: len * 0.6, t: wide, z: high }),
			beam({ s: 0, t: wide, z: 0 }, { s: 0, t: wide, z: high }),
		)
	}
	faces.push(
		...openings(shape),
		solid({ points: front, fill: turned ? "roofShade" : "roof" }),
	)
	if (detailed) {
		const courses = tiled ? [0.36, 0.7] : [0.5]
		for (const share of courses)
			faces.push(
				stroke({
					points: [
						between(ridgeFar, eaveFar, share),
						between(ridgeNear, eaveNear, share),
					],
					line: "ink",
				}),
			)
		for (const share of tiled ? [0.2, 0.4, 0.6, 0.8] : [0.3, 0.7]) {
			const top = between(ridgeFar, ridgeNear, share)
			const bottom = between(eaveFar, eaveNear, share)
			faces.push(
				stroke({
					points: tiled
						? [top, bottom]
						: [between(top, bottom, share), between(top, bottom, share + 0.25)],
					line: "ink",
				}),
			)
		}
	}
	if (shape.chimney) {
		const foot = on({ s: -len * 0.35, t: 0, z: ridge - rise * 0.25 })
		const half = wide * 0.2
		faces.push(
			solid({
				points: [
					[foot[0] - half, foot[1]],
					[foot[0] - half, foot[1] - rise * 0.75],
					[foot[0] + half, foot[1] - rise * 0.75],
					[foot[0] + half, foot[1]],
				],
				fill: "wall",
			}),
		)
	}
	return { depth: at[1], casts: true, faces }
}

/** A hall under a hipped roof whose eaves sag and turn up at the corners. */
function hall(shape: RoofedShape): Solid {
	const { at, len, wide, high, rise, turned, detailed } = shape
	const on = frame(shape)
	const over = wide * 0.42
	const tip = rise * 0.3
	const ridge = high + rise
	const reach = len * 0.62
	const top = (end: number) => on({ s: end * reach, t: 0, z: ridge })
	const corner = (end: number, edge: number) =>
		on({ s: end * (len + over), t: edge * (wide + over), z: high + tip })
	const hip = (end: number, edge: number) =>
		curve({
			from: top(end),
			bend: on({
				s: (end * (reach + len)) / 2,
				t: (edge * wide) / 2,
				z: high + rise * 0.28,
			}),
			to: corner(end, edge),
		})
	const eave = (from: Point, to: Point) =>
		curve({ from, bend: lifted(between(from, to, 0.5), -tip * 1.9), to })
	const long = (edge: number): Point[] => [
		...hip(1, edge),
		...eave(corner(1, edge), corner(-1, edge)),
		...hip(-1, edge).reverse(),
	]
	const short = (end: number): Point[] => [
		...hip(end, 1),
		...eave(corner(end, 1), corner(end, -1)),
		...hip(end, -1).reverse(),
	]
	const lit = turned ? "roofShade" : "roof"
	const dark = turned ? "roof" : "roofShade"
	const sideWall = [-len, len].map((s) => on({ s, t: wide, z: 0 }))
	const endWall = [wide, -wide].map((t) => on({ s: len, t, z: 0 }))
	const wall = (line: Point[], fill: Paint) =>
		solid({
			points: [...line, lifted(line[1], high), lifted(line[0], high)],
			fill,
		})
	const posts = [sideWall, endWall].flatMap(([from, to]) =>
		[0.33, 0.67].map((share) => {
			const foot = between(from, to, share)
			return stroke({ points: [foot, lifted(foot, high)], line: "trim" })
		}),
	)
	const near = eave(corner(1, 1), corner(-1, 1))
	const ribs = [1, 2, 3, 4, 5].map((k) =>
		stroke({
			points: [
				between(top(1), top(-1), k / 6),
				between(between(top(1), top(-1), k / 6), near[k], 0.85),
			],
			line: "ink",
		}),
	)
	return {
		depth: at[1],
		casts: true,
		faces: [
			solid({ points: long(-1), fill: dark }),
			solid({ points: short(-1), fill: lit }),
			wall(sideWall, turned ? "wallShade" : "wall"),
			wall(endWall, turned ? "wall" : "wallShade"),
			...(detailed ? posts : []),
			...openings({ ...shape, detailed: false }),
			solid({ points: long(1), fill: lit }),
			solid({ points: short(1), fill: dark }),
			...(detailed ? ribs : []),
		],
	}
}

function block(shape: BlockShape): Solid {
	const { at, half, high, top, rise } = shape
	const on = frame({ ...shape, turned: false })
	const corners = (reach: number, z: number): Point[] => [
		on({ s: -reach, t: reach, z }),
		on({ s: reach, t: reach, z }),
		on({ s: reach, t: -reach, z }),
		on({ s: -reach, t: -reach, z }),
	]
	const [left, near, right] = corners(half, 0)
	const crest = (from: Point, to: Point): Point[] =>
		top === "battlement"
			? toothed({
					from: lifted(from, high),
					to: lifted(to, high),
					teeth: 3,
					tall: rise,
				})
			: [lifted(from, high), lifted(to, high)]
	const faces: Face[] = [
		solid({ points: corners(half, high), fill: "wall" }),
		solid({ points: [left, ...crest(left, near), near], fill: "wall" }),
		solid({ points: [near, ...crest(near, right), right], fill: "wallShade" }),
	]
	if (shape.door)
		faces.push(
			arch({
				on: (along, z) => on({ s: half, t: along, z }),
				along: 0,
				half: half * 0.24,
				from: 0,
				tall: high * 0.62,
			}),
		)
	if (top === "flat")
		faces.push({
			path: closed(corners(half * 0.74, high - rise)),
			fill: "wallShade",
			line: "ink",
			weight: THIN,
		})
	else
		faces.push(
			arch({
				on: (along, z) => on({ s: along, t: half, z }),
				along: 0,
				half: half * 0.17,
				from: high * 0.55,
				tall: high * 0.22,
			}),
		)
	if (top === "pyramid") {
		const [west, south, east] = corners(half * 1.25, high)
		const peak = on({ s: 0, t: 0, z: high + rise })
		faces.push(
			solid({ points: [west, peak, south], fill: "roof" }),
			solid({ points: [south, peak, east], fill: "roofShade" }),
		)
	}
	return { depth: at[1], casts: true, faces }
}

function drum(shape: DrumShape): Solid {
	const { at, z, r, high, top, rise, finial } = shape
	const x = at[0]
	const foot = at[1] - z
	const rim = foot - high
	const over = top === "battlement" ? r : r * 1.14
	const flat = 0.5
	const cut = 0.3
	const dip = Math.sqrt(1 - cut * cut)
	const arc = (radius: number, tall: number, sweep: 0 | 1) =>
		`A${round(radius)} ${round(tall)} 0 0 ${sweep}`
	const plain = (path: string, fill: Paint): Face => ({
		path,
		fill,
		line: null,
		weight: 0,
	})
	const cutX = x + r * cut
	const shadeX = x + over * cut
	const faces: Face[] = [
		plain(
			`M${x - r} ${foot} ${arc(r, r * flat, 0)} ${x + r} ${foot} L${x + r} ${rim} L${x - r} ${rim} Z`,
			"wall",
		),
		plain(
			`M${cutX} ${foot + r * flat * dip} ${arc(r, r * flat, 0)} ${x + r} ${foot} L${x + r} ${rim} L${cutX} ${rim} Z`,
			"wallShade",
		),
		{
			path: `M${x - r} ${rim} L${x - r} ${foot} ${arc(r, r * flat, 0)} ${x + r} ${foot} L${x + r} ${rim}`,
			fill: null,
			...FILLED,
		},
	]
	const flatOn = (along: number, up: number): Point => [
		x + along,
		foot + r * flat * 0.9 - up,
	]
	if (shape.door)
		faces.push(
			arch({
				on: flatOn,
				along: -r * 0.1,
				half: r * 0.2,
				from: 0,
				tall: high * 0.7,
			}),
		)
	else
		faces.push(
			arch({
				on: flatOn,
				along: -r * 0.25,
				half: r * 0.13,
				from: high * 0.5,
				tall: high * 0.22,
			}),
		)
	if (top === "battlement") {
		const lip = Array.from({ length: 10 }, (_, k): Point => {
			const angle = Math.PI - (Math.PI * k) / 9
			return [x + r * Math.cos(angle), rim + r * flat * Math.sin(angle)]
		})
		const crest = lip.flatMap((point, k) => [
			lifted(point, k % 2 ? 0 : rise),
			lifted(lip[Math.min(k + 1, 9)], k % 2 ? 0 : rise),
		])
		faces.push(
			{
				path: `M${x - r} ${rim - rise} ${arc(r, r * flat, 1)} ${x + r} ${rim - rise} ${arc(r, r * flat, 1)} ${x - r} ${rim - rise} Z`,
				fill: "wallShade",
				...FILLED,
			},
			solid({ points: [...crest, ...[...lip].reverse()], fill: "wall" }),
		)
	} else {
		const peak = rim - rise
		const crown =
			top === "dome"
				? `${arc(over, rise, 1)} ${x + over} ${rim}`
				: `L${x} ${peak} L${x + over} ${rim}`
		const shadeTop =
			top === "dome"
				? `M${shadeX} ${rim - rise * dip} ${arc(over, rise, 1)} ${x + over} ${rim}`
				: `M${x} ${peak} L${x + over} ${rim}`
		const under = `${arc(over, over * flat, 1)}`
		const outline = `M${x - over} ${rim} ${crown} ${under} ${x - over} ${rim} Z`
		faces.push(
			plain(outline, "roof"),
			plain(
				`${shadeTop} ${under} ${shadeX} ${rim + over * flat * dip} Z`,
				"roofShade",
			),
			{ path: outline, fill: null, ...FILLED },
		)
		if (finial)
			faces.push({
				path: `M${x} ${peak} L${x} ${peak - rise * 0.35}`,
				fill: null,
				...FILLED,
			})
	}
	return { depth: at[1], casts: true, faces }
}

/** A gatehouse seen square on, in the middle of the near wall. */
function gate({ at, z, half, high, top }: GateShape): Solid {
	const [x, y] = at
	const on = (along: number, up: number): Point => [x + along, y - z - up]
	const crest =
		top === "battlement"
			? toothed({
					from: on(-half, high),
					to: on(half, high),
					teeth: 4,
					tall: high * 0.14,
				})
			: [on(-half, high), on(half, high)]
	const faces: Face[] = [
		solid({
			points: [on(-half, 0), ...crest, on(half, 0)],
			fill: "wall",
		}),
		arch({ on, along: 0, half: half * 0.45, from: 0, tall: high * 0.68 }),
	]
	if (top === "tiles")
		faces.push(
			solid({
				points: [
					on(-half * 1.12, high * 0.96),
					on(-half * 0.85, high * 1.22),
					on(half * 0.85, high * 1.22),
					on(half * 1.12, high * 0.96),
				],
				fill: "roof",
			}),
		)
	if (top === "eaves") {
		const edge = (side: number) =>
			curve({
				from: on(side * half * 0.7, high * 1.6),
				bend: on(side * half * 0.85, high * 1.08),
				to: on(side * half * 1.55, high * 1.12),
			})
		faces.push(
			solid({
				points: [
					...edge(-1).reverse(),
					...edge(1),
					...curve({
						from: on(half * 1.55, high * 1.12),
						bend: on(0, high * 0.8),
						to: on(-half * 1.55, high * 1.12),
					}),
				],
				fill: "roof",
			}),
		)
	}
	return { depth: y, casts: false, faces }
}

const WALL_THICK = 0.07

function wall({ line, middle, high, near, toothed: teeth }: WallShape): Solid {
	const inner = line.map((point) => between(point, middle, WALL_THICK))
	const outerTop = line.map((point) => lifted(point, high))
	const innerTop = inner.map((point) => lifted(point, high))
	const foot = near ? line : inner
	const head = near ? outerTop : innerTop
	const mid = between(line[0], line[line.length - 1], 0.5)
	const shaded = near === mid[0] > middle[0]
	const crest = (edge: readonly Point[]): Point[] =>
		teeth
			? edge.slice(1).flatMap((to, k) =>
					toothed({
						from: edge[k],
						to,
						teeth: Math.max(
							2,
							Math.round(
								Math.hypot(to[0] - edge[k][0], to[1] - edge[k][1]) / 11,
							),
						),
						tall: high * 0.2,
					}),
				)
			: [...edge]
	const strip = solid({
		points: [...outerTop, ...[...innerTop].reverse()],
		fill: "wall",
	})
	const face = solid({
		points: [...foot, ...crest(head).reverse()],
		fill: shaded ? "wallShade" : "wall",
	})
	const farCrest = solid({
		points: [...crest(outerTop), ...[...outerTop].reverse()],
		fill: "wallShade",
	})
	return {
		casts: false,
		depth: near
			? Math.max(...line.map(([, y]) => y)) - 1
			: Math.min(...line.map(([, y]) => y)),
		faces: near ? [strip, face] : [...(teeth ? [farCrest] : []), strip, face],
	}
}

function pennant({ at, z, high }: PennantShape): Solid {
	const [x, y] = at
	const foot = y - z
	return {
		depth: y + 0.1,
		casts: false,
		faces: [
			{
				path: `M${x} ${foot} L${x} ${foot - high}`,
				fill: null,
				...FILLED,
			},
			solid({
				points: [
					[x, foot - high],
					[x + high * 0.85, foot - high * 0.76],
					[x, foot - high * 0.5],
				],
				fill: "flag",
			}),
		],
	}
}

export const SOLIDS = { block, drum, gate, hall, house, pennant, wall }
