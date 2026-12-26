import { DISTRIBUTED_BODIES } from "@/model/geography/distributed/bodies"
import { DISCS } from "@/model/geography/lid/discs"
import { SWELLS } from "@/model/geography/lid/swells"
import type {
	FoldMaskParams,
	HighCore,
	PlanCoresParams,
	RaisePlateausParams,
	SpotCoreParams,
} from "@/model/geography/ridge-only/plateaus/types"
import { RIDGE_ONLY_CONFIG } from "@/model/geography/ridge-only/ridge-only-config"
import { TRACKS } from "@/model/geography/squishy-lid/tracks"
import { MATH } from "@/model/shared/math/core"
import { VEC3 } from "@/model/shared/math/vec3"
import { RNG } from "@/model/shared/random/rng"

const P = RIDGE_ONLY_CONFIG.plateau
const C = RIDGE_ONLY_CONFIG.cores
const F = RIDGE_ONLY_CONFIG.folds
const CORE_SALT = 0xa301
const FOLD_SALT = 0xa302
const PATCH_SALT = 0xa303
const STRIDE = 8

function lesserCore({
	rng,
	track,
	km,
	sizeKm,
	acrossKm,
}: SpotCoreParams): HighCore {
	const draw = (range: readonly [number, number]) =>
		MATH.within({ range, at: rng() })
	return {
		at: DISTRIBUTED_BODIES.offset({ track, km, offKm: acrossKm }),
		along: TRACKS.at({ track, km }).along,
		halfLongKm: draw(C.lesser.longShare) * sizeKm,
		halfWideKm: draw(C.lesser.wideShare) * sizeKm,
		topKm: draw(C.lesser.topKm),
	}
}

function cores({ seed, bodies, seams }: PlanCoresParams): HighCore[] {
	const rng = RNG.makeRng((seed ^ CORE_SALT) >>> 0)
	const draw = (range: readonly [number, number]) =>
		MATH.within({ range, at: rng() })
	const out: HighCore[] = []
	for (const { sizeKm, core, arms } of bodies) {
		const small = Math.min(1, sizeKm / P.smallKm) ** P.smallPower
		const lead = arms.reduce((best, arm) =>
			arm.track.lengthKm > best.track.lengthKm ? arm : best,
		)
		out.push({
			at: core,
			along: lead.track.points[0].along,
			halfLongKm: C.main.longShare * sizeKm,
			halfWideKm: C.main.wideShare * sizeKm,
			topKm: small * draw(C.main.topKm),
		})
		for (const { track, halfKm } of arms) {
			const count = Math.round(draw(C.lesser.perArm))
			for (let i = 0; i < count; i++) {
				const at = draw(C.lesser.at)
				const spot = lesserCore({
					rng,
					track,
					km: at * track.lengthKm,
					sizeKm,
					acrossKm:
						C.lesser.acrossShare *
						(2 * rng() - 1) *
						DISTRIBUTED_BODIES.valueAt({ values: halfKm, at }),
				})
				out.push({ ...spot, topKm: small * spot.topKm })
			}
		}
	}
	for (const { track } of seams)
		for (
			let km = C.seamEveryKm * (0.2 + 0.6 * rng());
			km < track.lengthKm;
			km += C.seamEveryKm * (0.6 + 0.8 * rng())
		)
			out.push(
				lesserCore({
					rng,
					track,
					km,
					sizeKm: C.seamSizeKm,
					acrossKm: 400 * (2 * rng() - 1),
				}),
			)
	return out
}

