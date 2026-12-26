import { EPISODIC_CONFIG } from "@/model/geography/episodic-lid/episodic-config"
import type {
	BranchParams,
	PlanSuturesParams,
	SutureSite,
	SutureTrackParams,
	TrunkFit,
} from "@/model/geography/episodic-lid/sutures/types"
import { DISCS } from "@/model/geography/lid/discs"
import { SWELLS } from "@/model/geography/lid/swells"
import type { Fold } from "@/model/geography/squishy-lid/folds/types"
import { TRACKS } from "@/model/geography/squishy-lid/tracks"
import type { Track } from "@/model/geography/squishy-lid/tracks/types"
import { MATH } from "@/model/shared/math/core"
import { VEC3 } from "@/model/shared/math/vec3"
import type { Vec3 } from "@/model/shared/math/vec3/types"
import { RNG } from "@/model/shared/random/rng"
import { SPREAD } from "@/model/shared/spread"

const U = EPISODIC_CONFIG.sutures
const PLAN_SALT = 0x7e51
const RAD = Math.PI / 180
const STRIDE = 4

function openTrack({ site, start, lengthKm }: SutureTrackParams): Track {
	const { rng } = site
	const swing =
		RAD * MATH.within({ range: U.swingDeg, at: rng() }) * (rng() < 0.5 ? -1 : 1)
	const waveKm = lengthKm * (0.7 + 0.7 * rng())
	const phase = 2 * Math.PI * rng()
	return TRACKS.trace({
		start,
		lengthKm,
		bendAt: (km) => swing * Math.sin((2 * Math.PI * km) / waveKm + phase),
	})
}

function branch({ site, trunk, side, lane }: BranchParams): Fold | null {
	const { rng, inlandAt, clearAt } = site
	const draw = (range: readonly [number, number]) =>
		MATH.within({ range, at: rng() })
	let best: Track | null = null
	for (let i = 0; i < 24; i++) {
		const root = TRACKS.at({
			track: trunk.track,
			km: trunk.track.lengthKm * draw(U.branchAt),
		})
		const track = openTrack({
			site,
			start: TRACKS.turned({
				walker: root,
				angle: side * RAD * draw(U.branchDeg),
			}),
			lengthKm: draw(U.branchKm),
		})
		const wet = track.points.findIndex(
			({ at }) => inlandAt(at) < U.shoreKm || !clearAt(at),
		)
		const points = wet < 0 ? track.points : track.points.slice(0, wet)
		if (points.length <= (best?.points.length ?? U.branchKm[0] / TRACKS.stepKm))
			continue
		best = { points, lengthKm: (points.length - 1) * TRACKS.stepKm }
	}
	return (
		best && {
			track: best,
			halfKm: trunk.halfKm * draw(U.branchHalf),
			flare: [1.25, 0.6],
			coastSide: 0,
			peakKm: trunk.peakKm * draw(U.branchPeak),
			plateau: false,
			skirts: true,
			vents: [],
			lane,
		}
	)
}

function plan({ mesh, seed, inlandKm, margins }: PlanSuturesParams): Fold[] {
	const rng = RNG.makeRng((seed ^ PLAN_SALT) >>> 0)
	const nearest = DISCS.nearest(mesh)
	const fronts = margins.flatMap(({ track }) =>
		track.points.filter((_, i) => i % (2 * STRIDE) === 0).map(({ at }) => at),
	)
	const site: SutureSite = {
		rng,
		inlandAt: (at) => inlandKm[nearest(at)],
		clearAt: (at) =>
			fronts.every(
				(other) => SWELLS.apartKm({ a: at, b: other }) > U.marginGapKm,
			),
	}
	const lands = SPREAD.components({
		mesh,
		isMember: (r) => inlandKm[r] > 0,
		canConnect: () => true,
	}).cells.map((cells) => ({
		cells,
		areaKm2:
			SWELLS.earthKm ** 2 *
			cells.reduce((sum, r) => sum + mesh.regionArea[r], 0),
	}))
	const landKm2 = lands.reduce((sum, { areaKm2 }) => sum + areaKm2, 0)
	const wanted = Math.max(1, Math.round(landKm2 / U.perAreaKm2))
	const folds: Fold[] = []
	const taken: Vec3[] = []
	for (let n = 0; n < wanted; n++) {
		let best: TrunkFit | null = null
		for (const { cells, areaKm2 } of lands) {
			const longest = Math.min(
				U.lengthKm[1],
				U.lengthShare * Math.sqrt(areaKm2),
			)
			for (const scale of U.scales) {
				const lengthKm = scale * longest
				if (lengthKm < U.lengthKm[0]) continue
				for (let i = 0; i < U.tries / U.scales.length; i++) {
					const at = VEC3.at({
						xyz: mesh.r_xyz,
						cell: cells[Math.floor(rng() * cells.length)],
					})
					const along = VEC3.unit(
						VEC3.cross({ a: at, b: SWELLS.randomPoint(rng) }),
					)
					const track = openTrack({ site, start: { at, along }, lengthKm })
					const sampled = track.points.filter((_, k) => k % STRIDE === 0)
					let room = 0
					for (const point of sampled) {
						const inland = site.inlandAt(point.at)
						if (
							inland < U.shoreKm ||
							!site.clearAt(point.at) ||
							taken.some(
								(other) =>
									SWELLS.apartKm({ a: point.at, b: other }) < U.marginGapKm,
							)
						) {
							room = -Infinity
							break
						}
						room += Math.min(1, inland / U.insideKm)
					}
					const score =
						room === -Infinity ? 0 : (room / sampled.length) * lengthKm
					if (score > (best?.score ?? 0)) best = { track, score }
				}
			}
		}
		if (!best) break
		const { track } = best
		taken.push(
			...track.points.filter((_, i) => i % STRIDE === 0).map(({ at }) => at),
		)
		const trunk: Fold = {
			track,
			halfKm: MATH.clamp({
				value: U.halfShare * track.lengthKm,
				lo: U.halfKm[0],
				hi: U.halfKm[1],
			}),
			flare: [1.15, 0.7],
			coastSide: 0,
			peakKm: MATH.within({ range: U.peakKm, at: rng() }),
			plateau: false,
			skirts: true,
			vents: [],
			lane: 40 + 10 * n,
		}
		folds.push(trunk)
		const count = Math.round(MATH.within({ range: U.branches, at: rng() }))
		const first = rng() < 0.5 ? -1 : 1
		for (let k = 0; k < count; k++) {
			const arm = branch({
				site,
				trunk,
				side: k % 2 ? -first : first,
				lane: trunk.lane + 1 + k,
			})
			if (arm) folds.push(arm)
		}
	}
	return folds
}

export const SUTURES = { plan }
