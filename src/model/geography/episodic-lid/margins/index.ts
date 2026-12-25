import { EPISODIC_CONFIG } from "@/model/geography/episodic-lid/episodic-config"
import type {
	ArcIsland,
	BesideParams,
	CropParams,
	CurlParams,
	IslandsAlongParams,
	JudgedRoute,
	JudgeParams,
	MakeMarginParams,
	Margin,
	MarginSite,
	PlanCurlsParams,
	PlanMarginsParams,
	PointKind,
	StretchParams,
	TwoWayParams,
} from "@/model/geography/episodic-lid/margins/types"
import { DISCS } from "@/model/geography/lid/discs"
import { SWELLS } from "@/model/geography/lid/swells"
import { WALKS } from "@/model/geography/lid/walks"
import type { Walker } from "@/model/geography/lid/walks/types"
import { TRACKS } from "@/model/geography/squishy-lid/tracks"
import type { Track } from "@/model/geography/squishy-lid/tracks/types"
import { MATH } from "@/model/shared/math/core"
import { VEC3 } from "@/model/shared/math/vec3"
import type { Vec3 } from "@/model/shared/math/vec3/types"
import { RNG } from "@/model/shared/random/rng"

const M = EPISODIC_CONFIG.margins
const K = EPISODIC_CONFIG.curls
const A = EPISODIC_CONFIG.arcs
const C = EPISODIC_CONFIG.coast
const PLAN_SALT = 0x7e01
const CURL_SALT = 0x7e02
const RAD = Math.PI / 180
const STRIDE = M.sampleKm / TRACKS.stepKm
const FRAME_KM = 2900

function openSite({
	mesh,
	seed,
	inlandKm,
	margins,
}: PlanCurlsParams): MarginSite {
	const nearest = DISCS.nearest(mesh)
	return {
		mesh,
		rng: RNG.makeRng(seed),
		inlandAt: (at) => inlandKm[nearest(at)],
		taken: margins.flatMap(({ track }) =>
			track.points.filter((_, i) => i % STRIDE === 0).map(({ at }) => at),
		),
	}
}

function beside({ walker, km }: BesideParams): Vec3 {
	return WALKS.stride({
		at: walker.at,
		along: VEC3.cross({ a: walker.at, b: walker.along }),
		km,
	}).at
}

function back({ at, along }: Walker): Walker {
	return { at, along: [-along[0], -along[1], -along[2]] }
}

function twoWay({ middle, reachKm, bendAt }: TwoWayParams): Track {
	const ahead = TRACKS.trace({ start: middle, lengthKm: reachKm, bendAt })
	const behind = TRACKS.trace({
		start: back(middle),
		lengthKm: reachKm,
		bendAt: (km) => bendAt(-km),
	})
	return {
		points: [...behind.points.slice(1).reverse().map(back), ...ahead.points],
		lengthKm: behind.lengthKm + ahead.lengthKm,
	}
}

function crop({ track, from, to }: CropParams): Track {
	return {
		points: track.points.slice(from, to + 1),
		lengthKm: (to - from) * TRACKS.stepKm,
	}
}

function stretch({
	kinds,
	from,
	step,
	kind,
	most,
	gaps,
}: StretchParams): number {
	let last = from
	let missed = 0
	for (let n = 1; n <= most; n++) {
		const i = from + step * n
		if (kinds[i] === undefined || kinds[i] === "blocked") break
		if (kinds[i] === kind) {
			last = i
			missed = 0
		} else if (++missed > gaps) break
	}
	return last
}

