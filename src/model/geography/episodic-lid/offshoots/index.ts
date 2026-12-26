import { EPISODIC_CONFIG } from "@/model/geography/episodic-lid/episodic-config"
import type { GrowOffshootsParams } from "@/model/geography/episodic-lid/offshoots/types"
import { DISCS } from "@/model/geography/lid/discs"
import type { Fold } from "@/model/geography/squishy-lid/folds/types"
import { TRACKS } from "@/model/geography/squishy-lid/tracks"
import { MATH } from "@/model/shared/math/core"
import { RNG } from "@/model/shared/random/rng"

const O = EPISODIC_CONFIG.offshoots
const OFFSHOOT_SALT = 0x7e7b
const RAD = Math.PI / 180

function grow({ mesh, seed, inlandKm, folds }: GrowOffshootsParams): Fold[] {
	const rng = RNG.makeRng((seed ^ OFFSHOOT_SALT) >>> 0)
	const nearest = DISCS.nearest(mesh)
	const pick = (range: readonly [number, number]) =>
		MATH.within({ range, at: rng() })
	return folds.flatMap((fold) => {
		const wide = pick(O.wideEnd)
		const flip = rng() < 0.5
		const main: Fold = {
			...fold,
			halfKm: fold.halfKm * O.mainHalf,
			flare: flip ? [wide, 1.5 - wide] : [1.5 - wide, wide],
			skirts: true,
		}
		const { track, halfKm, peakKm, lane } = main
		const side = rng() < 0.5 ? -1 : 1
		const count = Math.round(pick(O.count))
		const arms = Array.from({ length: count }, (_, i): Fold => {
			const root = TRACKS.at({ track, km: track.lengthKm * pick(O.at) })
			const lengthKm = track.lengthKm * pick(O.length)
			const bend = pick(O.bend) * (rng() < 0.5 ? -1 : 1)
			const drawn = TRACKS.trace({
				start: TRACKS.turned({
					walker: root,
					angle:
						(i % 2 ? -side : side) * RAD * pick(O.turnDeg) +
						(rng() < 0.5 ? Math.PI : 0),
				}),
				lengthKm,
				bendAt: (km) => bend * (km / lengthKm),
			})
			const wet = drawn.points.findIndex(
				({ at }) => inlandKm[nearest(at)] < O.shoreKm,
			)
			const points = wet < 0 ? drawn.points : drawn.points.slice(0, wet)
			return {
				track: { points, lengthKm: (points.length - 1) * TRACKS.stepKm },
				halfKm: halfKm * pick(O.half),
				flare: [1.2, 0.5],
				peakKm: peakKm * pick(O.peak),
				coastSide: 0,
				plateau: false,
				skirts: true,
				vents: [],
				lane: lane + 0.31 * (i + 1),
			}
		})
		return [main, ...arms.filter(({ track: { points } }) => points.length > 3)]
	})
}

export const OFFSHOOTS = { grow }
