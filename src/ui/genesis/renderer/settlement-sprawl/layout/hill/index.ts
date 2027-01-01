import { CIRCUIT } from "@/ui/genesis/renderer/settlement-sprawl/layout/circuit"
import type {
	AroundParams,
	CitadelParams,
	Hill,
	ShapeParams,
	SlopeParams,
	Terrace,
	TerraceParams,
} from "@/ui/genesis/renderer/settlement-sprawl/layout/hill/types"
import { PLANE } from "@/ui/genesis/renderer/settlement-sprawl/layout/plane"
import type {
	TownPath,
	TownPoint,
} from "@/ui/genesis/renderer/settlement-sprawl/layout/plane/types"
import type { Plan } from "@/ui/genesis/renderer/settlement-sprawl/layout/types"

/** Radius from which a hill has a lower step with houses on it. */
const STEPPED_FROM = 4.6
const CITADEL_SIDES = 9
const STEP_SIDES = 15
/** Space between the strokes that shade a slope, and how far it spreads toward its foot. */
const STROKE = 0.17
const SPREAD = 0.16
/** Ground between the hill and the edge of the town. */
const ROOM = 0.7
/** Where to try the hill, from the middle of the town and against its radius. */
const SEATS: readonly TownPoint[] = [
	[0, 0.17],
	[0, 0.08],
	[-0.15, 0.14],
	[0.15, 0.14],
	[0, 0.25],
	[-0.25, 0.2],
	[0.25, 0.2],
]
/** Clear ground that streets leave around the hill. */
const BERTH = 0.45

function terrace({ roll, sides, ...shape }: TerraceParams): Terrace {
	const { middle, across, up } = shape
	const rim = Array.from({ length: sides }, (_, k): TownPoint => {
		// The nearest side stays level, for the gate.
		const loose = k === 0 || k === sides - 1 ? 0 : 1
		const turn = (2 * Math.PI) / sides
		const angle = -Math.PI / 2 + (k + 0.5 + 0.3 * loose * (roll() - 0.5)) * turn
		const reach = 1 + 0.12 * loose * (roll() - 0.5)
		return [
			middle[0] + across * reach * Math.cos(angle),
			middle[1] + up * reach * Math.sin(angle),
		]
	})
	return { ...shape, rim: [rim[sides - 1], ...rim] }
}

function citadel({ plan, middle, across }: CitadelParams): Terrace {
	return terrace({
		middle,
		across,
		up: 0.6 * across,
		rise: 0.72,
		sides: CITADEL_SIDES,
		roll: plan.roll,
	})
}

/** Shapes a hill on one spot: a citadel, on a lower step where the town has room for one. */
function shape({ plan, middle: [x, y], stepped }: ShapeParams): Hill {
	const { radius, roll } = plan
	const across = Math.min(2.4, Math.max(1.3, 0.35 * radius))
	if (!stepped) {
		const top = citadel({ plan, middle: [x, y], across })
		return {
			terraces: [top],
			foot: [x, top.middle[1] - top.up - top.rise - 0.62],
		}
	}
	const step = terrace({
		middle: [x, y],
		across: 0.62 * radius,
		up: 0.36 * radius,
		rise: 0.5,
		sides: STEP_SIDES,
		roll,
	})
	return {
		terraces: [
			step,
			citadel({
				plan,
				middle: [
					x + 0.16 * radius * (roll() - 0.5),
					step.middle[1] + step.up - 0.6 * across - 0.45,
				],
				across,
			}),
		],
		foot: [x, step.middle[1] - step.up - step.rise - 0.72],
	}
}

/** Raises the height that a hilltop town stands around, or returns null where the town has no room for one. */
function raise(plan: Plan): Hill | null {
	const { outline, site, radius } = plan
	const fits = ({ terraces: [{ rim, rise }], foot }: Hill) =>
		[...rim, ...rim.map(([x, y]): TownPoint => [x, y - rise]), foot].every(
			(point) => CIRCUIT.depth({ outline, point }) > ROOM,
		)
	for (const stepped of radius > STEPPED_FROM ? [true, false] : [false])
		for (const [across, up] of SEATS) {
			const hill = shape({
				plan,
				middle: [
					site.centre[0] + across * radius,
					site.centre[1] + up * radius,
				],
				stepped,
			})
			if (fits(hill)) return hill
		}
	return null
}

/** The near half of the edge of a terrace, from left to right. */
function brow({ rim, middle }: Terrace): TownPath {
	return rim
		.slice(0, -1)
		.filter(([, up]) => up <= middle[1])
		.sort((a, b) => a[0] - b[0])
}

/** Shades the drop below an edge with strokes that run down it. */
function slope({ plan, edge, middle, across, rise }: SlopeParams): void {
	const { roll } = plan
	const total = PLANE.length(edge)
	const strokes = Math.max(1, Math.round(total / STROKE))
	for (let stroke = 0; stroke <= strokes; stroke++) {
		const from = PLANE.pointAt({
			path: edge,
			length: (total * (stroke + 0.3 * (roll() - 0.5))) / strokes,
		})
		const lean = (from[0] - middle[0]) / across
		// Slopes run out toward the sides.
		const drop =
			rise * (0.62 + 0.38 * roll()) * (1 - 0.55 * Math.abs(lean) ** 3)
		plan.ways.push({
			kind: "slope",
			path: [from, [from[0] + lean * SPREAD * across * drop, from[1] - drop]],
			outlying: false,
		})
	}
}

/** Shades the slopes of a hill, and draws the edge where no wall stands on it. */
function shade(plan: Plan): void {
	const { hill, town } = plan
	hill?.terraces.forEach((step, k) => {
		slope({ plan, edge: brow(step), ...step })
		if (!town.walled || k < hill.terraces.length - 1)
			plan.ways.push({ kind: "slope", path: step.rim, outlying: false })
	})
}

/** Where nothing ordinary can stand: the edges of the terraces and the feet of their slopes. */
function barriers({ terraces }: Hill): TownPath[] {
	return terraces.flatMap((step) => {
		const near = brow(step)
		return [
			step.rim,
			...[0.5, 1].map((share) =>
				near.map(([x, y]): TownPoint => [x, y - share * step.rise]),
			),
		]
	})
}

/** A way from the edge of the town to the foot of its hill, round the side where the hill is in between. */
function around({ hill, from }: AroundParams): TownPath {
	const { middle, across, up, rise } = hill.terraces[0]
	const y = middle[1] - rise / 2
	const [wide, high] = [across + BERTH, up + rise / 2 + BERTH * 0.7]
	const blocked = [0.2, 0.35, 0.5, 0.65, 0.8].some((share) => {
		const [px, py] = PLANE.between({ from, to: hill.foot, share })
		return ((px - middle[0]) / wide) ** 2 + ((py - y) / high) ** 2 < 1
	})
	if (!blocked) return [from, hill.foot]
	const side = from[0] < middle[0] ? -1 : 1
	const corners = [0.35, 0, -0.5]
		.map(
			(turn): TownPoint => [
				middle[0] + side * wide * Math.cos(turn * Math.PI * 0.75),
				y + high * Math.sin(turn * Math.PI * 0.75),
			],
		)
		.filter(([, up]) => up < from[1])
	return [from, ...corners, hill.foot]
}

export const HILL = { raise, citadel, shade, slope, barriers, around }
