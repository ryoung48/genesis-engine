import type { Vent } from "@/model/geography/deformable-lid/vents/types"
import { DISTRIBUTED_BODIES } from "@/model/geography/distributed/bodies"
import { DISCS } from "@/model/geography/lid/discs"
import { SWELLS } from "@/model/geography/lid/swells"
import { WALKS } from "@/model/geography/lid/walks"
import { RIDGE_ONLY_CONFIG } from "@/model/geography/ridge-only/ridge-only-config"
import type {
	PlanTrailsParams,
	Trails,
} from "@/model/geography/ridge-only/trails/types"
import { TRACKS } from "@/model/geography/squishy-lid/tracks"
import { MATH } from "@/model/shared/math/core"
import type { Vec3 } from "@/model/shared/math/vec3/types"
import { RNG } from "@/model/shared/random/rng"

const T = RIDGE_ONLY_CONFIG.trails
const PLAN_SALT = 0xa401
const STRIDE = 6
const RAD = Math.PI / 180

function plan({ mesh, seed, inlandKm, ridges }: PlanTrailsParams): Trails {
	const rng = RNG.makeRng((seed ^ PLAN_SALT) >>> 0)
	const nearest = DISCS.nearest(mesh)
	const draw = (range: readonly [number, number]) =>
		MATH.within({ range, at: rng() })
	const crests = ridges.flatMap(({ track }) =>
		track.points.filter((_, i) => i % STRIDE === 0).map(({ at }) => at),
	)
	const wanted = Math.round(draw(T.count))
	const out: Trails = { shoals: [], vents: [] }
	for (let i = 0; i < T.tries && out.vents.length < wanted; i++) {
		const start = SWELLS.randomPoint(rng)
		const steps = Array.from({ length: Math.round(draw(T.steps)) - 1 }, () =>
			draw(T.stepKm),
		)
		const lengthKm = steps.reduce((sum, km) => sum + km, 0)
		const crest = crests.reduce<Vec3 | null>(
			(best, at) =>
				best &&
				SWELLS.apartKm({ a: start, b: best }) <=
					SWELLS.apartKm({ a: start, b: at })
					? best
					: at,
			null,
		)
		const curl = RAD * draw(T.curlDeg)
		const away = WALKS.toward({
			from: start,
			to: crest ?? SWELLS.randomPoint(rng),
		})
		const track = TRACKS.trace({
			start: { at: start, along: [-away[0], -away[1], -away[2]] },
			lengthKm,
			bendAt: (km) => (curl * km) / lengthKm,
		})
		const blocked = track.points.some(
			({ at }, k) =>
				k % STRIDE === 0 &&
				(inlandKm[nearest(at)] > -T.clearKm ||
					crests.some(
						(other) => SWELLS.apartKm({ a: at, b: other }) < T.lineGapKm,
					) ||
					out.shoals.some(
						(other) => SWELLS.apartKm({ a: at, b: other.at }) < T.apartKm,
					)),
		)
		if (blocked) continue
		let km = 0
		const chain = [0, ...steps].map((stepKm, k): Vent => {
			km += stepKm
			const shape = k === 0 ? T.first : T.later
			const longKm = draw(shape.longKm)
			const at = DISTRIBUTED_BODIES.offset({
				track,
				km,
				offKm: k === 0 ? 0 : T.strayKm * (2 * rng() - 1),
			})
			return {
				at,
				region: nearest(at),
				kind: "hotspot",
				shoal: {
					along: TRACKS.at({ track, km }).along,
					longKm,
					wideKm: longKm * draw(shape.wideShare),
					topKm: draw(shape.topKm) - T.fadeKm * k,
					curve: draw(T.curve),
				},
			}
		})
		out.shoals.push(...chain)
		out.vents.push(start)
	}
	return out
}

export const TRAILS = { plan }
