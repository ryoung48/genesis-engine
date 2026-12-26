import type {
	AlongParams,
	BesideParams,
	Body,
	BodySpot,
	BodyWeights,
	BrokenParams,
	CoveredParams,
	CurledParams,
	FoldParams,
	Front,
	GapParams,
	Land,
	OffsetParams,
	PartParams,
	PlanBodiesParams,
	Range,
	RayParams,
	SpineParams,
	Strand,
	StripsParams,
	TurnParams,
	ValuesParams,
	WeighParams,
} from "@/model/geography/distributed/bodies/types"
import { DISTRIBUTED_CONFIG } from "@/model/geography/distributed/distributed-config"
import { PLATE_CURVES } from "@/model/geography/distributed/lines"
import { SWELLS } from "@/model/geography/lid/swells"
import { WALKS } from "@/model/geography/lid/walks"
import { TRACKS } from "@/model/geography/squishy-lid/tracks"
import type { Track } from "@/model/geography/squishy-lid/tracks/types"
import { MATH } from "@/model/shared/math/core"
import { VEC3 } from "@/model/shared/math/vec3"
import type { Vec3 } from "@/model/shared/math/vec3/types"
import { RNG } from "@/model/shared/random/rng"

const B = DISTRIBUTED_CONFIG.bodies
const S = DISTRIBUTED_CONFIG.strips
const R = DISTRIBUTED_CONFIG.ranges
const BODY_SALT = 0xd201
const SIZE_SALT = 0xd202
const RAD = Math.PI / 180
const STRIDE = 8
const STEP_KM = TRACKS.stepKm

function valueAt({ values, at }: ValuesParams): number {
	const spot = MATH.clamp01(at) * (values.length - 1)
	const i = Math.min(values.length - 2, Math.floor(spot))
	return values.length < 2
		? values[0]
		: MATH.lerp({ start: values[i], end: values[i + 1], position: spot - i })
}

function offset({ track, km, offKm }: OffsetParams): Vec3 {
	const { at, along } = TRACKS.at({ track, km })
	return WALKS.stride({ at, along: VEC3.cross({ a: at, b: along }), km: offKm })
		.at
}

function beside({ track, span, offsKm, swayKm, rng }: BesideParams): Track {
	const fromKm = span[0] * track.lengthKm
	const lengthKm = (span[1] - span[0]) * track.lengthKm
	const steps = Math.max(2, Math.round(lengthKm / 240))
	const waveKm = MATH.within({ range: B.swayWaveKm, at: rng() })
	const phase = 2 * Math.PI * rng()
	return PLATE_CURVES.through({
		points: Array.from({ length: steps + 1 }, (_, i) => {
			const km = (lengthKm * i) / steps
			return offset({
				track,
				km: fromKm + km,
				offKm:
					valueAt({ values: offsKm, at: i / steps }) +
					swayKm * Math.sin((2 * Math.PI * km) / waveKm + phase),
			})
		}),
		smoothKm: 480,
	})
}

function ray({ track, km, angle, lengthKm, bend }: RayParams): Track {
	return TRACKS.trace({
		start: TRACKS.turned({ walker: TRACKS.at({ track, km }), angle }),
		lengthKm,
		bendAt: (along) => (bend * along) / lengthKm,
	})
}

function partOf({ track, from }: PartParams): Track {
	const points = track.points.slice(
		Math.round(from * (track.points.length - 1)),
	)
	return { points, lengthKm: (points.length - 1) * STEP_KM }
}

function scaled(sizeKm: number) {
	return (shares: readonly number[]) =>
		shares.map((share) => Math.max(B.leastHalfKm, share * sizeKm))
}