function judge({ site, track }: JudgeParams): JudgedRoute {
	const { rng, inlandAt, taken } = site
	const sampled = track.points.filter((_, i) => i % STRIDE === 0)
	const kinds = sampled.map((walker): PointKind => {
		if (
			inlandAt(walker.at) >= 0 ||
			inlandAt(beside({ walker, km: -M.seawardKm })) >= 0 ||
			taken.some(
				(other) => SWELLS.apartKm({ a: walker.at, b: other }) < M.apartKm,
			)
		)
			return "blocked"
		return inlandAt(beside({ walker, km: M.insetKm + M.landwardKm })) > 0
			? "coast"
			: "open"
	})
	const none: JudgedRoute = { track, shore: null, score: 0 }
	const middle = (sampled.length - 1) / 2
	if (kinds[middle] !== "coast") return none
	const samples = (km: number) => Math.round(km / M.sampleKm)
	const run = { most: samples(M.coastKm[1] / 2), gaps: M.gapSamples }
	const [low, high] = ([-1, 1] as const).map((step) =>
		stretch({ kinds, from: middle, step, kind: "coast", ...run }),
	)
	const coastKm = (high - low) * M.sampleKm
	if (coastKm < M.coastKm[0]) return none
	const misfit =
		sampled
			.slice(low, high + 1)
			.reduce(
				(sum, walker) =>
					sum +
					Math.min(
						1,
						Math.abs(inlandAt(beside({ walker, km: M.insetKm }))) / 600,
					),
				0,
			) /
		(high - low + 1)
	const stripKm = MATH.within({ range: C.stripLongKm, at: rng() })
	const longKm = MATH.within({ range: M.tailKm[1], at: rng() })
	const shortKm =
		C.stripOut * stripKm + MATH.within({ range: M.tailKm[0], at: rng() })
	const wantedStrip = rng() < 0.5 ? -1 : 1
	const tail = ({ from, step }: Pick<StretchParams, "from" | "step">) =>
		stretch({
			kinds,
			from,
			step,
			kind: "open",
			most: samples(step === wantedStrip ? shortKm : longKm),
			gaps: 0,
		})
	const start = tail({ from: low, step: -1 })
	const end = tail({ from: high, step: 1 })
	const openKm = M.sampleKm * (wantedStrip < 0 ? low - start : end - high)
	const strip = openKm < C.leastOutKm ? 0 : wantedStrip
	const outKm = strip && Math.min(C.stripOut * stripKm, 0.6 * openKm)
	const stripped = strip && Math.min(stripKm, outKm + 0.4 * coastKm)
	return {
		track: crop({ track, from: start * STRIDE, to: end * STRIDE }),
		shore: {
			fromKm: (low - start) * M.sampleKm - (strip < 0 ? outKm : 0),
			toKm: (high - start) * M.sampleKm + (strip > 0 ? outKm : 0),
			strip,
			stripKm: stripped,
		},
		score:
			coastKm * (1 - M.misfit * misfit) +
			M.tailWorth * (end - start - (high - low)) * M.sampleKm,
	}
}

function islandsAlong({
	rng,
	track,
	shore,
	insetKm,
}: IslandsAlongParams): ArcIsland[] {
	const draw = (range: readonly [number, number]) =>
		MATH.within({ range, at: rng() })
	const out: ArcIsland[] = []
	for (
		let km = draw(A.spacingKm) * 0.6;
		km < track.lengthKm - A.halfLongKm[0];
		km += MATH.within({ range: A.spacingKm, at: rng() ** A.bunched })
	) {
		const halfLongKm = MATH.within({
			range: A.halfLongKm,
			at: rng() ** A.bunched,
		})
		if (
			shore &&
			km + halfLongKm > shore.fromKm - 150 &&
			km - halfLongKm < shore.toKm + 150
		)
			continue
		out.push({
			alongKm: km,
			acrossKm: insetKm + 60 + A.strayKm * (2 * rng() - 1),
			halfLongKm,
			halfWideKm: draw(A.halfWideKm),
			peakKm: draw(A.peakKm),
			vent: rng() < A.ventShare,
		})
	}
	return out
}

function make({ mesh, track, ...rest }: MakeMarginParams): Margin {
	return {
		track,
		...rest,
		...TRACKS.frame({ mesh, track, reachKm: FRAME_KM }),
	}
}

function plan(params: PlanMarginsParams): Margin[] {
	const { mesh, inlandKm, seed } = params
	const site = openSite({
		...params,
		seed: (seed ^ PLAN_SALT) >>> 0,
		margins: [],
	})
	const { rng, inlandAt, taken } = site
	const edgeKm = DISCS.meshEdgeKm(mesh.numRegions)
	const beach: number[] = []
	for (let r = 0; r < mesh.numRegions; r++)
		if (inlandKm[r] > 0 && inlandKm[r] < edgeKm) beach.push(r)
	const wanted = Math.round(MATH.within({ range: M.count, at: rng() }))
	const margins: Margin[] = []
	for (let lane = 0; lane < wanted && beach.length > 0; lane++) {
		let best: JudgedRoute | null = null
		for (let i = 0; i < M.tries; i++) {
			const shore = VEC3.at({
				xyz: mesh.r_xyz,
				cell: beach[Math.floor(rng() * beach.length)],
			})
			const base = VEC3.unit(
				VEC3.cross({ a: shore, b: SWELLS.randomPoint(rng) }),
			)
			let landward = base
			let steepest = -Infinity
			for (let k = 0; k < M.bearings; k++) {
				const { along } = TRACKS.turned({
					walker: { at: shore, along: base },
					angle: (2 * Math.PI * k) / M.bearings,
				})
				const rise =
					inlandAt(WALKS.stride({ at: shore, along, km: M.lookKm }).at) -
					inlandAt(WALKS.stride({ at: shore, along, km: -M.lookKm }).at)
				if (rise <= steepest) continue
				steepest = rise
				landward = along
			}
			const { at, along } = WALKS.stride({
				at: shore,
				along: landward,
				km: -M.insetKm,
			})
			const turn = (RAD * MATH.within({ range: M.turnDeg, at: rng() })) / 12000
			const waves = M.waves.map(({ km, deg }) => ({
				km: MATH.within({ range: km, at: rng() }),
				amp: Math.SQRT2 * deg * RAD,
				phase: 2 * Math.PI * rng(),
			}))
			const route = judge({
				site,
				track: twoWay({
					middle: { at, along: VEC3.cross({ a: along, b: at }) },
					reachKm: M.reachKm,
					bendAt: (km) =>
						waves.reduce(
							(sum, wave) =>
								sum +
								wave.amp *
									(Math.sin((2 * Math.PI * km) / wave.km + wave.phase) -
										Math.sin(wave.phase)),
							turn * km,
						),
				}),
			})
			if (route.score > (best?.score ?? 0)) best = route
		}
		if (!best) break
		const { track, shore } = best
		taken.push(
			...track.points.filter((_, i) => i % STRIDE === 0).map(({ at }) => at),
		)
		margins.push(
			make({
				mesh,
				track,
				shore,
				insetKm: M.insetKm,
				islands: islandsAlong({ rng, track, shore, insetKm: M.insetKm }),
				lane: 10 * lane,
			}),
		)
	}
	return margins
}

