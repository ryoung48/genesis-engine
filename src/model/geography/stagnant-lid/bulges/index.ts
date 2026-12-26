import { DISCS } from "@/model/geography/lid/discs"
import { SWELLS } from "@/model/geography/lid/swells"
import { WALKS } from "@/model/geography/lid/walks"
import type {
	Bulge,
	PlaceBulgesParams,
	PlaceShieldsParams,
	ProfileParams,
	RaiseBulgesParams,
	Shield,
} from "@/model/geography/stagnant-lid/bulges/types"
import { STAGNANT_CONFIG } from "@/model/geography/stagnant-lid/stagnant-config"
import { MATH } from "@/model/shared/math/core"
import { VEC3 } from "@/model/shared/math/vec3"
import type { Vec3 } from "@/model/shared/math/vec3/types"
import { RNG } from "@/model/shared/random/rng"

const B = STAGNANT_CONFIG.bulges
const S = STAGNANT_CONFIG.shields
const PLACE_SALT = 0x4c11

function profile({ t, power }: ProfileParams): number {
	return Math.exp(-(t ** power))
}

function placeShields({
	at,
	reachKm,
	peakKm,
	rng,
	inlandAt,
}: PlaceShieldsParams): Shield[] {
	const wanted = MATH.clamp({
		value: Math.round(reachKm / S.perReachKm),
		lo: 1,
		hi: S.most,
	})
	const size = Math.sqrt(MATH.clamp01(reachKm / B.reachKm[1]))
	const shield = (centre: Vec3): Shield => {
		const away = SWELLS.apartKm({ a: centre, b: at }) / reachKm
		return {
			at: centre,
			radiusKm: reachKm * MATH.within({ range: S.radiusShare, at: rng() }),
			riseKm:
				MATH.within({ range: S.riseKm, at: rng() }) *
					(S.smallRiseShare + (1 - S.smallRiseShare) * size) -
				peakKm * profile({ t: away, power: B.flatness }),
		}
	}
	const start = 2 * Math.PI * rng()
	const pairKm = 0.5 * S.pairedKm * S.radiusShare[0] * reachKm
	const paired = wanted > 2
	const shields = paired
		? [0, Math.PI].map((turn) =>
				shield(WALKS.move({ from: at, bearing: start + turn, km: pairKm })),
			)
		: [shield(at)]
	const outer = wanted - shields.length
	const from = start + 0.5 * Math.PI
	for (let i = 0; i < outer; i++) {
		const centre = WALKS.move({
			from: at,
			bearing: from + (2 * Math.PI * (i + 0.5 * rng())) / Math.max(1, outer),
			km: reachKm * MATH.within({ range: S.outerFrom, at: rng() }),
		})
		if (inlandAt(centre) > S.radiusShare[0] * reachKm)
			shields.push(shield(centre))
	}
	return shields
}

function place({
	mesh,
	seed,
	inlandKm,
	landCoverage,
	landDistribution,
}: PlaceBulgesParams): Bulge[] {
	const rng = RNG.makeRng((seed ^ PLACE_SALT) >>> 0)
	const nearest = DISCS.nearest(mesh)
	const inlandAt = (at: Vec3) => inlandKm[nearest(at)]
	const wanted = Math.round(
		B.count +
			B.countPerShare * landCoverage +
			B.countPerSpread * landDistribution,
	)
	const bulges: Bulge[] = []
	for (let i = 0; i < wanted; i++) {
		let best = 0
		let at: Vec3 | null = null
		for (let k = 0; k < B.candidates; k++) {
			const candidate = SWELLS.randomPoint(rng)
			const vary = MATH.within({ range: B.roomVary, at: rng() })
			const room = bulges.reduce(
				(least, bulge) =>
					Math.min(
						least,
						SWELLS.apartKm({ a: candidate, b: bulge.at }) -
							bulge.reachKm -
							B.apartKm,
					),
				Math.min(inlandAt(candidate), B.reachKm[1] / B.reachShare),
			)
			if (room * vary <= best) continue
			best = room * vary
			at = candidate
		}
		const reachKm =
			B.reachShare *
			best *
			(i === 0 ? 1 : MATH.within({ range: B.laterSize, at: rng() }))
		if (!at || reachKm < B.reachKm[0]) break
		const peakKm = MATH.within({
			range: B.peakKm,
			at: MATH.ramp({ range: B.reachKm, x: reachKm }),
		})
		bulges.push({
			at,
			reachKm,
			peakKm,
			shields: placeShields({ at, reachKm, peakKm, rng, inlandAt }),
		})
	}
	return bulges
}

function raise({
	mesh,
	bulges,
	inlandKm,
	relief,
}: RaiseBulgesParams): Float32Array {
	const liftKm = new Float32Array(mesh.numRegions)
	for (let r = 0; r < mesh.numRegions; r++) {
		if (inlandKm[r] <= 0) continue
		const p = VEC3.at({ xyz: mesh.r_xyz, cell: r })
		const bend = 1 + B.warpAmp * relief({ r, km: B.warpKm, octaves: 3 })
		const buckle = 1 + S.warpAmp * relief({ r, km: S.warpKm, octaves: 3 })
		for (const bulge of bulges) {
			const km = SWELLS.apartKm({ a: p, b: bulge.at })
			if (km > 4 * bulge.reachKm) continue
			const gate = 1 - Math.exp(-inlandKm[r] / (B.gateShare * bulge.reachKm))
			const cones = bulge.shields.map(
				({ at, radiusKm, riseKm }) =>
					riseKm *
					profile({
						t: (SWELLS.apartKm({ a: p, b: at }) * buckle) / radiusKm,
						power: S.sharpness,
					}),
			)
			const lift =
				gate *
				(bulge.peakKm *
					profile({ t: (km * bend) / bulge.reachKm, power: B.flatness }) +
					Math.max(...cones))
			liftKm[r] = Math.max(liftKm[r], lift)
		}
	}
	return liftKm
}

export const BULGES = { place, raise }