function drawSpine({
	rng,
	front: { arc, side },
	middleKm,
	way,
	sizeKm,
}: SpineParams): Track {
	const halfKm = 0.5 * B.spine.length * sizeKm
	const lean = RAD * MATH.within({ range: B.spine.leanDeg, at: rng() })
	const swing = RAD * MATH.within({ range: B.spine.swingDeg, at: rng() })
	const hand = way * side
	const awayKm = (km: number) =>
		B.insetKm +
		sizeKm * valueAt({ values: B.spine.half, at: 0.5 + (0.5 * km) / halfKm })
	const tail: Vec3[] = []
	for (let km = 0; km <= halfKm; km += STEP_KM) {
		const along = middleKm + way * km
		if (along < 0 || along > arc.track.lengthKm) break
		tail.push(offset({ track: arc.track, km: along, offKm: side * awayKm(km) }))
	}
	const leftKm = halfKm - (tail.length - 1) * STEP_KM
	if (leftKm > STEP_KM && tail.length > 1) {
		const last = tail[tail.length - 1]
		const ahead = WALKS.toward({ from: tail[tail.length - 2], to: last })
		tail.push(
			...TRACKS.trace({
				start: { at: last, along: ahead },
				lengthKm: leftKm,
				bendAt: (km) => -hand * swing * Math.sin(km / (0.3 * sizeKm)),
			})
				.points.slice(1)
				.map(({ at }) => at),
		)
	}
	const { along } = TRACKS.at({ track: arc.track, km: middleKm })
	const head = TRACKS.trace({
		start: { at: tail[0], along: along.map((x) => -way * x) as Vec3 },
		lengthKm: halfKm,
		bendAt: (km) =>
			-hand *
			(lean * MATH.clamp01(km / (0.35 * sizeKm)) +
				swing * Math.sin(km / (0.28 * sizeKm))),
	}).points.map(({ at }) => at)
	return PLATE_CURVES.through({
		points: [...head.slice(1).reverse(), ...tail],
		smoothKm: 0.25 * sizeKm,
	})
}

function turnOf({ from, to }: TurnParams): number {
	const across = VEC3.cross({ a: from.along, b: to.along })
	return Math.asin(
		MATH.clamp({ value: VEC3.dot({ a: across, b: to.at }), lo: -1, hi: 1 }),
	)
}

function curled({
	spine,
	hand,
	fromKm,
	lengthKm,
	lead,
	bend,
}: CurledParams): number[] {
	const steps = Math.max(2, Math.round(lengthKm / S.peel.stepKm))
	const km = lengthKm / steps
	const awayKm = [0]
	let lean = lead
	let last = TRACKS.at({ track: spine, km: fromKm })
	for (let i = 1; i <= steps; i++) {
		const spot = TRACKS.at({ track: spine, km: fromKm + i * km })
		const turn = turnOf({ from: last, to: spot })
		lean += (bend * km) / 1000 - hand * turn
		awayKm.push(
			awayKm[i - 1] +
				km *
					Math.tan(
						MATH.clamp({ value: lean, lo: 0, hi: RAD * S.peel.steepestDeg }),
					),
		)
		last = spot
	}
	return awayKm
}

function broken({ rng, track, halfKm, sizeKm }: BrokenParams): Strand[] {
	const draw = (range: readonly [number, number]) =>
		MATH.within({ range, at: rng() })
	const strips: Strand[] = []
	let km = track.lengthKm * 0.12 * rng()
	while (km < track.lengthKm) {
		const lengthKm = draw(S.pieceKm)
		const points = track.points.slice(
			Math.round(km / STEP_KM),
			Math.round((km + lengthKm) / STEP_KM) + 1,
		)
		const at = (km + 0.5 * lengthKm) / track.lengthKm
		if (points.length > 3 && at < 1)
			strips.push({
				strip: true,
				track: { points, lengthKm: (points.length - 1) * STEP_KM },
				halfKm: S.pieceTaper.map((share) =>
					Math.max(
						B.leastHalfKm,
						share * draw(S.uneven) * sizeKm * valueAt({ values: halfKm, at }),
					),
				),
			})
		km += lengthKm + draw(S.breakKm)
	}
	return strips
}

