import { CANALS } from "@/ui/genesis/renderer/settlement-sprawl/layout/canals"
import { CIRCUIT } from "@/ui/genesis/renderer/settlement-sprawl/layout/circuit"
import type {
	Lattice,
	LatticeParams,
} from "@/ui/genesis/renderer/settlement-sprawl/layout/lanes/types"
import { PLANE } from "@/ui/genesis/renderer/settlement-sprawl/layout/plane"
import type { TownPoint } from "@/ui/genesis/renderer/settlement-sprawl/layout/plane/types"
import { SITE } from "@/ui/genesis/renderer/settlement-sprawl/layout/site"
import type { Plan } from "@/ui/genesis/renderer/settlement-sprawl/layout/types"

/** Width of a block of houses with its share of the streets around it. */
const BLOCK = 2.55
const INSIDE = 0.45

function lattice({ plan, turn }: LatticeParams): Lattice {
	const { site, outline } = plan
	const angle = (turn * 2 * Math.PI) / SITE.rays
	const [along, over] = [PLANE.ray(angle), PLANE.ray(angle + Math.PI / 2)]
	return {
		at: ([a, b]) => [
			site.centre[0] + BLOCK * (a * along[0] + b * over[0]),
			site.centre[1] + BLOCK * (a * along[1] + b * over[1]),
		],
		blocks: Math.ceil(Math.max(...outline.reaches) / BLOCK),
	}
}

/** Draws the lesser streets, which run from wall to wall beside the great ones between the gates. */
function pave(plan: Plan): void {
	if (!plan.lattice) return
	const { at, blocks } = plan.lattice
	const built = (point: TownPoint) =>
		CIRCUIT.depth({ outline: plan.outline, point }) > INSIDE
	for (let lane = -blocks; lane <= blocks; lane++)
		for (const across of [true, false]) {
			if (!lane) continue
			const inside = Array.from(
				{ length: 16 * blocks + 1 },
				(_, k) => k / 8 - blocks,
			)
				.map((along) => at(across ? [along, lane] : [lane, along]))
				.filter(built)
			if (inside.length < 8) continue
			const path = [inside[0], inside[inside.length - 1]]
			if (plan.form.kind === "canal" && lane === (across ? 1 : -1)) {
				CANALS.straight({ plan, path })
				continue
			}
			plan.streets.push(path)
			// Open towns have paths too faint to draw.
			if (plan.town.walled)
				plan.ways.push({ kind: "lane", path, outlying: false })
		}
}

export const LANES = { lattice, pave, block: BLOCK }
