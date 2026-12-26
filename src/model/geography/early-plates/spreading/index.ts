import { DISTRIBUTED_BODIES } from "@/model/geography/distributed/bodies"
import { EARLY_CONFIG } from "@/model/geography/early-plates/early-config"
import type {
	BandParams,
	PlaceRidgeVentsParams,
	PlanRidgesParams,
	Ridge,
	RidgeVents,
} from "@/model/geography/early-plates/spreading/types"
import { DISCS } from "@/model/geography/lid/discs"
import { SEA_LINES } from "@/model/geography/lid/sea-lines"
import { SWELLS } from "@/model/geography/lid/swells"
import { TRACKS } from "@/model/geography/squishy-lid/tracks"
import type { Track } from "@/model/geography/squishy-lid/tracks/types"
import { MATH } from "@/model/shared/math/core"
import type { Vec3 } from "@/model/shared/math/vec3/types"
import { RNG } from "@/model/shared/random/rng"

const R = EARLY_CONFIG.ridges
const PLAN_SALT = 0xe401
const BAND_SALT = 0xe402
const VENT_SALT = 0xe403
const STRIDE = 8

function spotsOf({ points }: Track): Vec3[] {
	return points.filter((_, i) => i % STRIDE === 0).map(({ at }) => at)
}

function plan({
	mesh,
	seed,
	inlandKm,
	rifts,
	chains,
}: PlanRidgesParams): Ridge[] {
	const rng = RNG.makeRng((seed ^ PLAN_SALT) >>> 0)
	const nearest = DISCS.nearest(mesh)
	const taken = chains.flatMap(spotsOf)
	const gapTo = ({ at, spots }: { at: Vec3; spots: Vec3[] }) =>
		spots.reduce(
			(least, other) => Math.min(least, SWELLS.apartKm({ a: at, b: other })),
			Infinity,
		)
	const tracks: { track: Track; rooted: boolean }[] = []
	for (const rift of rifts) {
		const clear = rift.points.findIndex(
			({ at }, i) => i % 4 === 0 && inlandKm[nearest(at)] < -R.gulfKm,
		)
		if (clear < 0) continue
		const end = rift.points.findIndex(
			({ at }, i) =>
				i > clear &&
				i % 4 === 0 &&
				(inlandKm[nearest(at)] > -0.5 * R.gulfKm ||
					gapTo({ at, spots: taken }) < R.trenchGapKm),
		)
		const points = rift.points.slice(0, end < 0 ? undefined : end)
		const lengthKm = (points.length - 1) * TRACKS.stepKm
		if (lengthKm - clear * TRACKS.stepKm < R.leastKm) continue
		tracks.push({ track: { points, lengthKm }, rooted: true })
	}
	const wanted = Math.round(MATH.within({ range: R.count, at: rng() }))
	while (tracks.length < wanted) {
		const lines = tracks.flatMap(({ track }) => spotsOf(track))
		const track = SEA_LINES.longest({
			rng,
			shape: R.free,
			openAt: (at) =>
				Math.min(
					R.openKm,
					-inlandKm[nearest(at)] - R.landGapKm,
					gapTo({ at, spots: taken }) - R.trenchGapKm,
					gapTo({ at, spots: lines }) - R.apartKm,
				),
		})
		if (!track || track.lengthKm < R.leastKm) break
		tracks.push({ track, rooted: false })
	}
	return tracks.map(({ track, rooted }, lane) => ({
		track,
		rooted,
		lane,
		...TRACKS.frame({ mesh, track, reachKm: R.reachKm }),
	}))
}

function bandKm({ mesh, seed, ridges, wide, thin }: BandParams): Float32Array {
	const grain = TRACKS.grain((seed ^ BAND_SALT) >>> 0)
	const out = new Float32Array(mesh.numRegions).fill(-Infinity)
	for (const { track, rooted, alongKm, acrossKm, lane } of ridges)
		for (let r = 0; r < mesh.numRegions; r++) {
			if (acrossKm[r] === Infinity) continue
			const along = MATH.clamp({ value: alongKm[r], lo: 0, hi: track.lengthKm })
			const beyond = Math.abs(alongKm[r] - along)
			const share = along / track.lengthKm
			const side = grain({
				alongKm: along,
				acrossKm: 0,
				longKm: R.bulgeKm,
				wideKm: 1,
				lane: lane + (acrossKm[r] > 0 ? 0.7 : 0.3),
			})
			const halfKm =
				DISTRIBUTED_BODIES.valueAt({
					values: rooted ? R.rootedHalfKm : R.halfKm,
					at: share,
				}) *
				(1 + R.bulge * side)
			const farKm = Math.hypot(acrossKm[r], 1.6 * beyond)
			const t =
				farKm / halfKm -
				MATH.clamp01(farKm / 500) *
					(R.raggedWide * wide[r] + R.raggedThin * thin[r])
			const nickKm =
				R.nickKm *
				MATH.ramp({
					range: [0.35, 0.5],
					x: grain({
						alongKm: along,
						acrossKm: acrossKm[r],
						longKm: 700,
						wideKm: 160,
						lane: lane + 0.5,
					}),
				}) *
				MATH.ramp({ range: [260, 60], x: farKm })
			out[r] = Math.max(
				out[r],
				R.topKm - R.fallKm * Math.max(0, t) ** R.fallPower - nickKm,
			)
		}
	return out
}

function vents({
	mesh,
	seed,
	inlandKm,
	ridges,
}: PlaceRidgeVentsParams): RidgeVents {
	const nearest = DISCS.nearest(mesh)
	const rng = RNG.makeRng((seed ^ VENT_SALT) >>> 0)
	const spacing = () => MATH.within({ range: R.ventSpacingKm, at: rng() })
	return ridges.flatMap(({ track }) => {
		const out: RidgeVents = []
		for (let km = 0.3 * spacing(); km < track.lengthKm - 150; km += spacing()) {
			const { along } = TRACKS.at({ track, km })
			const at = DISTRIBUTED_BODIES.offset({
				track,
				km,
				offKm: R.ventStrayKm * (2 * rng() - 1),
			})
			if (Math.abs(inlandKm[nearest(at)]) > R.ventCoastKm)
				out.push({ at, strike: along, kind: "rift" })
		}
		return out
	})
}

export const EARLY_RIDGES = { plan, bandKm, vents }