function drawStrips({ rng, spine, hand, sizeKm }: StripsParams): Strand[] {
	const draw = (range: readonly [number, number]) =>
		MATH.within({ range, at: rng() })
	const count = (range: readonly [number, number]) => Math.round(draw(range))
	const edgeAt = (at: number) => valueAt({ values: B.spine.half, at })
	const from = draw(S.peel.from)
	const long = Math.min(draw(S.peel.long), S.mostKm / spine.lengthKm)
	const half = draw(S.peel.half)
	const root = edgeAt(from) - S.peel.rooted * half
	const leastTip = edgeAt(from + 0.5 * long) + draw(S.peel.gulf) + half
	const curl = curled({
		spine,
		hand,
		fromKm: from * spine.lengthKm,
		lengthKm: long * spine.lengthKm,
		lead: RAD * draw(S.peel.leadDeg),
		bend: RAD * draw(S.peel.bendDeg),
	})
	const peelAt = (at: number) => {
		const position = (at - from) / long
		const least = MATH.lerp({
			start: root,
			end: leastTip,
			position: valueAt({ values: S.peel.away, at: position }),
		})
		const wide = root + valueAt({ values: curl, at: position }) / sizeKm
		return Math.min(Math.max(least, wide), leastTip + S.peel.mostGulf)
	}
	const along = ({ span: [start, end], offAt }: AlongParams): Track =>
		beside({
			track: spine,
			span: [start, end],
			offsKm: Array.from(
				{ length: S.knots },
				(_, i) =>
					hand *
					sizeKm *
					(offAt(start + ((end - start) * i) / (S.knots - 1)) +
						S.strayShare * (2 * rng() - 1)),
			),
			swayKm: S.sway * sizeKm,
			rng,
		})
	const thin = (params: AlongParams) => {
		const wide = draw(S.thinHalf)
		return broken({
			rng,
			track: along(params),
			halfKm: S.taper.map((share) => share * wide),
			sizeKm,
		})
	}
	const end = Math.min(1, from + long)
	const inner = count(S.inner.count)
	const outer = count(S.outer.count)
	let off = half
	return [
		{
			strip: true,
			track: along({ span: [from, end], offAt: peelAt }),
			halfKm: scaled(sizeKm)(
				S.peel.taper.map((share) => share * half * draw(S.uneven)),
			),
		},
		...Array.from({ length: inner }, (_, i) =>
			thin({
				span: [from + long * draw(S.inner.from), end],
				offAt: (at) =>
					MATH.lerp({
						start: edgeAt(at),
						end: peelAt(at) - half,
						position: (i + 1) / (inner + 1),
					}),
			}),
		).flat(),
		...Array.from({ length: outer }, () => {
			off += draw(S.outer.gulf)
			const reach = off
			return thin({
				span: [
					from + long * draw(S.outer.from),
					Math.min(1, end + draw(S.outer.past)),
				],
				offAt: (at) => peelAt(at) + reach,
			})
		}).flat(),
	]
}

function spotsOf(strands: Strand[]): BodySpot[] {
	return strands.flatMap(({ track, halfKm }) =>
		track.points
			.map(({ at }, i) => ({
				at,
				halfKm: valueAt({
					values: halfKm,
					at: i / (track.points.length - 1),
				}),
			}))
			.filter((_, i) => i % STRIDE === 0),
	)
}

