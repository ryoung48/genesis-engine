import { DISCS } from "@/model/geography/lid/discs"
import { WALKS } from "@/model/geography/lid/walks"
import type {
	CrestParams,
	RaiseRisesParams,
	RiseVents,
	RiseVentsParams,
} from "@/model/geography/sluggish-lid/rises/types"
import { SLUGGISH_CONFIG } from "@/model/geography/sluggish-lid/sluggish-config"
import { TRACKS } from "@/model/geography/squishy-lid/tracks"
import { MATH } from "@/model/shared/math/core"
import { VEC3 } from "@/model/shared/math/vec3"
import { RNG } from "@/model/shared/random/rng"

const R = SLUGGISH_CONFIG.ridge
const GRAIN_SALT = 0x8f41
const VENT_SALT = 0x8f42

function crestKm({ ridge, alongKm, grain }: CrestParams): number {
	const { track, lane } = ridge
	const share = alongKm / track.lengthKm
	const decline = MATH.smoothstep({ edge0: R.wholeShare, edge1: 1, x: share })
	const active = grain({
		alongKm,
		acrossKm: 0,
		longKm: R.activeKm,
		wideKm: 1,
		lane,
	})
	return MATH.within({
		range: R.topKm,
		at: MATH.clamp01(0.86 - 0.62 * decline + 0.75 * active),
	})
}

function raise({
	mesh,
	seed,
	ridges,
	thin,
	rough,
}: RaiseRisesParams): Float32Array {
	const grain = TRACKS.grain((seed ^ GRAIN_SALT) >>> 0)
	const out = new Float32Array(mesh.numRegions).fill(-Infinity)
	for (const ridge of ridges) {
		const { track, alongKm, acrossKm, lane } = ridge
		const steps = track.points.map((_, i) => {
			const km = i * TRACKS.stepKm
			return crestKm({ ridge, alongKm: km, grain })
		})
		for (let r = 0; r < mesh.numRegions; r++) {
			const across = acrossKm[r]
			if (across === Infinity) continue
			const along = MATH.clamp({ value: alongKm[r], lo: 0, hi: track.lengthKm })
			const beyond = Math.abs(alongKm[r] - along)
			const side = grain({
				alongKm: along,
				acrossKm: 0,
				longKm: R.bulgeKm,
				wideKm: 1,
				lane: lane + (across > 0 ? 0.7 : 0.3),
			})
			const end = MATH.clamp01(
				(Math.min(along, track.lengthKm - along) + 150) / R.endKm,
			)
			const half =
				MATH.within({
					range: R.halfKm,
					at: MATH.smoothstep({
						edge0: 0.3,
						edge1: 1,
						x: along / track.lengthKm,
					}),
				}) *
				(1 + R.bulge * side) *
				Math.sqrt(end)
			const far = Math.hypot(across, beyond)
			const strayed =
				far -
				Math.min(1, far / 500) *
					Math.min(1, half / 1100) *
					(R.thinKm * thin[r] +
						R.notchKm *
							grain({
								alongKm: across,
								acrossKm: along + 0.25 * across,
								longKm: R.notchLongKm,
								wideKm: R.notchWideKm,
								lane: lane + 1.5,
							}))
			const t = strayed / half
			if (t > 1.2) continue
			const crest = MATH.lerp({
				start: R.topKm[0],
				end: steps[Math.round(along / TRACKS.stepKm)],
				position: end,
			})
			const height =
				t < 1
					? R.brimKm +
						(crest - R.brimKm) * Math.max(0, 1 - Math.max(0, t)) ** R.fallPower
					: R.brimKm - 4 * (t - 1)
			out[r] = Math.max(
				out[r],
				height + rough * R.landStreakKm * thin[r] * Math.max(0, 1 - 2 * t),
			)
		}
	}
	return out
}

function vents({ mesh, seed, ridges }: RiseVentsParams): RiseVents {
	const rng = RNG.makeRng((seed ^ VENT_SALT) >>> 0)
	const nearest = DISCS.nearest(mesh)
	const spacing = () => MATH.within({ range: R.ventSpacingKm, at: rng() })
	const out: RiseVents = []
	for (const { track } of ridges)
		for (let km = 0.4 * spacing(); km < track.lengthKm - 200; km += spacing()) {
			const walker = TRACKS.at({ track, km })
			const { at } = WALKS.stride({
				at: walker.at,
				along: VEC3.cross({ a: walker.at, b: walker.along }),
				km: R.ventStrayKm * (2 * rng() - 1),
			})
			out.push({ at, region: nearest(at), kind: "rift", shoal: null })
		}
	return out
}

export const RISES = { raise, vents }
