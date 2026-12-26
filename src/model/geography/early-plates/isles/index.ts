import { DISTRIBUTED_BODIES } from "@/model/geography/distributed/bodies"
import type { ArcIsle } from "@/model/geography/distributed/isles/types"
import { EARLY_CONFIG } from "@/model/geography/early-plates/early-config"
import type {
	AddIsleParams,
	EarlyIsles,
	IsleShape,
	PlaceVentsParams,
	PlanIslesParams,
} from "@/model/geography/early-plates/isles/types"
import type { EpisodicVent } from "@/model/geography/episodic-lid/vents/types"
import { DISCS } from "@/model/geography/lid/discs"
import { SWELLS } from "@/model/geography/lid/swells"
import { WALKS } from "@/model/geography/lid/walks"
import { TRACKS } from "@/model/geography/squishy-lid/tracks"
import type {
	Track,
	TrackFrame,
} from "@/model/geography/squishy-lid/tracks/types"
import { MATH } from "@/model/shared/math/core"
import { RNG } from "@/model/shared/random/rng"

const A = EARLY_CONFIG.arcs
const T = EARLY_CONFIG.trails
const V = EARLY_CONFIG.vents
const ARC_SALT = 0xe301
const TRAIL_SALT = 0xe302
const VENT_SALT = 0xe303
const STRIDE = 8
const RAD = Math.PI / 180

function plan({
	mesh,
	seed,
	inlandKm,
	pieces,
	ridges,
}: PlanIslesParams): EarlyIsles {
	const nearest = DISCS.nearest(mesh)
	const rng = RNG.makeRng((seed ^ ARC_SALT) >>> 0)
	const draw = (range: readonly [number, number]) =>
		MATH.within({ range, at: rng() })
	const arcIsles: ArcIsle[] = []
	const vents: EpisodicVent[] = []
	pieces.forEach(({ arc, track, fromKm }, piece) => {
		const endKm = track.lengthKm - A.endKm
		const add = ({ shape, ...isle }: AddIsleParams) => {
			const at = DISTRIBUTED_BODIES.offset({
				track,
				km: isle.alongKm,
				offKm: isle.offKm,
			})
			const slant = Math.tan(
				RAD * (rng() < 0.5 ? -1 : 1) * draw(shape.slantDeg),
			)
			const bow = A.bow * (2 * rng() - 1)
			const topKm = draw(shape.topKm)
			if (
				isle.alongKm < endKm &&
				isle.alongKm > A.endKm &&
				inlandKm[nearest(at)] < -isle.halfKm
			)
				arcIsles.push({ piece, ...isle, slant, bow, topKm })
		}
		const sized = (shape: IsleShape) => {
			const longKm = MATH.within({
				range: shape.longKm,
				at: rng() ** shape.longPower,
			})
			return {
				shape,
				longKm,
				halfKm: MATH.clamp({
					value: draw(shape.halfShare) * longKm,
					lo: shape.halfKm[0],
					hi: shape.halfKm[1],
				}),
			}
		}
		for (let km = A.endKm + 300 * rng(); km < endKm; ) {
			const strip = arc.strips.some(
				([from, to]) => fromKm + km > from && fromKm + km < to,
			)
			const lead = sized(strip ? A.strip : A.isle)
			const offKm = draw(lead.shape.offKm)
			add({ ...lead, alongKm: km + 0.5 * lead.longKm, offKm })
			let reachKm = km + lead.longKm
			const mates = strip ? A.stripMates : A.mates
			const count = Math.floor(draw(mates.count))
			let side = rng() < 0.5 ? -1 : 1
			for (let k = 0; k < count; k++) {
				const mate = sized(A.mate)
				const behind = rng() < mates.behind
				const alongKm = behind
					? km + lead.longKm * draw(mates.along)
					: km +
						(side > 0 ? lead.longKm : 0) +
						side * (0.5 * mate.longKm + draw(mates.gapKm))
				add({
					...mate,
					alongKm,
					offKm: behind
						? offKm + lead.halfKm + mate.halfKm + draw(mates.behindKm)
						: Math.max(A.leastOffKm, offKm + draw(mates.besideKm)),
				})
				if (!behind) side = -side
				reachKm = Math.max(reachKm, alongKm + 0.5 * mate.longKm)
			}
			km = reachKm + draw(lead.shape.gapKm)
		}
	})
	const trailRng = RNG.makeRng((seed ^ TRAIL_SALT) >>> 0)
	const pick = (range: readonly [number, number]) =>
		MATH.within({ range, at: trailRng() })
	const lines = [...pieces.map(({ track }) => track), ...ridges].flatMap(
		({ points }) => points.filter((_, i) => i % STRIDE === 0),
	)
	const trails: TrackFrame[] = []
	const taken: Track[] = []
	const wanted = Math.round(pick(T.count))
	for (let i = 0; i < T.tries && trails.length < wanted; i++) {
		const at = SWELLS.randomPoint(trailRng)
		const bend = pick(T.bend)
		const track = TRACKS.trace({
			start: {
				at,
				along: WALKS.toward({ from: at, to: SWELLS.randomPoint(trailRng) }),
			},
			lengthKm: pick(T.lengthKm),
			bendAt: (km) => (bend * km) / T.lengthKm[1],
		})
		const spots = track.points.filter((_, k) => k % STRIDE === 0)
		if (
			spots.some(
				(spot) =>
					inlandKm[nearest(spot.at)] > -T.clearKm ||
					lines.some(
						(line) => SWELLS.apartKm({ a: line.at, b: spot.at }) < T.lineGapKm,
					) ||
					taken.some(({ points }) =>
						points.some(
							(other, k) =>
								k % STRIDE === 0 &&
								SWELLS.apartKm({ a: other.at, b: spot.at }) < 2 * T.lineGapKm,
						),
					),
			)
		)
			continue
		taken.push(track)
		const piece = pieces.length + trails.length
		trails.push(TRACKS.frame({ mesh, track, reachKm: T.reachKm }))
		const isles = Math.round(pick(T.isles))
		let alongKm = 0
		for (let k = 0; k < isles && alongKm < track.lengthKm; k++) {
			const longKm = pick(T.longKm) * T.shrink ** k
			alongKm += 0.5 * longKm
			arcIsles.push({
				piece,
				alongKm,
				longKm,
				halfKm: Math.max(A.isle.halfKm[0], pick(T.halfShare) * longKm),
				offKm: T.strayKm * (2 * trailRng() - 1),
				slant: 0,
				bow: A.bow * (2 * trailRng() - 1),
				topKm: pick(T.topKm) * T.shrink ** k,
			})
			if (k < T.fresh)
				vents.push({
					at: TRACKS.at({ track, km: alongKm }).at,
					strike: null,
					kind: "hotspot",
				})
			alongKm += 0.5 * longKm + pick(T.gapKm)
		}
	}
	return { arcIsles, trails, vents }
}