function drawLand(params: SpineParams): Land {
	const { rng, front, way, sizeKm, weight } = params
	const hand = way * front.side
	const draw = (range: readonly [number, number]) =>
		MATH.within({ range, at: rng() })
	const wide = scaled(sizeKm)
	const spine = drawSpine(params)
	const lobe = ray({
		track: spine,
		km: B.lobe.at * spine.lengthKm,
		angle: -hand * RAD * draw(B.lobe.deg),
		lengthKm: sizeKm * draw(B.lobe.length),
		bend: hand * RAD * draw(B.lobe.bendDeg),
	})
	const spur = ray({
		track: spine,
		km: B.spur.at * spine.lengthKm,
		angle: hand * RAD * draw(B.spur.deg),
		lengthKm: sizeKm * draw(B.spur.length),
		bend: -hand * RAD * draw(B.spur.bendDeg),
	})
	const strands: Strand[] = [
		{ strip: false, track: spine, halfKm: wide(B.spine.half) },
		{ strip: false, track: lobe, halfKm: wide(B.lobe.half) },
		{ strip: false, track: spur, halfKm: wide(B.spur.half) },
		...drawStrips({ rng, spine, hand, sizeKm }),
	]
	return {
		sizeKm,
		weight,
		front,
		hand,
		spine,
		lobe,
		spur,
		strands,
		spots: spotsOf(strands),
	}
}

