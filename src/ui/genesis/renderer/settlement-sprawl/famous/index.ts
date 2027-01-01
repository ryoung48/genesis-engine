import { VEC3 } from "@/model/shared/math/vec3"
import { lonLatToUnitXyz } from "@/ui/genesis/renderer/settlement-overlay"
import type {
	FamousParams,
	FamousTown,
} from "@/ui/genesis/renderer/settlement-sprawl/famous/types"

/** Places where hardly anyone lives are left out. */
const LEAST = 1000
/** The nearest town to a place on Earth, if within this many radians, has what it is known for. */
const NEAR = 0.015
/** Cities of Earth known for their canals, and those known for their steep streets. */
const SHAPES: FamousParams<"canal" | "mountain">["places"] = [
	{ kind: "canal", lonDeg: 12.33, latDeg: 45.44 },
	{ kind: "canal", lonDeg: 3.22, latDeg: 51.21 },
	{ kind: "canal", lonDeg: 4.9, latDeg: 52.37 },
	{ kind: "canal", lonDeg: 120.62, latDeg: 31.3 },
	{ kind: "canal", lonDeg: 120.16, latDeg: 30.27 },
	{ kind: "canal", lonDeg: 135.5, latDeg: 34.69 },
	{ kind: "canal", lonDeg: 100.57, latDeg: 14.35 },
	{ kind: "canal", lonDeg: -99.13, latDeg: 19.43 },
	{ kind: "mountain", lonDeg: 91.13, latDeg: 29.65 },
	{ kind: "mountain", lonDeg: -71.97, latDeg: -13.53 },
	{ kind: "mountain", lonDeg: 14.4, latDeg: 40.7 },
	{ kind: "mountain", lonDeg: 8.93, latDeg: 44.41 },
	{ kind: "mountain", lonDeg: -3.6, latDeg: 37.18 },
]

/** Finds the town at each famous place, by town id. */
function find<Fame extends string>({
	towns,
	places,
}: FamousParams<Fame>): Map<number, Fame> {
	const found = new Map<number, Fame>()
	for (const { kind, lonDeg, latDeg } of places) {
		const spot = lonLatToUnitXyz(lonDeg, latDeg)
		const home = towns
			.filter(
				({ id, at, population }: FamousTown) =>
					population >= LEAST &&
					!found.has(id) &&
					Math.acos(VEC3.dot({ a: at, b: spot })) < NEAR,
			)
			.sort(
				(a, b) =>
					VEC3.dot({ a: b.at, b: spot }) - VEC3.dot({ a: a.at, b: spot }),
			)[0]
		if (home) found.set(home.id, kind)
	}
	return found
}

export const FAMOUS = { find, shapes: SHAPES }
