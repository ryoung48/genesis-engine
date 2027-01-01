import { BLOCKS } from "@/ui/genesis/renderer/settlement-sprawl/layout/blocks"
import { CIRCUIT } from "@/ui/genesis/renderer/settlement-sprawl/layout/circuit"
import { PLANE } from "@/ui/genesis/renderer/settlement-sprawl/layout/plane"
import type {
	TownPath,
	TownPoint,
} from "@/ui/genesis/renderer/settlement-sprawl/layout/plane/types"
import { SITE } from "@/ui/genesis/renderer/settlement-sprawl/layout/site"
import type {
	HouseKind,
	Plan,
} from "@/ui/genesis/renderer/settlement-sprawl/layout/types"
import type { SettlementStyle } from "@/ui/genesis/shared/settlement-styles/types"

const TURN = (2 * Math.PI) / SITE.rays
/** Radius from which towns have an aqueduct, in house widths. */
const AQUEDUCT_FROM = 3.5
const LOOKS = 14
/** Chance that a large town of each style brings its water in on arches; none elsewhere. */
const AQUEDUCTS: Partial<Record<SettlementStyle, number>> = {
	mediterranean: 0.75,
	domed: 0.5,
	pyramid: 0.5,
	indic: 0.3,
	rockcut: 0.3,
	gabled: 0.2,
}
/** Length of a stretch of arches, and how steeply up the view one may run and still show them. */
const SPAN = 1.26
const STEEPEST = 0.5

/** Wonders that stand out in the country. */
const OUTLYING: ReadonlySet<HouseKind> = new Set([
	"greatPyramid",
	"stoneCircle",
])

/** Carries water in to the town on arches, from the highest ground that a straight run can reach. */
function aqueduct(plan: Plan): void {
	const { outline, site, radius, roll, town } = plan
	if (radius < AQUEDUCT_FROM || roll() > (AQUEDUCTS[town.style] ?? 0)) return
	const pieces = Math.round((3.5 + 0.9 * radius) / SPAN)
	let best: TownPath = []
	let most = Number.NEGATIVE_INFINITY
	for (let look = 0; look < LOOKS; look++) {
		const side = look % 2 ? Math.PI : 0
		const angle = side + STEEPEST * (2 * roll() - 1)
		const ray = (Math.round(angle / TURN) + SITE.rays) % SITE.rays
		const heading = PLANE.ray(ray * TURN)
		const from = CIRCUIT.edge({ outline, ray })
		const sway = 0.5 * (roll() - 0.5)
		const path = Array.from({ length: pieces + 1 }, (_, k): TownPoint => {
			const [x, y] = PLANE.step({ from, heading, length: k * SPAN })
			return [x, y + sway * Math.sin((2.2 * k) / pieces)]
		})
		const beyond = path.slice(1)
		if (
			Array.from({ length: 4 * pieces + 1 }, (_, k) =>
				PLANE.pointAt({ path, length: (k * SPAN) / 4 }),
			).some((point) => site.probe(point) === null) ||
			beyond.some((point) =>
				plan.quarters.some(
					(quarter) => CIRCUIT.depth({ outline: quarter, point }) > -0.6,
				),
			)
		)
			continue
		// It may step over a road, but not run along one.
		const beside = beyond.filter((point) =>
			plan.roads.some((road) => PLANE.distance({ point, path: road }) < 0.8),
		).length
		if (beside > 1) continue
		const gates = plan.marks.filter(
			({ kind, foot }) =>
				(kind === "gate" || kind === "spire") &&
				PLANE.length([foot, from]) < 1.3,
		).length
		const worth = (site.probe(path[pieces]) ?? 0) - 0.05 * beside - 0.2 * gates
		if (worth <= most) continue
		most = worth
		best = path
	}
	if (!best.length) return
	plan.ways.push({ kind: "aqueduct", path: best, outlying: true })
	// Nothing stands half hidden behind the arches either.
	plan.barriers.push(
		best,
		best.map(([x, y]): TownPoint => [x, y + 0.4]),
	)
	// Without a wall to end at, the water runs into a tank.
	for (const [x, y] of town.walled ? [best[pieces]] : [best[pieces], best[0]])
		plan.marks.push({
			foot: [x, y - 0.08],
			kind: "cistern",
			size: 0.95,
			outlying: true,
		})
}

/** Puts up what stands alone outside a town, before farms take the ground. */
function build(plan: Plan): void {
	const { roll, radius, site, town } = plan
	aqueduct(plan)
	const { wonder } = town
	const spot = (reach: number) =>
		PLANE.step({
			from: site.centre,
			heading: PLANE.ray(2 * Math.PI * roll()),
			length: reach,
		})
	if (wonder && OUTLYING.has(wonder))
		for (let look = 0; look < 40; look++) {
			const foot = spot(radius * 1.15 + 1.6 + 0.12 * look)
			const size = wonder === "greatPyramid" ? 2.6 : 2.4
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
			break
		}
}

export const MONUMENTS = { build, outlying: OUTLYING }
