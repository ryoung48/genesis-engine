import type {
	LayLinesParams,
	LongestLineParams,
} from "@/model/geography/lid/sea-lines/types"
import { SWELLS } from "@/model/geography/lid/swells"
import { WALKS } from "@/model/geography/lid/walks"
import { TRACKS } from "@/model/geography/squishy-lid/tracks"
import type { Track } from "@/model/geography/squishy-lid/tracks/types"
import { MATH } from "@/model/shared/math/core"
import type { Vec3 } from "@/model/shared/math/vec3/types"

const RAD = Math.PI / 180
const STRIDE = 4
const STEP_WORTH_KM = 400
const SPOT_STRIDE = 6

function longest({ rng, shape, openAt }: LongestLineParams): Track | null {
	let best: Track | null = null
	let most = 0
	for (let i = 0; i < shape.tries; i++) {
		const at = SWELLS.randomPoint(rng)
		if (openAt(at) <= 0) continue
		const waves = shape.bends.map(({ km, deg }) => ({
			km: km * (0.8 + 0.4 * rng()),
			amp: Math.SQRT2 * deg * RAD,
			phase: 2 * Math.PI * rng(),
		}))
		const track = TRACKS.trace({
			start: {
				at,
				along: WALKS.toward({ from: at, to: SWELLS.randomPoint(rng) }),
			},
			lengthKm: MATH.within({ range: shape.lengthKm, at: rng() }),
			bendAt: (km) =>
				waves.reduce(
					(sum, wave) =>
						sum +
						wave.amp * Math.sin((2 * Math.PI * km) / wave.km + wave.phase),
					0,
				),
		})
		let score = 0
		let end = 0
		while (end < track.points.length) {
			const open = openAt(track.points[end].at)
			if (open <= 0) break
			score += STEP_WORTH_KM + open
			end += STRIDE
		}
		if (score <= most) continue
		most = score
		const points = track.points.slice(0, end)
		best = { points, lengthKm: (points.length - 1) * TRACKS.stepKm }
	}
	return best
}

function lay({ rng, shapes, roomAt }: LayLinesParams): (Track | null)[] {
	const placed: Vec3[][] = []
	return shapes.map((shape) => {
		const track = longest({
			rng,
			shape,
			openAt: (at) =>
				placed.reduce(
					(least, spots) =>
						spots.reduce(
							(near, other) =>
								Math.min(
									near,
									SWELLS.apartKm({ a: at, b: other }) - shape.lineGapKm,
								),
							least,
						),
					Math.min(shape.openKm, roomAt(at) - shape.landGapKm),
				),
		})
		if (!track || track.lengthKm < shape.leastKm) return null
		placed.push(
			track.points.filter((_, i) => i % SPOT_STRIDE === 0).map(({ at }) => at),
		)
		return track
	})
}

export const SEA_LINES = { longest, lay }
