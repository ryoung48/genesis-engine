import type { Vent } from "@/model/geography/deformable-lid/vents/types"
import { DISCS } from "@/model/geography/lid/discs"
import { WALKS } from "@/model/geography/lid/walks"
import type {
	Arcs,
	CurvatureParams,
	PlanArcsParams,
} from "@/model/geography/sluggish-lid/arcs/types"
import { SLUGGISH_CONFIG } from "@/model/geography/sluggish-lid/sluggish-config"
import { TRACKS } from "@/model/geography/squishy-lid/tracks"
import { MATH } from "@/model/shared/math/core"
import { VEC3 } from "@/model/shared/math/vec3"
import { RNG } from "@/model/shared/random/rng"

const A = SLUGGISH_CONFIG.arcs
const PLAN_SALT = 0x8f21
const RAD = Math.PI / 180
const LOOK_KM = 780

function curvature({ track, km }: CurvatureParams): number {
	const [from, middle, to] = [km - LOOK_KM, km, km + LOOK_KM].map((at) =>
		TRACKS.at({ track, km: at }),
	)
	const side = VEC3.cross({ a: middle.at, b: middle.along })
	return (
		(VEC3.dot({ a: to.along, b: side }) -
			VEC3.dot({ a: from.along, b: side })) /
		(2 * LOOK_KM)
	)
}

function plan({ mesh, seed, trenches }: PlanArcsParams): Arcs {
	const rng = RNG.makeRng((seed ^ PLAN_SALT) >>> 0)
	const nearest = DISCS.nearest(mesh)
	const draw = (range: readonly [number, number]) =>
		MATH.within({ range, at: rng() })
	const shoals: Vent[] = []
	const vents: Vent[] = []
	for (const { track } of trenches) {
		const first = rng()
		for (const side of [-1, 1])
			for (
				let km = A.endKm + (side < 0 ? first : (first + 0.5) % 1) * 1500;
				km < track.lengthKm - A.endKm;
				km += draw(A.spacingKm)
			) {
				const walker = TRACKS.at({ track, km })
				const across = VEC3.cross({ a: walker.at, b: walker.along })
				const { at, along: outward } = WALKS.stride({
					at: walker.at,
					along: across,
					km:
						side *
						(draw(A.offsetKm) +
							A.bowKm * Math.sin((Math.PI * km) / track.lengthKm)),
				})
				const longKm = draw(A.longKm)
				const along = VEC3.rotateAbout({
					p: VEC3.cross({ a: outward, b: at }),
					axis: at,
					angle: RAD * draw(A.leanDeg),
				})
				const shoal: Vent = {
					at,
					region: nearest(at),
					kind: "arc",
					shoal: {
						along,
						longKm,
						wideKm: draw(A.wideKm),
						topKm: draw(A.topKm),
						curve: 0.5 * curvature({ track, km }) * longKm,
					},
				}
				shoals.push(shoal)
				if (rng() >= A.ventChance) continue
				const summit = WALKS.stride({
					at,
					along,
					km: longKm * draw(A.ventAt),
				}).at
				vents.push({
					at: summit,
					region: nearest(summit),
					kind: "arc",
					shoal: null,
				})
			}
	}
	return { shoals, vents }
}

export const DOUBLE_ARCS = { plan }
