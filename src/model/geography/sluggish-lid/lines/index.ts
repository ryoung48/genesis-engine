import { DISCS } from "@/model/geography/lid/discs"
import { SEA_LINES } from "@/model/geography/lid/sea-lines"
import { SWELLS } from "@/model/geography/lid/swells"
import type {
	PlacedLine,
	PlanLinesParams,
	SeaLines,
} from "@/model/geography/sluggish-lid/lines/types"
import { SLUGGISH_CONFIG } from "@/model/geography/sluggish-lid/sluggish-config"
import { TRACKS } from "@/model/geography/squishy-lid/tracks"
import { MATH } from "@/model/shared/math/core"
import type { Vec3 } from "@/model/shared/math/vec3/types"
import { RNG } from "@/model/shared/random/rng"

const { trenches: T, ridges: R } = SLUGGISH_CONFIG
const PLAN_SALT = 0x8f11
const STRIDE = 6
const TRENCH_FRAME_KM = 2400
const RIDGE_FRAME_KM = 3600

function plan({ mesh, seed, inlandKm }: PlanLinesParams): SeaLines {
	const rng = RNG.makeRng((seed ^ PLAN_SALT) >>> 0)
	const nearest = DISCS.nearest(mesh)
	const placed: PlacedLine[] = []
	const draw = (shape: typeof T | typeof R) => {
		const track = SEA_LINES.longest({
			rng,
			shape,
			openAt: (at: Vec3) =>
				placed.reduce(
					(least, { spots }) =>
						spots.reduce(
							(near, other) =>
								Math.min(
									near,
									SWELLS.apartKm({ a: at, b: other }) - shape.lineGapKm,
								),
							least,
						),
					Math.min(shape.openKm, -inlandKm[nearest(at)] - shape.landGapKm),
				),
		})
		if (!track || track.lengthKm < shape.leastKm) return null
		placed.push({
			track,
			spots: track.points
				.filter((_, i) => i % STRIDE === 0)
				.map(({ at }) => at),
		})
		return track
	}
	const wanted = (shape: typeof T | typeof R) =>
		Math.round(MATH.within({ range: shape.count, at: rng() }))
	const queue = [T, R]
	if (wanted(T) > 1) queue.push(T)
	if (wanted(R) > 1) queue.push(R)
	const out: SeaLines = { trenches: [], ridges: [] }
	queue.forEach((shape, lane) => {
		const track = draw(shape)
		if (!track) return
		const trench = shape === T
		;(trench ? out.trenches : out.ridges).push({
			track,
			lane,
			...TRACKS.frame({
				mesh,
				track,
				reachKm: trench ? TRENCH_FRAME_KM : RIDGE_FRAME_KM,
			}),
		})
	})
	return out
}

export const PLATE_LINES = { plan }
