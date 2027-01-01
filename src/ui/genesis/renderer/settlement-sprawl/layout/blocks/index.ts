import type {
	FillBlocksParams,
	FillParams,
	FitsParams,
	RibbonParams,
	RoomParams,
	TakenParams,
} from "@/ui/genesis/renderer/settlement-sprawl/layout/blocks/types"
import { CIRCUIT } from "@/ui/genesis/renderer/settlement-sprawl/layout/circuit"
import { PLANE } from "@/ui/genesis/renderer/settlement-sprawl/layout/plane"
import type { TownPoint } from "@/ui/genesis/renderer/settlement-sprawl/layout/plane/types"
import type {
	HouseKind,
	Plan,
} from "@/ui/genesis/renderer/settlement-sprawl/layout/types"

/** Houses stand in close rows with a little ground between: room for each along its row, and between rows. */
const PLOT = 0.72
const ROW = 0.46
/** Height of a house's middle over its foot. */
const WAIST = 0.26
/** Clear ground inside a town wall, and outside it. */
const INNER_LANE = 0.4
const OUTER_LANE = 0.75
const STREET_VERGE = 0.33
const LANE_VERGE = 0.28
const INNER_WALL_VERGE = 0.62
const ROAD_VERGE = 0.42
/** One house in so many is a parish church. */
const CHURCH_EVERY = 70

const waist = ([x, y]: TownPoint): TownPoint => [x, y + WAIST]

function plain({ roll }: Plan): HouseKind {
	const pick = roll()
	if (pick < 0.3) return "gable"
	if (pick < 0.58) return "gableLeft"
	if (pick < 0.74) return "long"
	return pick < 0.88 ? "terrace" : "tall"
}

function clearOfPaths({ foot, plan, verge }: FitsParams): boolean {
	const point = waist(foot)
	return [
		...plan.streets,
		...plan.roads,
		plan.innerWall,
		...plan.barriers,
	].every((path) => PLANE.distance({ point, path }) > verge)
}

const taken = ({ foot, yards }: TakenParams): boolean =>
	yards.some(
		({ centre, across, up }) =>
			((foot[0] - centre[0]) / across) ** 4 +
				((foot[1] + WAIST - centre[1]) / up) ** 4 <
			1,
	)

/** Fills the even blocks of a planned town, each with a yard between its two rows. */
function fillBlocks({ plan, yards, lattice }: FillBlocksParams): void {
	const { outline, roll, site } = plan
	const { at, blocks } = lattice
	// From the far side of the view to the near one, block by block.
	for (let b = blocks - 1; b >= -blocks; b--)
		for (let a = -blocks; a < blocks; a++)
			for (const row of [0.66, 0.26])
				for (const column of [0.22, 0.5, 0.78]) {
					const middle = at([a + column, b + row])
					const foot: TownPoint = [
						middle[0] + 0.05 * (roll() - 0.5),
						middle[1] - WAIST + 0.04 * (roll() - 0.5),
					]
					if (
						CIRCUIT.depth({ outline, point: waist(foot) }) < INNER_LANE ||
						taken({ foot, yards }) ||
						!clearOfPaths({ foot, plan, verge: LANE_VERGE }) ||
						PLANE.distance({ point: waist(foot), path: plan.innerWall }) <
							INNER_WALL_VERGE ||
						roll() < 0.07 ||
						(!site.dry && site.probe(foot) === null)
					)
						continue
					plan.marks.push({
						foot,
						kind: plain(plan),
						size: 0.9 + 0.1 * roll(),
						outlying: false,
					})
				}
}

/** Fills the town with rows of houses, broken by its streets, its market and its larger buildings. */
function fill({ plan, yards }: FillParams): void {
	const { outline, roll, site, town, lattice } = plan
	if (lattice) return fillBlocks({ plan, yards, lattice })
	const [x, y] = site.centre
	const high = Math.max(...outline.reaches)
	const phase = roll() * 2 * Math.PI
	const lane = town.walled ? INNER_LANE : 0.2
	let built = 0
	for (let up = high; up > -high; up -= ROW) {
		const start = -high + PLOT * roll()
		for (let across = start; across < high; across += PLOT) {
			const foot: TownPoint = [
				x + across + 0.1 * (roll() - 0.5),
				y + up + 0.2 * Math.sin(across * 0.7 + phase) + 0.07 * (roll() - 0.5),
			]
			const depth = CIRCUIT.depth({ outline, point: waist(foot) })
			if (depth < lane) continue
			if (taken({ foot, yards })) continue
			if (!clearOfPaths({ foot, plan, verge: STREET_VERGE })) continue
			// Yards and gardens open up toward the edge.
			const edge = 1 - Math.min(1, depth / plan.radius)
			if (roll() < 0.06 + (town.walled ? 0.06 : 0.45) * edge ** 3) continue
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

/** Whether a drawing of this size can stand in the country around the town. */
function free({ foot, plan, verge, width, height }: RoomParams): boolean {
	const [x, y] = foot
	const middle: TownPoint = [x, y + height / 2]
	const clear = verge + Math.min(width, height) / 2 - WAIST
	return (
		[
			middle,
			[x - width / 2, y] as const,
			[x + width / 2, y] as const,
			[x, y + height] as const,
		].every(
			(point) =>
				plan.quarters.every(
					(outline) => CIRCUIT.depth({ outline, point }) < -OUTER_LANE,
				) && plan.site.probe(point) !== null,
		) &&
		[...plan.streets, ...plan.roads, ...plan.barriers].every(
			(path) => PLANE.distance({ point: middle, path }) > clear,
		) &&
		[
			plan.nameplate,
			...plan.grounds,
			...plan.marks.map(({ foot, size }) => ({
				foot,
				width: 0.8 * size,
				height: 0.5 * size,
			})),
		].every(
			(other) =>
				Math.abs(other.foot[0] - x) > (other.width + width) / 2 ||
				other.foot[1] - y > height ||
				y - other.foot[1] > other.height,
		)
	)
}

/** Strings a suburb along a road, closest together near the gate. */
function ribbon({ plan, path }: RibbonParams): void {
	const { roll } = plan
	const total = Math.min(PLANE.length(path), 2.4 + plan.radius * 0.75)
	for (let along = 0.5; along < total; along += 0.4)
		for (const side of [-1, 1]) {
			if (roll() < 0.12 + 0.75 * (along / total)) continue
			const point = PLANE.pointAt({ path, length: along })
			const [x, y] = PLANE.heading([
				point,
				PLANE.pointAt({ path, length: along + 0.3 }),
			])
			// Past the house's own half width or height, whichever lies across the road.
			const off = (0.16 + 0.44 * Math.abs(y) + 0.38 * Math.abs(x)) * side
			const foot: TownPoint = [point[0] - y * off, point[1] + x * off - WAIST]
			if (
				free({ foot, plan, verge: ROAD_VERGE - 0.12, width: 0.7, height: 0.42 })
			)
				plan.marks.push({
					foot,
					kind: plain(plan),
					size: 0.84 + 0.12 * roll(),
					outlying: true,
				})
		}
}

export const BLOCKS = { fill, ribbon, free, plain, waist: WAIST }
