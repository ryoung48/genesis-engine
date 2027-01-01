import { BLOCKS } from "@/ui/genesis/renderer/settlement-sprawl/layout/blocks"
import { PLANE } from "@/ui/genesis/renderer/settlement-sprawl/layout/plane"
import type {
	HouseKind,
	Plan,
} from "@/ui/genesis/renderer/settlement-sprawl/layout/types"

/** Wonders that stand out in the country. */
const OUTLYING: ReadonlySet<HouseKind> = new Set([
	"greatPyramid",
	"stoneCircle",
])

/** Puts up the wonder of a town that stands alone outside it, before farms take the ground. */
function build(plan: Plan): void {
	const { roll, radius, site, town } = plan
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
