import { BLOCKS } from "@/ui/genesis/renderer/settlement-sprawl/layout/blocks"
import { CIRCUIT } from "@/ui/genesis/renderer/settlement-sprawl/layout/circuit"
import { PLANE } from "@/ui/genesis/renderer/settlement-sprawl/layout/plane"
import type { TownPoint } from "@/ui/genesis/renderer/settlement-sprawl/layout/plane/types"
import { SITE } from "@/ui/genesis/renderer/settlement-sprawl/layout/site"
import type {
	HouseKind,
	Plan,
} from "@/ui/genesis/renderer/settlement-sprawl/layout/types"

/** Wonders that stand out in the country, and their sizes. */
const OUTLYING: ReadonlyMap<HouseKind, number> = new Map([
	["greatPyramid", 2.6],
	["sunPyramid", 2.5],
	["sphinx", 2.4],
	["stoneCircle", 2.4],
	["giantHeads", 2.3],
	["worldTree", 2.6],
	["giantBones", 2.5],
	["stoneHand", 2.3],
	["buriedGiant", 2.4],
	["crystalSpires", 2.4],
	["turtleTemple", 2.6],
	["giantSword", 2.5],
	["skyStair", 2.4],
	["stoneRing", 2.4],
	["giantMushrooms", 2.4],
	["hillArk", 2.6],
])
/** Size of one that found no room in its town. */
const TURNED_OUT = 2

/** Wonders that stand in the water, and those of them that a breakwater can carry. */
const ON_MOLES: ReadonlySet<HouseKind> = new Set(["colossus", "greatLight"])
const AFLOAT: ReadonlySet<HouseKind> = new Set([
	...ON_MOLES,
	"seaGate",
	"seaSerpent",
	"lotusPalace",
	"krakenArms",
])
const AFLOAT_SIZE = 2.1
/** How far off the town one is set in the water, in house widths. */
const REACHES = [0.9, 1.3, 1.7, 2.1, 2.5, 3, 3.5]
/** Spots that must be water: its foot, and a little to each side, before and behind. */
const WATERS: readonly TownPoint[] = [
	[0, 0],
	[-0.8, 0],
	[0.8, 0],
	[0, -0.3],
	[0, 0.5],
]
/** Spots up its height that must be clear of the town, which it would hide. */
const HEIGHTS: readonly TownPoint[] = [
	[-1.4, 0.2],
	[1.4, 0.2],
	[-1.4, 1.2],
	[1.4, 1.2],
	[0, 1.8],
]
const MOORING = 0.9
/** Headings that lead farther up the view than this end where the town's name goes. */
const NAMED_SIDE = 0.5

const isBuilt = ({ marks, town }: Plan): boolean =>
	marks.some(({ kind }) => kind === town.wonder)

/** Sets a wonder of the sea in the water beside its town, as near as there is room. */
function launch(plan: Plan): void {
	const { outline, site, town, ways, nameplate } = plan
	const { wonder } = town
	if (!wonder || !AFLOAT.has(wonder) || isBuilt(plan)) return
	const isFree = ([x, y]: TownPoint) =>
		WATERS.every(([across, up]) => site.probe([x + across, y + up]) === null) &&
		HEIGHTS.every(
			([across, up]) =>
				CIRCUIT.depth({ outline, point: [x + across, y + up] }) < -0.4,
		) &&
		ways.every(
			({ path }) => PLANE.distance({ point: [x, y], path }) > MOORING,
		) &&
		(Math.abs(nameplate.foot[0] - x) > nameplate.width / 2 + MOORING ||
			nameplate.foot[1] > y + AFLOAT_SIZE ||
			y > nameplate.foot[1] + nameplate.height)
	for (const reach of REACHES)
		for (let ray = 0; ray < SITE.rays; ray++) {
			const heading = PLANE.ray((2 * Math.PI * ray) / SITE.rays)
			const foot = PLANE.step({
				from: CIRCUIT.edge({ outline, ray }),
				heading,
				length: reach,
			})
			if (heading[1] > NAMED_SIDE || !isFree(foot)) continue
			plan.marks.push({
				foot,
				kind: wonder,
				size: AFLOAT_SIZE,
				outlying: false,
			})
			plan.grounds.push({
				foot,
				width: AFLOAT_SIZE,
				height: 0.8 * AFLOAT_SIZE,
			})
			return
		}
}

/** Puts up the wonder of a town outside it, where it belongs there or the town has no room, before farms take the ground. */
function build(plan: Plan): void {
	const { roll, radius, site, town } = plan
	const { wonder } = town
	if (!wonder || isBuilt(plan)) return
	const size = OUTLYING.get(wonder) ?? TURNED_OUT
	for (let look = 0; look < 40; look++) {
		const foot = PLANE.step({
			from: site.centre,
			heading: PLANE.ray(2 * Math.PI * roll()),
			length: radius * 1.15 + 1.6 + 0.12 * look,
		})
		if (
			!BLOCKS.free({
				plan,
				foot,
				verge: 0.4,
				width: size,
				height: 0.75 * size,
			})
		)
			continue
		plan.marks.push({ foot, kind: wonder, size, outlying: true })
		plan.grounds.push({ foot, width: size + 0.3, height: 0.8 * size })
		return
	}
}

export const MONUMENTS = {
	build,
	launch,
	isBuilt,
	outlying: OUTLYING,
	onMoles: ON_MOLES,
	afloat: AFLOAT_SIZE,
}
