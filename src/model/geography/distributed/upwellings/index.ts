import type { Vent } from "@/model/geography/deformable-lid/vents/types"
import { DISTRIBUTED_CONFIG } from "@/model/geography/distributed/distributed-config"
import type { PlanUpwellingsParams } from "@/model/geography/distributed/upwellings/types"
import { DISCS } from "@/model/geography/lid/discs"
import { SWELLS } from "@/model/geography/lid/swells"
import { WALKS } from "@/model/geography/lid/walks"
import { TRACKS } from "@/model/geography/squishy-lid/tracks"
import { MATH } from "@/model/shared/math/core"
import { VEC3 } from "@/model/shared/math/vec3"
import { RNG } from "@/model/shared/random/rng"

const U = DISTRIBUTED_CONFIG.upwellings
const PLAN_SALT = 0xd401

function plan({
	mesh,
	seed,
	inlandKm,
	pieces,
	quiet,
	heading,
}: PlanUpwellingsParams): Vent[] {
	const rng = RNG.makeRng((seed ^ PLAN_SALT) >>> 0)
	const nearest = DISCS.nearest(mesh)
	const draw = (range: readonly [number, number]) =>
		MATH.within({ range, at: rng() })
	const total = quiet.reduce((sum, { lengthKm }) => sum + lengthKm, 0)
	const pick = () => {
		if (rng() > U.onQuiet || total <= 0) return SWELLS.randomPoint(rng)
		let km = total * rng()
		const track =
			quiet.find(({ lengthKm }) => {
				km -= lengthKm
				return km <= 0
			}) ?? quiet[0]
		const { at, along } = TRACKS.at({ track, km: track.lengthKm + km })
		return WALKS.stride({
			at,
			along: VEC3.cross({ a: at, b: along }),
			km: 260 * (2 * rng() - 1),
		}).at
	}
	const out: Vent[] = []
	let seaShare = 0
	for (let r = 0; r < mesh.numRegions; r++)
		if (inlandKm[r] <= 0) seaShare += mesh.regionArea[r] / (4 * Math.PI)
	const wanted = Math.round(U.count * seaShare)
	for (let i = 0; i < wanted * U.tries && out.length < wanted; i++) {
		const at = pick()
		const region = nearest(at)
		if (inlandKm[region] > -U.clearKm) continue
		if (
			pieces.some(
				({ alongKm, acrossKm, track }) =>
					Math.abs(acrossKm[region]) < U.clearKm &&
					alongKm[region] > -200 &&
					alongKm[region] < track.lengthKm + 200,
			) ||
			out.some((vent) => SWELLS.apartKm({ a: at, b: vent.at }) < U.apartKm)
		)
			continue
		const bare = rng() < U.bareVent
		const longKm = draw(U.longKm)
		out.push({
			at,
			region,
			kind: "hotspot",
			shoal: bare
				? null
				: {
						along: VEC3.at({ xyz: heading, cell: region }),
						longKm,
						wideKm: longKm * draw(U.wideShare),
						topKm: MATH.within({ range: U.topKm, at: rng() ** U.topPower }),
						curve: draw(U.curve),
					},
		})
	}
	return out
}

export const UPWELLINGS = { plan }