function place({
	mesh,
	seed,
	inlandKm,
	pieces,
	arcIsles,
}: PlaceVentsParams): EpisodicVent[] {
	const nearest = DISCS.nearest(mesh)
	const rng = RNG.makeRng((seed ^ VENT_SALT) >>> 0)
	const draw = (range: readonly [number, number]) =>
		MATH.within({ range, at: rng() })
	return pieces.flatMap(({ track }, piece) => {
		const own = arcIsles.filter((isle) => isle.piece === piece)
		const taken = new Set<ArcIsle>()
		const out: EpisodicVent[] = []
		for (
			let km = 0.4 * draw(V.spacingKm);
			km < track.lengthKm - 150;
			km += draw(V.spacingKm)
		) {
			const spot = (offKm: number) =>
				DISTRIBUTED_BODIES.offset({ track, km, offKm })
			const ashore = inlandKm[nearest(spot(V.ashoreKm))] > V.inlandKm
			const isle = ashore
				? undefined
				: own
						.filter(
							(one) =>
								!taken.has(one) && Math.abs(one.alongKm - km) < V.isleReachKm,
						)
						.sort(
							(a, b) => Math.abs(a.alongKm - km) - Math.abs(b.alongKm - km),
						)[0]
			if (isle) taken.add(isle)
			out.push({
				at: isle
					? DISTRIBUTED_BODIES.offset({
							track,
							km: isle.alongKm,
							offKm: isle.offKm,
						})
					: spot(draw(ashore ? V.beltKm : V.arcKm)),
				strike: TRACKS.at({ track, km }).along,
				kind: ashore ? "andean" : "arc",
			})
		}
		return out
	})
}

export const EARLY_ISLES = { plan, place }
