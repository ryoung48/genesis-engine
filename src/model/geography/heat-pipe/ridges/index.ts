import { HEAT_PIPE_CONFIG } from "@/model/geography/heat-pipe/heat-pipe-config"
import type {
	BeltGapParams,
	CentredParams,
	FitBeltsParams,
	PlanRidgesParams,
	RidgeParams,
} from "@/model/geography/heat-pipe/ridges/types"
import { DISCS } from "@/model/geography/lid/discs"
import { SEA_LINES } from "@/model/geography/lid/sea-lines"
import { SWELLS } from "@/model/geography/lid/swells"
import { WALKS } from "@/model/geography/lid/walks"
import type { Fold } from "@/model/geography/squishy-lid/folds/types"
import { TRACKS } from "@/model/geography/squishy-lid/tracks"
import type { Track } from "@/model/geography/squishy-lid/tracks/types"
import { MATH } from "@/model/shared/math/core"
import { VEC3 } from "@/model/shared/math/vec3"
import type { Vec3 } from "@/model/shared/math/vec3/types"
import { RNG } from "@/model/shared/random/rng"

const S = HEAT_PIPE_CONFIG.segments
const F = HEAT_PIPE_CONFIG.fitted
const FIT_SALT = 0xf301
const RIDGE_SALT = 0xf302
const RAD = Math.PI / 180
const STRIDE = 8

function fit({ mesh, seed, inlandKm }: FitBeltsParams): Track[] {
	const rng = RNG.makeRng((seed ^ FIT_SALT) >>> 0)
	const nearest = DISCS.nearest(mesh)
	let landKm2 = 0
	for (let r = 0; r < mesh.numRegions; r++)
		if (inlandKm[r] > 0) landKm2 += mesh.regionArea[r] * SWELLS.earthKm ** 2
	const taken: Vec3[] = []
	const belts: Track[] = []
	for (let i = Math.max(1, Math.round(landKm2 / F.landKm2)); i > 0; i--) {
		const line = SEA_LINES.longest({
			rng,
			shape: F.line,
			openAt: (at) =>
				taken.some((other) => SWELLS.apartKm({ a: at, b: other }) < F.apartKm)
					? -1
					: Math.min(F.mostHalfKm, inlandKm[nearest(at)]) - F.inlandKm,
		})
		if (!line || line.lengthKm < F.leastKm) continue
		belts.push(line)
		taken.push(
			...line.points.filter((_, k) => k % STRIDE === 0).map(({ at }) => at),
		)
	}
	return belts
}

function gapKm({ mesh, belts, reachKm }: BeltGapParams): Float32Array {
	const out = new Float32Array(mesh.numRegions).fill(Infinity)
	for (const track of belts) {
		const { alongKm, acrossKm } = TRACKS.frame({ mesh, track, reachKm })
		for (let r = 0; r < mesh.numRegions; r++) {
			if (acrossKm[r] === Infinity) continue
			const beyond = Math.max(-alongKm[r], alongKm[r] - track.lengthKm, 0)
			out[r] = Math.min(out[r], Math.hypot(acrossKm[r], beyond))
		}
	}
	return out
}

function centred({ middle, lengthKm, swing }: CentredParams): Track {
	return TRACKS.trace({
		start: WALKS.stride({ ...middle, km: -0.5 * lengthKm }),
		lengthKm,
		bendAt: (km) => swing * Math.sin((2 * Math.PI * km) / lengthKm),
	})
}

function ridge(shape: RidgeParams): Fold {
	return { ...shape, coastSide: 0, plateau: false, skirts: false, vents: [] }
}

function plan({ seed, belts, inlandAt }: PlanRidgesParams): Fold[] {
	const rng = RNG.makeRng((seed ^ RIDGE_SALT) >>> 0)
	const draw = (range: readonly [number, number]) =>
		MATH.within({ range, at: rng() })
	const folds: Fold[] = []
	const add = (shape: Omit<RidgeParams, "lane">) =>
		folds.push(ridge({ ...shape, lane: folds.length }))
	for (const belt of belts) {
		const count = Math.max(1, Math.round(belt.lengthKm / draw(S.spacingKm)))
		const lean = draw(S.leanDeg)
		const side = rng() < 0.5 ? -1 : 1
		for (let i = 0; i < count; i++) {
			const spacingKm = belt.lengthKm / count
			const root = TRACKS.at({
				track: belt,
				km: spacingKm * (i + 0.5 + 0.12 * (2 * rng() - 1)),
			})
			const { at, along: outward } = WALKS.stride({
				at: root.at,
				along: VEC3.cross({ a: root.at, b: root.along }),
				km: S.strayKm * (2 * rng() - 1),
			})
			const middle = TRACKS.turned({
				walker: { at, along: VEC3.unit(VEC3.cross({ a: outward, b: at })) },
				angle: RAD * (lean + side * draw(S.turnDeg)),
			})
			const roomKm = inlandAt(at)
			if (roomKm < S.halfKm[0]) continue
			const lengthKm = spacingKm * draw(S.lengthShare)
			const track = centred({
				middle,
				lengthKm,
				swing: RAD * draw(S.swingDeg) * (rng() < 0.5 ? -1 : 1),
			})
			const halfKm = MATH.clamp({
				value: S.halfShare * roomKm * draw([0.85, 1.15]),
				lo: S.halfKm[0],
				hi: S.halfKm[1],
			})
			const wide = draw(S.flare)
			const peakKm = draw(S.peakKm)
			add({ track, halfKm, flare: [wide, 2 - wide], peakKm })
			if (rng() < S.spur.chance) {
				const from = TRACKS.at({ track, km: lengthKm * draw(S.spur.at) })
				const spurKm = lengthKm * draw(S.spur.length)
				const bend = 0.3 * (2 * rng() - 1)
				add({
					track: TRACKS.trace({
						start: TRACKS.turned({
							walker: from,
							angle: RAD * draw(S.spur.turnDeg) * (rng() < 0.5 ? -1 : 1),
						}),
						lengthKm: spurKm,
						bendAt: (km) => (bend * km) / spurKm,
					}),
					halfKm: S.spur.half * halfKm,
					flare: [1.2, 0.5],
					peakKm: peakKm * draw(S.spur.peak),
				})
			}
			if (rng() > S.sliver.chance) continue
			const beside = TRACKS.at({ track, km: lengthKm * draw(S.sliver.at) })
			const off = WALKS.stride({
				at: beside.at,
				along: VEC3.cross({ a: beside.at, b: beside.along }),
				km: draw(S.sliver.offKm) * (rng() < 0.5 ? -1 : 1),
			})
			if (inlandAt(off.at) < S.sliver.roomKm) continue
			add({
				track: centred({
					middle: {
						at: off.at,
						along: VEC3.unit(VEC3.cross({ a: off.along, b: off.at })),
					},
					lengthKm: lengthKm * draw(S.sliver.length),
					swing: 0.15 * (2 * rng() - 1),
				}),
				halfKm: draw(S.sliver.halfKm),
				flare: [1, 1],
				peakKm: draw(S.sliver.peakKm),
			})
		}
	}
	return folds
}

export const UPLIFTED_RIDGES = { fit, gapKm, centred, ridge, plan }
