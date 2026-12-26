import type { TraceLegsParams } from "@/model/geography/early-plates/chains/types"
import { TRACKS } from "@/model/geography/squishy-lid/tracks"
import type { Track } from "@/model/geography/squishy-lid/tracks/types"
import { MATH } from "@/model/shared/math/core"

const RAD = Math.PI / 180

function trace({ rng, start, legs, waves }: TraceLegsParams): Track {
	const swings = waves.map(({ km, deg }) => ({
		km: km * (0.8 + 0.4 * rng()),
		amp: Math.SQRT2 * deg * RAD,
		phase: 2 * Math.PI * rng(),
	}))
	return TRACKS.trace({
		start,
		lengthKm: legs.reduce((sum, { km }) => sum + km, 0),
		bendAt: (at) => {
			let left = at
			let bend = 0
			for (const { km, turn } of legs) {
				bend += turn * MATH.clamp01(left / km)
				left -= km
				if (left <= 0) break
			}
			return swings.reduce(
				(sum, { km, amp, phase }) =>
					sum +
					amp * (Math.sin((2 * Math.PI * at) / km + phase) - Math.sin(phase)),
				bend,
			)
		},
	})
}

export const CHAINS = { trace }
