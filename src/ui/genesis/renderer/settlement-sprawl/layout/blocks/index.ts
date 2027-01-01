import type {
	FillParams,
	FitsParams,
	RibbonParams,
} from "@/ui/genesis/renderer/settlement-sprawl/layout/blocks/types"
import { CIRCUIT } from "@/ui/genesis/renderer/settlement-sprawl/layout/circuit"
import { PLANE } from "@/ui/genesis/renderer/settlement-sprawl/layout/plane"
import type { TownPoint } from "@/ui/genesis/renderer/settlement-sprawl/layout/plane/types"
import type {
	HouseKind,
	Plan,
} from "@/ui/genesis/renderer/settlement-sprawl/layout/types"

/** Houses stand in rows, wall to wall: room for each along its row, and between rows. */
const PLOT = 0.79
const ROW = 0.56
/** Height of a house's middle over its foot. */
const WAIST = 0.26
/** Clear ground inside a town wall, and outside it. */
const INNER_LANE = 0.62
const OUTER_LANE = 0.75
const STREET_VERGE = 0.5
const ROAD_VERGE = 0.52
/** One house in so many is a parish church. */
const CHURCH_EVERY = 34

const waist = ([x, y]: TownPoint): TownPoint => [x, y + WAIST]

function plain({ roll }: Plan): HouseKind {
	const pick = roll()
	if (pick < 0.34) return "gable"
	if (pick < 0.66) return "gableLeft"
	return pick < 0.9 ? "long" : "tall"
}

function clearOfPaths({ foot, plan, verge }: FitsParams): boolean {
	const point = waist(foot)
	return [...plan.streets, ...plan.roads].every(
		(path) => PLANE.distance({ point, path }) > verge,
	)
}

/** Fills the town with rows of houses, broken by its streets, its market and its larger buildings. */
function fill({ plan, yards }: FillParams): void {
	const { outline, roll, site, town } = plan
	const [x, y] = site.centre
	const high = Math.max(...outline.reaches)
	const phase = roll() * 2 * Math.PI
	const lane = town.walled ? INNER_LANE : 0.25
	let built = 0
	for (let up = high; up > -high; up -= ROW) {
		const start = -high + PLOT * roll()
		for (let across = start; across < high; across += PLOT) {
			const foot: TownPoint = [
				x + across + 0.1 * (roll() - 0.5),
				y + up + 0.14 * Math.sin(across * 0.8 + phase) + 0.07 * (roll() - 0.5),
			]
			const depth = CIRCUIT.depth({ outline, point: waist(foot) })
			if (depth < lane) continue
			if (
				yards.some(
					({ centre, across, up }) =>
						Math.hypot(
							(foot[0] - centre[0]) / across,
							(foot[1] + WAIST - centre[1]) / up,
						) < 1,
				)
			)
				continue
			if (!clearOfPaths({ foot, plan, verge: STREET_VERGE })) continue
			// Yards and gardens open up toward the edge.
			const edge = 1 - Math.min(1, depth / plan.radius)
			if (roll() < 0.02 + (town.walled ? 0.2 : 0.5) * edge ** 3) continue
			if (!site.dry && site.probe(foot) === null) continue
			built++
			const church = built % CHURCH_EVERY === 0
			plan.marks.push({
				foot,
				kind: church ? "church" : plain(plan),
				size: church ? 1.1 : 0.9 + 0.14 * roll(),
				outlying: false,
			})
		}
	}
}

function free({ foot, plan, verge }: FitsParams): boolean {
	return (
		CIRCUIT.depth({ outline: plan.outline, point: waist(foot) }) <
			-OUTER_LANE &&
		clearOfPaths({ foot, plan, verge }) &&
		plan.marks.every(
			({ foot: [x, y], size }) =>
				Math.hypot((x - foot[0]) / 0.85, (y - foot[1]) / 0.6) > size,
		) &&
		[
			foot,
			[foot[0] - 0.5, foot[1]] as const,
			[foot[0] + 0.5, foot[1]] as const,
			[foot[0], foot[1] + 0.55] as const,
		].every((point) => plan.site.probe(point) !== null)
	)
}

/** Strings a suburb along a road, closest together near the gate. */
function ribbon({ plan, path }: RibbonParams): void {
	const { roll } = plan
	const total = PLANE.length(path)
	for (let along = 0.5; along < total * 0.85; along += 0.45)
		for (const side of [-1, 1]) {
			if (roll() < 0.3 + 0.55 * (along / total)) continue
			const point = PLANE.pointAt({ path, length: along })
			const [x, y] = PLANE.heading([
				point,
				PLANE.pointAt({ path, length: along + 0.3 }),
			])
			// Past the house's own half width or height, whichever lies across the road.
			const off = (0.16 + 0.44 * Math.abs(y) + 0.38 * Math.abs(x)) * side
			const foot: TownPoint = [point[0] - y * off, point[1] + x * off - WAIST]
			if (free({ foot, plan, verge: ROAD_VERGE - 0.1 }))
				plan.marks.push({
					foot,
					kind: plain(plan),
					size: 0.84 + 0.12 * roll(),
					outlying: true,
				})
		}
}

/** Scatters farms and ploughed strips in the country around the town. */
function farms(plan: Plan): void {
	const { roll, site, radius } = plan
	const wanted = Math.round(2 + radius * 0.9)
	for (let farm = 0; farm < wanted; farm++) {
		const middle = PLANE.step({
			from: site.centre,
			heading: PLANE.ray(roll() * 2 * Math.PI),
			length: radius * (1.35 + 0.45 * roll()) + 0.8,
		})
		const houses = 1 + Math.floor(roll() * 3)
		const field = roll() < 0.65
		for (let k = 0; k < houses + (field ? 1 : 0); k++) {
			const last = k === houses
			const foot: TownPoint = [
				middle[0] + 0.86 * k + (last ? 0.3 : 0),
				middle[1] + 0.3 * (roll() - 0.5),
			]
			if (free({ foot, plan, verge: last ? 0.9 : ROAD_VERGE }))
				plan.marks.push({
					foot,
					kind: last ? "field" : plain(plan),
					size: last ? 1.3 + 0.4 * roll() : 0.86 + 0.12 * roll(),
					outlying: true,
				})
		}
	}
}

export const BLOCKS = { fill, ribbon, farms }
