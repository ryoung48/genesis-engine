import type {
	Corona,
	PlanCoronaeParams,
	RaiseCoronaeParams,
} from "@/model/geography/drip-plume/coronae/types"
import { DRIP_PLUME_CONFIG } from "@/model/geography/drip-plume/drip-plume-config"
import { DISCS } from "@/model/geography/lid/discs"
import { SWELLS } from "@/model/geography/lid/swells"
import { MATH } from "@/model/shared/math/core"
import { RNG } from "@/model/shared/random/rng"

const C = DRIP_PLUME_CONFIG.coronae
const PLACE_SALT = 0x3d21
const WOBBLE_SALT = 0x3d22

function plan({ mesh, seed, inlandKm, domes }: PlanCoronaeParams): Corona[] {
	const rng = RNG.makeRng((seed ^ PLACE_SALT) >>> 0)
	const nearest = DISCS.nearest(mesh)
	const smallest = Math.max(
		C.diameterKm[0],
		C.minMeshEdges * DISCS.meshEdgeKm(mesh.numRegions),
	)
	const largest = Math.max(smallest, C.diameterKm[1])
	const wanted = Math.round(MATH.within({ range: C.count, at: rng() }))
	const coronae: Corona[] = []
	for (let key = 1; key <= C.tries && coronae.length < wanted; key++) {
		const at = SWELLS.randomPoint(rng)
		const diameterKm = MATH.within({ range: [smallest, largest], at: rng() })
		const region = nearest(at)
		const inland = inlandKm[region]
		if (inland < C.inlandKm[0] || inland > C.inlandKm[1]) continue
		const clear =
			domes.every(
				(dome) =>
					SWELLS.apartKm({ a: at, b: dome.at }) >
					dome.reachKm + 0.5 * diameterKm,
			) &&
			coronae.every(
				(other) =>
					SWELLS.apartKm({ a: at, b: other.at }) >
					C.gap * 0.5 * (diameterKm + other.diameterKm),
			)
		if (clear) coronae.push({ at, region, diameterKm, key })
	}
	return coronae
}

function raise({
	mesh,
	seed,
	heightKm,
	coronae,
}: RaiseCoronaeParams): Uint8Array {
	const mark = new Uint8Array(mesh.numRegions)
	const wobble = DISCS.wobbles({ mesh, seed: (seed ^ WOBBLE_SALT) >>> 0 })
	const edgeKm = DISCS.meshEdgeKm(mesh.numRegions)
	for (const { region, diameterKm, key } of coronae) {
		const radiusKm = 0.5 * diameterKm
		const width = Math.max(C.rimWidth, (0.5 * edgeKm) / radiusKm)
		const cells = DISCS.gather({ mesh, region, reachKm: C.reach * radiusKm })
		for (const { region: r, km } of cells) {
			const t =
				km / radiusKm + C.wobble * wobble({ region: r, km: radiusKm, key })
			const unbroken = (ring: number) =>
				MATH.ramp({
					range: C.rimBreak,
					x: wobble({ region: r, km: 0.7 * radiusKm, key: key + ring }),
				})
			heightKm[r] +=
				C.riseKm * (1 - MATH.smoothstep({ edge0: 0.5, edge1: 1.1, x: t })) +
				C.rimKm * unbroken(0.31) * DISCS.bump({ t, at: 1, width }) +
				C.innerRimKm *
					unbroken(0.62) *
					DISCS.bump({ t, at: C.innerRimAt, width }) -
				C.moatKm *
					DISCS.bump({
						t,
						at: C.moatAt,
						width: Math.max(C.moatWidth, width),
					})
			if (t < 1 + width) mark[r] = 1
		}
	}
	return mark
}

export const CORONAE = { plan, raise }
