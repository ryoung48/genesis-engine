import type {
	ClearCoronaeParams,
	Corona,
	PlanCoronaeParams,
	RingField,
	RingFieldParams,
} from "@/model/geography/deformable-lid/coronae/types"
import { DEFORMABLE_CONFIG } from "@/model/geography/deformable-lid/deformable-config"
import { DISCS } from "@/model/geography/lid/discs"
import { SWELLS } from "@/model/geography/lid/swells"
import { WALKS } from "@/model/geography/lid/walks"
import { MATH } from "@/model/shared/math/core"
import { VEC3 } from "@/model/shared/math/vec3"
import { RNG } from "@/model/shared/random/rng"

const C = DEFORMABLE_CONFIG.coronae
const G = DEFORMABLE_CONFIG.rings
const PLACE_SALT = 0x6d11
const WOBBLE_SALT = 0x6d12
const RAD = Math.PI / 180

function plan({ mesh, seed, inlandKm }: PlanCoronaeParams): Corona[] {
	const rng = RNG.makeRng((seed ^ PLACE_SALT) >>> 0)
	const nearest = DISCS.nearest(mesh)
	const wanted = Math.round(MATH.within({ range: C.count, at: rng() }))
	const sizes = Array.from({ length: wanted }, () =>
		MATH.within({ range: C.radiusKm, at: rng() ** C.largePower }),
	).sort((a, b) => b - a)
	const coronae: Corona[] = []
	for (const [key, radiusKm] of sizes.entries())
		for (let i = 0; i < C.tries; i++) {
			const at = SWELLS.randomPoint(rng)
			const region = nearest(at)
			const touch = i < C.landTries * C.tries ? C.touch : -Infinity
			if (inlandKm[region] > -touch * radiusKm) continue
			if (
				coronae.some(
					(other) =>
						SWELLS.apartKm({ a: at, b: other.at }) <
						C.apart * (radiusKm + other.radiusKm),
				)
			)
				continue
			coronae.push({
				at,
				region,
				radiusKm,
				pitch: RAD * MATH.within({ range: C.pitchDeg, at: rng() }),
				islet: {
					at: WALKS.move({
						from: at,
						bearing: 2 * Math.PI * rng(),
						km: radiusKm * G.islet.offShare * rng(),
					}),
					radiusKm:
						radiusKm * MATH.within({ range: G.islet.sizeShare, at: rng() }),
				},
				key: key + 1,
			})
			break
		}
	return coronae
}

function clear({ mesh, inlandKm, coronae }: ClearCoronaeParams): void {
	for (const { at, region, radiusKm } of coronae) {
		if (inlandKm[region] > 0) continue
		const clearKm = C.clear * radiusKm
		for (const { region: r } of DISCS.gather({
			mesh,
			region,
			reachKm: clearKm,
		})) {
			const km = SWELLS.apartKm({
				a: at,
				b: VEC3.at({ xyz: mesh.r_xyz, cell: r }),
			})
			inlandKm[r] = Math.min(inlandKm[r], km - clearKm)
		}
	}
}

function field({ mesh, seed, coronae }: RingFieldParams): RingField {
	const t = new Float32Array(mesh.numRegions).fill(Infinity)
	const nearest = new Int16Array(mesh.numRegions).fill(-1)
	const broken = new Float32Array(mesh.numRegions)
	const wobble = DISCS.wobbles({ mesh, seed: (seed ^ WOBBLE_SALT) >>> 0 })
	coronae.forEach(({ region, radiusKm, key }, i) => {
		for (const { region: r, km } of DISCS.gather({
			mesh,
			region,
			reachKm: C.reach * radiusKm,
		})) {
			const at =
				(km / radiusKm) *
				(1 + C.wobble * wobble({ region: r, km: 1.3 * radiusKm, key }))
			if (at >= t[r]) continue
			t[r] = at
			nearest[r] = i
			broken[r] = MATH.ramp({
				range: G.breakFrom,
				x: wobble({ region: r, km: 1.1 * radiusKm, key: key + 0.5 }),
			})
		}
	})
	return { t, nearest, broken }
}

export const FLOW_CORONAE = { plan, clear, field }
