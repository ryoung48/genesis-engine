import { EPISODIC_CONFIG } from "@/model/geography/episodic-lid/episodic-config"
import type { TrenchParams } from "@/model/geography/episodic-lid/trenches/types"
import { TRACKS } from "@/model/geography/squishy-lid/tracks"
import { MATH } from "@/model/shared/math/core"

const T = EPISODIC_CONFIG.trench
const TRENCH_SALT = 0x7e31

function depthKm({ mesh, seed, margins }: TrenchParams): Float32Array {
	const grain = TRACKS.grain((seed ^ TRENCH_SALT) >>> 0)
	const out = new Float32Array(mesh.numRegions)
	for (const { alongKm, acrossKm, track, lane } of margins)
		for (let r = 0; r < mesh.numRegions; r++) {
			const across = acrossKm[r]
			if (Math.abs(across) > 4 * T.halfKm) continue
			const along = MATH.clamp({ value: alongKm[r], lo: 0, hi: track.lengthKm })
			const beyond = Math.abs(alongKm[r] - along)
			const activity = MATH.ramp({
				range: T.activeFrom,
				x: grain({
					alongKm: along,
					acrossKm: 0,
					longKm: T.activeKm,
					wideKm: 1,
					lane,
				}),
			})
			const ends = MATH.clamp01(
				(Math.min(along, track.lengthKm - along) - beyond) / T.endKm,
			)
			const streak = grain({
				alongKm: along,
				acrossKm: across,
				longKm: T.streakLongKm,
				wideKm: T.streakWideKm,
				lane: lane + 0.5,
			})
			const t =
				Math.hypot(across, beyond) / T.halfKm + T.streak * Math.max(0, streak)
			out[r] = Math.max(
				out[r],
				ends *
					MATH.within({ range: [T.quietKm, T.deepKm], at: activity }) *
					Math.exp(-(t ** T.sharp)),
			)
		}
	return out
}

export const TRENCHES = { depthKm }
