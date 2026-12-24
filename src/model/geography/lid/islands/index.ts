import { DISCS } from "@/model/geography/lid/discs"
import type {
	Island,
	IslandShoreParams,
	PlaceIslandsParams,
} from "@/model/geography/lid/islands/types"
import { SWELLS } from "@/model/geography/lid/swells"
import { MATH } from "@/model/shared/math/core"
import { VEC3 } from "@/model/shared/math/vec3"
import { RNG } from "@/model/shared/random/rng"

function place({
	mesh,
	seed,
	inlandKm,
	landCoverage,
	shape,
}: PlaceIslandsParams): Island[] {
	const rng = RNG.makeRng(seed)
	const nearest = DISCS.nearest(mesh)
	const wanted = Math.round(MATH.within({ range: shape.count, at: rng() }))
	const budget = shape.landShare * Math.min(landCoverage, 1 - landCoverage)
	const islands: Island[] = []
	let used = 0
	for (let i = 0; i < shape.tries && islands.length < wanted; i++) {
		const at = SWELLS.randomPoint(rng)
		const radiusKm = MATH.within({
			range: shape.radiusKm,
			at: rng() ** shape.smallPower,
		})
		const share = 0.25 * (radiusKm / SWELLS.earthKm) ** 2
		if (used + share > budget) continue
		if (inlandKm[nearest(at)] > -radiusKm - shape.clearKm) continue
		if (
			islands.some(
				(other) =>
					SWELLS.apartKm({ a: at, b: other.at }) <
					shape.gapKm + radiusKm + other.radiusKm,
			)
		)
			continue
		used += share
		islands.push({ at, radiusKm })
	}
	return islands
}

function shoreKm({
	mesh,
	islands,
	edge,
	shape,
	shelfReachKm,
}: IslandShoreParams): Float32Array {
	const out = new Float32Array(mesh.numRegions).fill(-Infinity)
	if (islands.length === 0) return out
	for (let r = 0; r < mesh.numRegions; r++) {
		const p = VEC3.at({ xyz: mesh.r_xyz, cell: r })
		for (const { at, radiusKm } of islands) {
			const km = SWELLS.apartKm({ a: p, b: at })
			if (km > 8 * radiusKm) continue
			const inland =
				radiusKm *
				(1 -
					km / radiusKm +
					shape.edgeShare * edge({ r, km: 1.6 * radiusKm, octaves: 4 }))
			const seaward = (shelfReachKm / (shape.shelfReach * radiusKm)) * inland
			out[r] = Math.max(out[r], inland > 0 ? inland : seaward)
		}
	}
	return out
}

export const ISLANDS = { place, shoreKm }
