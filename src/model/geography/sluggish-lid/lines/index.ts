import { DISCS } from "@/model/geography/lid/discs"
import { SEA_LINES } from "@/model/geography/lid/sea-lines"
import type {
	PlanLinesParams,
	SeaLines,
} from "@/model/geography/sluggish-lid/lines/types"
import { SLUGGISH_CONFIG } from "@/model/geography/sluggish-lid/sluggish-config"
import { TRACKS } from "@/model/geography/squishy-lid/tracks"
import { MATH } from "@/model/shared/math/core"
import { RNG } from "@/model/shared/random/rng"

const { trenches: T, ridges: R } = SLUGGISH_CONFIG
const PLAN_SALT = 0x8f11
const TRENCH_FRAME_KM = 2400
const RIDGE_FRAME_KM = 3600

function plan({ mesh, seed, inlandKm }: PlanLinesParams): SeaLines {
	const rng = RNG.makeRng((seed ^ PLAN_SALT) >>> 0)
	const nearest = DISCS.nearest(mesh)
	const wanted = (shape: typeof T | typeof R) =>
		Math.round(MATH.within({ range: shape.count, at: rng() }))
	const queue = [T, R]
	if (wanted(T) > 1) queue.push(T)
	if (wanted(R) > 1) queue.push(R)
	const out: SeaLines = { trenches: [], ridges: [] }
	SEA_LINES.lay({
		rng,
		shapes: queue,
		roomAt: (at) => -inlandKm[nearest(at)],
	}).forEach((track, lane) => {
		if (!track) return
		const trench = queue[lane] === T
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
