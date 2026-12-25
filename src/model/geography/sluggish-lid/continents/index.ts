import { BELTS } from "@/model/geography/deformable-lid/belts"
import { DISCS } from "@/model/geography/lid/discs"
import { SWELLS } from "@/model/geography/lid/swells"
import { WALKS } from "@/model/geography/lid/walks"
import type {
	Body,
	Continents,
	DrawBodyParams,
	FitBeltsParams,
	FitTrackParams,
	FoldBelt,
	GapParams,
	MakeBeltParams,
	PlaceBodiesParams,
	PlanContinentsParams,
	SpanParams,
	WindingParams,
} from "@/model/geography/sluggish-lid/continents/types"
import { SLUGGISH_CONFIG } from "@/model/geography/sluggish-lid/sluggish-config"
import { TRACKS } from "@/model/geography/squishy-lid/tracks"
import type { Track } from "@/model/geography/squishy-lid/tracks/types"
import { MATH } from "@/model/shared/math/core"
import { VEC3 } from "@/model/shared/math/vec3"
import type { Vec3 } from "@/model/shared/math/vec3/types"
import { RNG } from "@/model/shared/random/rng"

const O = SLUGGISH_CONFIG.outline
const L = SLUGGISH_CONFIG.bodies
const B = SLUGGISH_CONFIG.belts
const PLACE_SALT = 0x8f01
const BODY_SALT = 0x8f02
const FIT_SALT = 0x8f03
const SIZE_SALT = 0x8f04
const RAD = Math.PI / 180
const STRIDE = 8

function winding({ rng, middle, lengthKm }: WindingParams): Track {
	const draw = (range: readonly [number, number]) =>
		MATH.within({ range, at: rng() })
	const swing = RAD * draw(L.swingDeg) * (rng() < 0.5 ? -1 : 1)
	const waveKm = lengthKm * draw(L.swingShare)
	const phase = 2 * Math.PI * rng()
	return TRACKS.trace({
		start: WALKS.stride({ ...middle, km: -0.5 * lengthKm }),
		lengthKm,
		bendAt: (km) => swing * Math.sin((2 * Math.PI * km) / waveKm + phase),
	})
}

function sampled({ points }: Track): Vec3[] {
	return points.filter((_, i) => i % STRIDE === 0).map(({ at }) => at)
}

function drawBody({ rng, sizeKm }: DrawBodyParams): Body {
	const draw = (range: readonly [number, number]) =>
		MATH.within({ range, at: rng() })
	const centre = SWELLS.randomPoint(rng)
	const lengthKm = Math.min(L.longestKm, L.spineLength * sizeKm)
	const spine = winding({
		rng,
		middle: {
			at: centre,
			along: VEC3.unit(VEC3.cross({ a: centre, b: SWELLS.randomPoint(rng) })),
		},
		lengthKm,
	})
	const halfKm = (L.spineHalf * L.spineLength * sizeKm ** 2) / lengthKm
	const share = draw(L.shoulderAt)
	const root = TRACKS.at({
		track: spine,
		km: lengthKm * (rng() < 0.5 ? share : 1 - share),
	})
	const side = rng() < 0.5 ? -1 : 1
	const { at, along: outward } = WALKS.stride({
		at: root.at,
		along: VEC3.cross({ a: root.at, b: root.along }),
		km: side * draw(L.shoulderOut) * sizeKm,
	})
	const shoulder = {
		track: winding({
			rng,
			middle: TRACKS.turned({
				walker: { at, along: VEC3.cross({ a: outward, b: at }) },
				angle: RAD * draw(L.shoulderDeg) * (rng() < 0.5 ? -1 : 1),
			}),
			lengthKm: draw(L.shoulderLength) * sizeKm,
		}),
		halfKm: draw(L.shoulderHalf) * sizeKm,
	}
	const strands = [
		{ track: spine, halfKm },
		...(sizeKm > L.shoulderFromKm ? [shoulder] : []),
	]
	return {
		spine,
		halfKm,
		sizeKm,
		shoulder: strands[1] ?? null,
		spots: strands.flatMap((strand) =>
			sampled(strand.track).map((spot) => ({
				at: spot,
				halfKm: strand.halfKm,
			})),
		),
	}
}

function gapKm({ body, bodies }: GapParams): number {
	return bodies.reduce(
		(least, { spots }) =>
			spots.reduce(
				(near, a) =>
					body.spots.reduce(
						(nearest, b) =>
							Math.min(
								nearest,
								SWELLS.apartKm({ a: a.at, b: b.at }) - a.halfKm - b.halfKm,
							),
						near,
					),
				least,
			),
		Infinity,
	)
}

function placeBodies({ seed, shape }: PlaceBodiesParams): Body[] {
	const { landCoverage, landDistribution, continentSizeVariety } = shape
	const scarceKm2 =
		4 * Math.PI * SWELLS.earthKm ** 2 * Math.min(landCoverage, 1 - landCoverage)
	if (scarceKm2 <= 0) return []
	const count = Math.round(1 + landDistribution * (O.mostBodies - 1))
	const jitter = RNG.makeRng((seed ^ SIZE_SALT) >>> 0)
	const weights = Array.from(
		{ length: count },
		(_, i) =>
			O.sizeSpan ** (-continentSizeVariety * (i / Math.max(1, count - 1))) *
			(1 + O.sizeJitter * (2 * jitter() - 1)),
	)
	const total = weights.reduce((sum, weight) => sum + weight, 0)
	const wantedKm = MATH.within({ range: L.apartKm, at: landDistribution })
	const bodies: Body[] = []
	for (const [i, weight] of weights.entries()) {
		const rng = RNG.makeRng((seed ^ (PLACE_SALT + 97 * i)) >>> 0)
		const sizeKm = Math.sqrt((scarceKm2 * weight) / total)
		let best: Body | null = null
		let closest = Infinity
		for (let k = 0; k < (i === 0 ? 1 : L.tries); k++) {
			const body = drawBody({ rng, sizeKm })
			const gap = gapKm({ body, bodies })
			const miss =
				Math.abs(gap - wantedKm) +
				(gap < L.leastApartKm ? 10 * (L.leastApartKm - gap) : 0)
			if (best && miss >= closest) continue
			best = body
			closest = miss
		}
		if (best) bodies.push(best)
	}
	return bodies
}

