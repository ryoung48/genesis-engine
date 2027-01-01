import { CIRCUIT } from "@/ui/genesis/renderer/settlement-sprawl/layout/circuit"
import type {
	EntriesParams,
	Entry,
	OutsideParams,
} from "@/ui/genesis/renderer/settlement-sprawl/layout/entries/types"
import { PLANE } from "@/ui/genesis/renderer/settlement-sprawl/layout/plane"

/** A road that leaves the town and is back within this many points never left it, and the same the other way. */
const BRIEF = 4

/** Which points of a road lie outside the town, without brief changes of side. */
function outside({ outline, road }: OutsideParams): boolean[] {
	const sides = road.path.map((point) => CIRCUIT.depth({ outline, point }) <= 0)
	let start = 0
	for (let k = 1; k <= sides.length; k++) {
		if (k < sides.length && sides[k] === sides[start]) continue
		if (start > 0 && k < sides.length && k - start < BRIEF)
			sides.fill(sides[start - 1], start, k)
		start = k
	}
	return sides
}

/** Finds where the roads of the country around reach the edge of a town. */
function find({ outline, roads }: EntriesParams): Entry[] {
	return roads.flatMap((road) => {
		const sides = outside({ outline, road })
		const entries: Entry[] = []
		for (let k = 1; k < sides.length; k++) {
			if (sides[k] === sides[k - 1]) continue
			const out = sides[k] ? 1 : -1
			const [inner, outer] = sides[k] ? [k - 1, k] : [k, k - 1]
			const [from, to] = [road.path[inner], road.path[outer]]
			const deep = Math.max(0, CIRCUIT.depth({ outline, point: from }))
			const far = Math.max(0, -CIRCUIT.depth({ outline, point: to }))
			const at = PLANE.between({
				from,
				to,
				share: deep + far ? deep / (deep + far) : 0.5,
			})
			const away: number[] = []
			for (
				let next = outer;
				next >= 0 && next < sides.length && sides[next];
				next += out
			)
				away.push(next)
			entries.push({
				id: road.id,
				out,
				at,
				ray: CIRCUIT.rayAt({ outline, point: at }),
				path: away.map((next) => road.path[next]),
				along: road.first + outer,
			})
		}
		return entries
	})
}

export const ENTRIES = { find }