function fold({ rng, land }: FoldParams): Body {
	const { sizeKm, hand, spine, lobe, spur } = land
	const wide = scaled(sizeKm)
	const arm = ({
		span,
		offs,
		half,
		topKm,
		coastal,
	}: {
		coastal: boolean
		span: readonly [number, number]
		offs: readonly number[]
		half: readonly number[]
		topKm: readonly number[]
	}): Range => ({
		strip: false,
		track: beside({
			track: spine,
			span,
			offsKm: offs.map((share) => hand * share * sizeKm),
			swayKm: R.sway * sizeKm,
			rng,
		}),
		halfKm: wide(half),
		topKm: [...topKm],
		coastal,
	})
	return {
		...land,
		gulf: {
			strip: false,
			track: beside({
				track: spine,
				span: B.gulf.span,
				offsKm: B.gulf.offs.map((share) => hand * share * sizeKm),
				swayKm: 0,
				rng,
			}),
			halfKm: wide(B.gulf.half),
		},
		ranges: [
			...R.arms.map(arm),
			{
				strip: false,
				track: spur,
				halfKm: wide(R.spur.half),
				topKm: [...R.spur.topKm],
				coastal: false,
			},
			{
				strip: false,
				track: partOf({ track: lobe, from: R.lobe.from }),
				halfKm: wide(R.lobe.half),
				topKm: [...R.lobe.topKm],
				coastal: false,
			},
		],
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

function strayKm({ front: { arc, side }, spots }: Land): number {
	const line = arc.track.points
	return (
		STRIDE *
		STEP_KM *
		spots.filter(({ at, halfKm }) => {
			let nearest = 0
			let most = -Infinity
			for (let i = 0; i < line.length; i += STRIDE / 2) {
				const cos = VEC3.dot({ a: line[i].at, b: at })
				if (cos <= most) continue
				most = cos
				nearest = i
			}
			if (nearest === 0 || nearest + STRIDE > line.length) return false
			const { at: root, along } = line[nearest]
			const across =
				side *
				SWELLS.earthKm *
				VEC3.dot({ a: VEC3.cross({ a: root, b: along }), b: at })
			return across < 0.6 * halfKm
		}).length
	)
}

function bent({ points, lengthKm }: Track): number {
	return (
		1 -
		SWELLS.apartKm({ a: points[0].at, b: points[points.length - 1].at }) /
			lengthKm
	)
}

function curlMiss({ spine, hand }: Land): number {
	const [start, end] = B.curl.span.map((share) => share * spine.lengthKm)
	const stepKm = (end - start) / B.curl.steps
	let turn = 0
	for (let i = 0; i < B.curl.steps; i++)
		turn += turnOf({
			from: TRACKS.at({ track: spine, km: start + i * stepKm }),
			to: TRACKS.at({ track: spine, km: start + (i + 1) * stepKm }),
		})
	const bend = (1000 * hand * turn) / RAD / (end - start)
	return MATH.clamp01(Math.abs(bend / B.curl.wantedDeg - 1))
}

function coveredKm({ body, spots }: CoveredParams): number {
	return (
		STRIDE *
		STEP_KM *
		spots.filter((spot) =>
			body.spots.some(
				({ at, halfKm }) => SWELLS.apartKm({ a: at, b: spot }) < halfKm,
			),
		).length
	)
}

function weigh({ seed, shape, spread }: WeighParams): BodyWeights {
	const { landDistribution, continentSizeVariety } = shape
	const count = Math.round(1 + landDistribution * (spread.most - 1))
	const jitter = RNG.makeRng((seed ^ SIZE_SALT) >>> 0)
	const weights = Array.from(
		{ length: count },
		(_, i) =>
			spread.sizeSpan **
				(-continentSizeVariety * (i / Math.max(1, count - 1))) *
			(1 + spread.sizeJitter * (2 * jitter() - 1)),
	)
	return { weights, total: weights.reduce((sum, weight) => sum + weight, 0) }
}

function plan({ seed, shape, arcs }: PlanBodiesParams): Body[] {
	const { landCoverage, landDistribution } = shape
	const scarceKm2 =
		4 * Math.PI * SWELLS.earthKm ** 2 * Math.min(landCoverage, 1 - landCoverage)
	if (scarceKm2 <= 0) return []
	const side = landCoverage > 0.5 ? -1 : 1
	const { weights, total } = weigh({ seed, shape, spread: B })
	const wantedKm = MATH.within({ range: B.apartKm, at: landDistribution })
	const arcSpots = arcs.map(({ track }) =>
		track.points.filter((_, step) => step % STRIDE === 0).map(({ at }) => at),
	)
	const bodies: Body[] = []
	for (const [i, weight] of weights.entries()) {
		const rng = RNG.makeRng((seed ^ (BODY_SALT + 97 * i)) >>> 0)
		const sizeKm = Math.sqrt((B.share * scarceKm2 * weight) / total / B.fill)
		let best: Land | null = null
		let least = Infinity
		for (let k = 0; k < B.tries; k++) {
			const arc = arcs[Math.floor(rng() * arcs.length)]
			const front: Front = { arc, side }
			const body = drawLand({
				rng,
				front,
				middleKm:
					arc.track.lengthKm * MATH.within({ range: B.middle, at: rng() }),
				way: rng() < 0.5 ? -1 : 1,
				sizeKm,
				weight: weight / total,
			})
			const gap = gapKm({ body, bodies })
			const miss =
				(gap === Infinity ? 0 : Math.abs(gap - wantedKm)) +
				(gap < B.leastApartKm ? 10 * (B.leastApartKm - gap) : 0) +
				B.coveredWeight *
					coveredKm({
						body,
						spots: arcSpots.filter((_, id) => arcs[id] !== arc).flat(),
					}) +
				B.strayWeight * strayKm(body) +
				B.polarWeight *
					Math.max(
						0,
						Math.abs(
							VEC3.lonLatDeg(
								TRACKS.at({
									track: body.strands[0].track,
									km: 0.5 * body.strands[0].track.lengthKm,
								}).at,
							).latDeg,
						) - B.polarFromDeg,
					) +
				B.curl.weight * sizeKm * curlMiss(body) +
				B.bentWeight * sizeKm * Math.max(0, bent(body.spine) - B.bentFrom) +
				Math.max(0, B.frontShare * sizeKm - arc.track.lengthKm) +
				(bodies.some(({ front: { arc: taken } }) => taken === arc)
					? B.leastApartKm
					: 0)
			if (miss >= least) continue
			best = body
			least = miss
		}
		if (best) bodies.push(fold({ rng, land: best }))
	}
	return bodies
}

export const DISTRIBUTED_BODIES = {
	plan,
	valueAt,
	offset,
	spotsOf,
	weigh,
	gapKm,
	coveredKm,
}