function foldShare({
	mesh,
	seed,
	outline: { inlandKm, owner, armOf },
	bodies,
	arms,
	seams,
	ridges,
}: FoldMaskParams): Float32Array {
	const rng = RNG.makeRng((seed ^ FOLD_SALT) >>> 0)
	const patch = SWELLS.waves({ mesh, seed: (seed ^ PATCH_SALT) >>> 0 })
	const out = new Float32Array(mesh.numRegions)
	const patchAt = (r: number) =>
		MATH.ramp({
			range: [-0.3, 0.1],
			x: patch({ r, km: F.alongKm, octaves: 2 }),
		})
	seams.forEach(({ acrossKm, alongKm, track }) => {
		const side = rng() < 0.5 ? -1 : 1
		for (let r = 0; r < mesh.numRegions; r++) {
			if (alongKm[r] < 0 || alongKm[r] > track.lengthKm) continue
			const off = Math.abs(side * acrossKm[r] - F.seamOffKm) / F.seamHalfKm
			out[r] = Math.max(
				out[r],
				patchAt(r) * MATH.ramp({ range: [1, 0.5], x: off }),
			)
		}
	})
	if (seams.length > 0) return out
	const crests = ridges.flatMap(({ track }) =>
		track.points.filter((_, i) => i % STRIDE === 0).map(({ at }) => at),
	)
	const sideOf = (r: number) => {
		const own = bodies[owner[r]].arms.length
		const first = arms.findIndex(({ body }) => body === owner[r])
		const at = armOf[r] - first
		return arms[armOf[r]].acrossKm[r] > 0 ? at : (at + own - 1) % own
	}
	const facing = bodies.map(({ core, sizeKm, arms: own }) => {
		const sides = own
			.map(({ track }, i) => {
				const next = own[(i + 1) % own.length].track
				const [a, b] = [track, next].map(
					(line) => TRACKS.at({ track: line, km: 0.4 * line.lengthKm }).at,
				)
				const middle = VEC3.unit([a[0] + b[0], a[1] + b[1], a[2] + b[2]])
				return {
					side: i,
					km: crests.reduce(
						(least, crest) =>
							Math.min(least, SWELLS.apartKm({ a: middle, b: crest })),
						SWELLS.apartKm({ a: middle, b: core }) + 4 * sizeKm,
					),
				}
			})
			.sort((a, b) => a.km - b.km)
		return new Set(
			sides.slice(0, rng() < F.secondChance ? 2 : 1).map(({ side }) => side),
		)
	})
	for (let r = 0; r < mesh.numRegions; r++) {
		if (inlandKm[r] <= 0 || owner[r] < 0) continue
		if (!facing[owner[r]].has(sideOf(r))) continue
		const at = inlandKm[r] / (P.fullShare * bodies[owner[r]].sizeKm)
		out[r] =
			patchAt(r) *
			MATH.ramp({
				range: [F.bandShare[0] - F.fadeShare, F.bandShare[0] + F.fadeShare],
				x: at,
			}) *
			MATH.ramp({
				range: [F.bandShare[1] + F.fadeShare, F.bandShare[1] - F.fadeShare],
				x: at,
			})
	}
	return out
}

function raise({
	mesh,
	inlandKm,
	depthKm,
	fullKm,
	cores: tops,
	thin,
	wide,
	fold,
	foldShare: folded,
	rough,
}: RaisePlateausParams): Float32Array {
	const n = mesh.numRegions
	const nearest = DISCS.nearest(mesh)
	const coreKm = new Float32Array(n)
	for (const { at, along, halfLongKm, halfWideKm, topKm } of tops) {
		const side = VEC3.cross({ a: at, b: along })
		for (const { region: r } of DISCS.gather({
			mesh,
			region: nearest(at),
			reachKm: C.reach * halfLongKm,
		})) {
			if (inlandKm[r] <= 0) continue
			const p = VEC3.at({ xyz: mesh.r_xyz, cell: r })
			const t = Math.max(
				0,
				Math.hypot(
					(SWELLS.earthKm * VEC3.dot({ a: p, b: along })) / halfLongKm,
					(SWELLS.earthKm * VEC3.dot({ a: p, b: side })) / halfWideKm,
				) -
					C.ragged * (0.5 * thin[r] + 0.5 * wide[r]),
			)
			coreKm[r] = Math.max(coreKm[r], topKm * Math.exp(-(t ** C.sharp)))
		}
	}
	return Float32Array.from({ length: n }, (_, r) => {
		if (inlandKm[r] <= 0) return 0
		const at =
			depthKm[r] / fullKm[r] + P.thinShare * thin[r] + P.wideShare * wide[r]
		const high = MATH.ramp({ range: [P.rampFrom, P.rampTo], x: at })
		const small = Math.min(1, fullKm[r] / (P.fullShare * P.smallKm))
		return (
			(1 - Math.exp(-inlandKm[r] / P.gateKm)) *
			(P.topKm * small ** P.smallPower * high +
				MATH.ramp({ range: [0, 0.4], x: high }) *
					(coreKm[r] + rough * P.streakKm * thin[r]) +
				folded[r] * (F.liftKm + rough * F.rowKm * fold[r]))
		)
	})
}

export const PLATEAUS = { cores, foldShare, raise }
