import type {
	Core,
	HalfWidthParams,
	Highlands,
	PlanCoresParams,
	RaiseHighlandsParams,
} from "@/model/geography/sluggish-lid/highlands/types"
import { SLUGGISH_CONFIG } from "@/model/geography/sluggish-lid/sluggish-config"
import { TRACKS } from "@/model/geography/squishy-lid/tracks"
import { MATH } from "@/model/shared/math/core"
import { RNG } from "@/model/shared/random/rng"

const H = SLUGGISH_CONFIG.lift
const C = SLUGGISH_CONFIG.cores
const PLAIN = SLUGGISH_CONFIG.plain
const CORE_SALT = 0x8f31
const GRAIN_SALT = 0x8f32
const RAD = Math.PI / 180

function planCores({ rng, belt }: PlanCoresParams): Core[] {
	if (belt.lesser) return []
	const { halfKm, skew, track } = belt
	const draw = (range: readonly [number, number]) =>
		MATH.within({ range, at: rng() })
	const count = Math.max(1, Math.round(track.lengthKm / C.everyKm))
	const pitchKm = track.lengthKm / count
	const first = rng() < 0.5 ? 0 : 1
	return Array.from({ length: count }, (_, i): Core => {
		const angle = skew + RAD * draw(C.skewDeg)
		return {
			alongKm: pitchKm * (i + 0.5 + C.jitter * (2 * rng() - 1)),
			acrossKm: ((i + first) % 2 ? 1 : -1) * draw(C.acrossShare) * halfKm,
			halfLongKm: Math.min(draw(C.halfLongKm), 0.6 * pitchKm),
			halfWideKm: draw(C.halfWideShare) * halfKm,
			topKm: draw(C.topKm),
			cos: Math.cos(angle),
			sin: Math.sin(angle),
		}
	})
}

function halfWidth({ belt, alongKm, side, grain }: HalfWidthParams): number {
	const { track, halfKm, lane } = belt
	const tip = MATH.clamp01(
		Math.min(alongKm, track.lengthKm - alongKm) /
			Math.min(H.tipKm, 0.3 * track.lengthKm),
	)
	return (
		halfKm *
		MATH.within({ range: [H.tipHalf, 1], at: Math.sqrt(tip * (2 - tip)) }) *
		(1 +
			H.bulge *
				grain({
					alongKm,
					acrossKm: 0,
					longKm: H.bulgeKm,
					wideKm: 1,
					lane: lane + (side > 0 ? 0.7 : 0.2),
				}))
	)
}

function raise({
	mesh,
	seed,
	belts,
	inlandKm,
	thin,
	wide,
	rough,
}: RaiseHighlandsParams): Highlands {
	const n = mesh.numRegions
	const rng = RNG.makeRng((seed ^ CORE_SALT) >>> 0)
	const grain = TRACKS.grain((seed ^ GRAIN_SALT) >>> 0)
	const liftKm = new Float32Array(n)
	const beltOf = new Int16Array(n).fill(-1)
	belts.forEach((belt, id) => {
		const { track, halfKm, alongKm, acrossKm, lesser, lane } = belt
		const cores = planCores({ rng, belt })
		const ragged = Math.min(1, halfKm / (lesser ? 420 : 900))
		for (let r = 0; r < n; r++) {
			if (acrossKm[r] === Infinity || inlandKm[r] <= 0) continue
			const across = acrossKm[r]
			const along = MATH.clamp({ value: alongKm[r], lo: 0, hi: track.lengthKm })
			const beyond = Math.abs(alongKm[r] - along)
			const streak = MATH.lerp({
				start: wide[r],
				end: thin[r],
				position: H.thinShare,
			})
			const insideKm =
				halfWidth({ belt, alongKm: along, side: across, grain }) -
				Math.hypot(across, beyond) +
				ragged * (H.thinKm * thin[r] + H.wideKm * wide[r])
			const edge =
				MATH.smoothstep({
					edge0: H.edgeKm[0] * ragged,
					edge1: H.edgeKm[1] * ragged,
					x: insideKm,
				}) *
				(1 - Math.exp(-inlandKm[r] / H.gateKm))
			if (edge <= 0) continue
			let top = 0
			if (lesser)
				top =
					H.lesserTopKm +
					0.5 *
						grain({
							alongKm: along,
							acrossKm: 0,
							longKm: H.lesserBreakKm,
							wideKm: 1,
							lane: lane + 0.4,
						}) +
					rough * H.lesserStreakKm * streak
			else {
				top = H.topKm + rough * H.streakKm * streak
				for (const core of cores) {
					const u = alongKm[r] - core.alongKm
					const v = across - core.acrossKm
					const t = Math.max(
						0,
						Math.hypot(
							(u * core.cos + v * core.sin) / core.halfLongKm,
							(v * core.cos - u * core.sin) / core.halfWideKm,
						) -
							H.coreRagged * streak,
					)
					top += core.topKm * Math.exp(-(t ** H.coreSharp))
				}
			}
			const lift = edge * (top - PLAIN.topKm)
			if (lift <= liftKm[r]) continue
			liftKm[r] = lift
			beltOf[r] = id
		}
	})
	return { liftKm, beltOf }
}

export const HIGHLANDS = { raise }