function curlTrack({ rng, at, radiusKm }: CurlParams): Track {
	const turn = RAD * MATH.within({ range: K.turnDeg, at: rng() })
	const spiral =
		(rng() < 0.5 ? -1 : 1) * MATH.within({ range: K.spiral, at: rng() })
	const phase = 2 * Math.PI * rng()
	const out = VEC3.unit(VEC3.cross({ a: at, b: SWELLS.randomPoint(rng) }))
	const rim = WALKS.stride({ at, along: out, km: radiusKm })
	const flat = Math.tan(radiusKm / SWELLS.earthKm) * SWELLS.earthKm
	const lengthKm = turn * Math.sin(radiusKm / SWELLS.earthKm) * SWELLS.earthKm
	return TRACKS.trace({
		start: { at: rim.at, along: VEC3.cross({ a: rim.at, b: rim.along }) },
		lengthKm,
		bendAt: (km) =>
			((km / flat) * (1 + spiral * (km / lengthKm - 0.5))) /
				(1 + 0.5 * spiral) +
			K.waveDeg *
				RAD *
				(Math.sin((2 * Math.PI * km) / K.waveKm + phase) - Math.sin(phase)),
	})
}

function planCurls(params: PlanCurlsParams): Margin[] {
	const { mesh, seed, margins } = params
	const site = openSite({ ...params, seed: (seed ^ CURL_SALT) >>> 0 })
	const { rng, inlandAt, taken } = site
	const wanted = Math.round(MATH.within({ range: K.count, at: rng() }))
	const curls: Margin[] = []
	for (let n = 0; n < wanted; n++) {
		let best: Track | null = null
		let radiusKm = 0
		for (let scale = 0; scale < K.scales && !best; scale++) {
			radiusKm =
				MATH.within({ range: K.radiusKm, at: scale / (K.scales - 1) }) *
				(n === 0 ? 1 : 0.8)
			let most = 0
			for (let i = 0; i < K.tries; i++) {
				const at = SWELLS.randomPoint(rng)
				const track = curlTrack({ rng, at, radiusKm })
				const room = track.points
					.filter((_, k) => k % (2 * STRIDE) === 0)
					.concat({ at, along: at })
					.reduce(
						(least, point) =>
							taken.reduce(
								(near, other) =>
									Math.min(
										near,
										SWELLS.apartKm({ a: point.at, b: other }) - K.roomKm,
									),
								Math.min(least, -inlandAt(point.at) - K.roomKm),
							),
						Infinity,
					)
				if (room <= most) continue
				most = room
				best = track
			}
		}
		if (!best) break
		taken.push(
			...best.points.filter((_, i) => i % STRIDE === 0).map(({ at }) => at),
		)
		const islands = islandsAlong({
			rng,
			track: best,
			shore: null,
			insetKm: K.insetKm,
		})
		islands.push({
			alongKm: best.lengthKm * (0.3 + 0.4 * rng()),
			acrossKm: radiusKm * MATH.within({ range: K.centreVent.at, at: rng() }),
			halfLongKm: 0.5 * K.centreVent.sizeKm,
			halfWideKm: 0.3 * K.centreVent.sizeKm,
			peakKm: 0.7,
			vent: true,
		})
		curls.push(
			make({
				mesh,
				track: best,
				shore: null,
				insetKm: K.insetKm,
				islands,
				lane: 10 * (margins.length + n),
			}),
		)
	}
	return curls
}

export const MARGINS = { plan, planCurls, beside }