function spanOf({ track, span }: SpanParams): Track {
	const last = track.points.length - 1
	const points = track.points.slice(
		Math.round(span[0] * last),
		Math.round(span[1] * last) + 1,
	)
	return { points, lengthKm: (points.length - 1) * TRACKS.stepKm }
}

function makeBelt({
	rng,
	track,
	sizeKm,
	lesser,
	lane,
}: MakeBeltParams): FoldBelt {
	const { span, halfShare, halfKm } = lesser ? B.lesser : B
	return {
		track: spanOf({ track, span }),
		halfKm: MATH.clamp({
			value: halfShare * sizeKm,
			lo: halfKm[0],
			hi: halfKm[1],
		}),
		skew:
			RAD *
			MATH.within({ range: B.skewDeg, at: rng() }) *
			(rng() < 0.5 ? -1 : 1),
		lesser,
		lane,
	}
}

function fitTrack({
	rng,
	mesh,
	cells,
	inlandAt,
	taken,
	lengthKm,
	halfKm,
}: FitTrackParams): Track | null {
	let best: Track | null = null
	let most = 0
	for (let i = 0; i < B.tries; i++) {
		const at = VEC3.at({
			xyz: mesh.r_xyz,
			cell: cells[Math.floor(rng() * cells.length)],
		})
		const track = winding({
			rng,
			middle: {
				at,
				along: VEC3.unit(VEC3.cross({ a: at, b: SWELLS.randomPoint(rng) })),
			},
			lengthKm,
		})
		const spots = sampled(track)
		const score =
			spots.reduce((sum, spot) => {
				const room = MATH.clamp01(inlandAt(spot) / (1.3 * halfKm))
				const crowded = taken.some(
					(other) => SWELLS.apartKm({ a: spot, b: other }) < B.apartKm,
				)
				return sum + (crowded ? 0 : room)
			}, 0) / spots.length
		if (score <= most) continue
		most = score
		best = track
	}
	return best
}

function fitBelts({ mesh, seed, inlandKm }: FitBeltsParams): FoldBelt[] {
	const rng = RNG.makeRng((seed ^ FIT_SALT) >>> 0)
	const nearest = DISCS.nearest(mesh)
	const cells: number[] = []
	let landKm2 = 0
	for (let r = 0; r < mesh.numRegions; r++) {
		if (inlandKm[r] <= 0) continue
		cells.push(r)
		landKm2 += mesh.regionArea[r] * SWELLS.earthKm ** 2
	}
	const count = Math.max(1, Math.round(landKm2 / B.landKm2))
	const sizeKm = Math.sqrt(landKm2 / count)
	const taken: Vec3[] = []
	const belts: FoldBelt[] = []
	for (const lesser of [false, true])
		for (let i = 0; i < count; i++) {
			const track = fitTrack({
				rng,
				mesh,
				cells,
				inlandAt: (at) => inlandKm[nearest(at)],
				taken,
				lengthKm: (lesser ? L.shoulderLength[1] : L.spineLength) * sizeKm,
				halfKm: (lesser ? B.lesser.halfShare : B.halfShare) * sizeKm,
			})
			if (!track) continue
			const belt = makeBelt({ rng, track, sizeKm, lesser, lane: belts.length })
			taken.push(...sampled(belt.track))
			belts.push(belt)
		}
	return belts
}

function plan({ mesh, seed, shape }: PlanContinentsParams): Continents {
	const seas = shape.landCoverage > 0.5
	const bodies = placeBodies({ seed, shape })
	const { insideKm } = BELTS.field({
		mesh,
		belts: bodies.map(({ spine, halfKm, shoulder }) => ({
			strands: [{ track: spine, halfKm }, ...(shoulder ? [shoulder] : [])],
		})),
	})
	const coastScale =
		bodies.length === 0
			? 1
			: Math.min(
					O.mostScale,
					bodies.reduce((sum, { sizeKm }) => sum + sizeKm, 0) /
						bodies.length /
						O.roomyKm,
				)
	if (seas)
		return {
			inlandKm: insideKm.map((inside) => -inside),
			belts: [],
			coastScale,
		}
	const rng = RNG.makeRng((seed ^ BODY_SALT) >>> 0)
	const belts = bodies.flatMap(({ spine, sizeKm, shoulder }, i): FoldBelt[] => {
		const main = makeBelt({
			rng,
			track: spine,
			sizeKm,
			lesser: false,
			lane: 2 * i,
		})
		if (main.track.lengthKm < B.leastKm) return []
		if (!shoulder || sizeKm < B.lesser.leastSizeKm) return [main]
		return [
			main,
			makeBelt({
				rng,
				track: shoulder.track,
				sizeKm,
				lesser: true,
				lane: 2 * i + 1,
			}),
		]
	})
	return { inlandKm: insideKm, belts, coastScale }
}

export const CONTINENTS = { plan, fitBelts }
