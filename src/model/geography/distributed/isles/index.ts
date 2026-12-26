import { DISTRIBUTED_BODIES } from "@/model/geography/distributed/bodies"
import type { Strand } from "@/model/geography/distributed/bodies/types"
import { DISTRIBUTED_CONFIG } from "@/model/geography/distributed/distributed-config"
import type {
	ArcIsle,
	ArcLine,
	ArcPiece,
	CutArcs,
	CutParams,
	FieldParams,
	IsleField,
	Isles,
	PlanIslesParams,
} from "@/model/geography/distributed/isles/types"
import { DISTRIBUTED_OUTLINE } from "@/model/geography/distributed/outline"
import { DISCS } from "@/model/geography/lid/discs"
import { SWELLS } from "@/model/geography/lid/swells"
import { WALKS } from "@/model/geography/lid/walks"
import { TRACKS } from "@/model/geography/squishy-lid/tracks"
import type { Track } from "@/model/geography/squishy-lid/tracks/types"
import { MATH } from "@/model/shared/math/core"
import { VEC3 } from "@/model/shared/math/vec3"
import type { Vec3 } from "@/model/shared/math/vec3/types"
import { RNG } from "@/model/shared/random/rng"

const A = DISTRIBUTED_CONFIG.arcs
const S = DISTRIBUTED_CONFIG.slivers
const ARC_SALT = 0xd301
const SLIVER_SALT = 0xd302
const RAD = Math.PI / 180

function cut<Line extends ArcLine>({
	mesh,
	arcs,
	inlandKm,
}: CutParams<Line>): CutArcs<Line> {
	const nearest = DISCS.nearest(mesh)
	const pieces: ArcPiece<Line>[] = []
	const buried: Track[] = []
	for (const arc of arcs) {
		const under = arc.track.points.map(
			({ at }) => inlandKm[nearest(at)] > A.buriedKm,
		)
		let start = 0
		for (let i = 1; i <= under.length; i++) {
			if (i < under.length && under[i] === under[start]) continue
			const inside = start > 0 && i < under.length
			if (under[start] && inside && (i - start) * TRACKS.stepKm < A.bridgedKm)
				under.fill(false, start, i)
			start = i
		}
		let from = 0
		for (let i = 1; i <= under.length; i++) {
			if (i < under.length && under[i] === under[from]) continue
			const points = arc.track.points.slice(from, i)
			const track = { points, lengthKm: (points.length - 1) * TRACKS.stepKm }
			if (track.lengthKm >= A.leastKm) {
				if (under[from]) buried.push(track)
				else
					pieces.push({
						arc,
						track,
						fromKm: from * TRACKS.stepKm,
						lane: arc.lane + 0.13 * from,
						...TRACKS.frame({ mesh, track, reachKm: A.reachKm }),
					})
			}
			from = i
		}
	}
	return { pieces, buried }
}

function plan({ mesh, seed, inlandKm, pieces, shape }: PlanIslesParams): Isles {
	const nearest = DISCS.nearest(mesh)
	const arcRng = RNG.makeRng((seed ^ ARC_SALT) >>> 0)
	const arcIsles: ArcIsle[] = []
	const vents: Vec3[] = []
	pieces.forEach(({ track }, piece) => {
		const draw = (range: readonly [number, number]) =>
			MATH.within({ range, at: arcRng() })
		for (let km = A.endKm + 500 * arcRng(); km < track.lengthKm - A.endKm; ) {
			const longKm = Math.min(
				MATH.within({ range: A.longKm, at: arcRng() ** A.longPower }),
				track.lengthKm - A.endKm - km,
			)
			if (longKm < A.longKm[0]) break
			const halfKm = MATH.clamp({
				value: draw(A.halfShare) * longKm,
				lo: A.halfKm[0],
				hi: A.halfKm[1],
			})
			const offKm = Math.max(draw(A.offsetKm), 120 + halfKm)
			const middle = DISTRIBUTED_BODIES.offset({
				track,
				km: km + 0.5 * longKm,
				offKm,
			})
			if (inlandKm[nearest(middle)] < -halfKm)
				arcIsles.push({
					piece,
					alongKm: km + 0.5 * longKm,
					longKm,
					halfKm,
					offKm,
					slant: 0,
					bow: A.bow * (2 * arcRng() - 1),
					topKm: draw(A.topKm),
				})
			km += longKm + draw(A.gapKm)
		}
		for (
			let km = 300 + 900 * arcRng();
			km < track.lengthKm - 200;
			km += draw(A.ventKm)
		)
			vents.push(
				DISTRIBUTED_BODIES.offset({ track, km, offKm: draw(A.offsetKm) }),
			)
	})

	const rng = RNG.makeRng((seed ^ SLIVER_SALT) >>> 0)
	const draw = (range: readonly [number, number]) =>
		MATH.within({ range, at: rng() })
	const scarceKm2 =
		4 *
		Math.PI *
		SWELLS.earthKm ** 2 *
		Math.min(shape.landCoverage, 1 - shape.landCoverage)
	const slivers: Strand[] = []
	const taken: { at: Vec3; halfKm: number }[] = []
	const spread = MATH.within({
		range: S.spread,
		at: shape.continentSizeVariety,
	})
	let left = S.landShare * scarceKm2
	const place = (strand: Strand): boolean => {
		const spots = strand.track.points.filter((_, i) => i % 4 === 0)
		const halfKm = strand.halfKm[2]
		if (
			spots.some(
				({ at }) =>
					inlandKm[nearest(at)] > -halfKm - S.clearKm ||
					pieces.some(({ alongKm, acrossKm, track }) => {
						const r = nearest(at)
						return (
							Math.abs(acrossKm[r]) < halfKm + 420 &&
							alongKm[r] > -300 &&
							alongKm[r] < track.lengthKm + 300
						)
					}) ||
					taken.some(
						(other) =>
							SWELLS.apartKm({ a: at, b: other.at }) <
							halfKm + other.halfKm + S.pairGapKm[0],
					),
			)
		)
			return false
		slivers.push(strand)
		taken.push(...spots.map(({ at }) => ({ at, halfKm })))
		left -= 1.5 * halfKm * strand.track.lengthKm
		return true
	}
	for (
		let i = 0;
		i < S.tries && left > 0 && slivers.length < S.most && pieces.length > 0;
		i++
	) {
		const { track } = pieces[Math.floor(rng() * pieces.length)]
		const lengthKm = MATH.clamp({
			value:
				Math.sqrt(S.longKm[0] * S.longKm[1]) *
				Math.exp(spread * (2 * rng() - 1)),
			lo: 700,
			hi: 4200,
		})
		const half = lengthKm * draw(S.aspect)
		if (1.5 * half * lengthKm > 1.4 * left) continue
		const root = TRACKS.at({ track, km: track.lengthKm * rng() })
		const start = WALKS.stride({
			at: root.at,
			along: VEC3.cross({ a: root.at, b: root.along }),
			km: draw(S.behindKm) + half,
		})
		const along = VEC3.rotateAbout({
			p: VEC3.cross({ a: start.along, b: start.at }),
			axis: start.at,
			angle: RAD * draw(S.bendDeg),
		})
		const bend = RAD * draw(S.bendDeg) * 2.4
		const strand = (offKm: number, share: number): Strand => {
			const middle = WALKS.stride({
				at: start.at,
				along: start.along,
				km: offKm,
			})
			const line = VEC3.unit(
				VEC3.cross({
					a: VEC3.unit(VEC3.cross({ a: start.at, b: along })),
					b: middle.at,
				}),
			)
			return {
				strip: true,
				track: TRACKS.trace({
					start: WALKS.stride({
						at: middle.at,
						along: line,
						km: -0.5 * lengthKm * share,
					}),
					lengthKm: lengthKm * share,
					bendAt: (km) => bend * (km / (lengthKm * share) - 0.5) ** 2 * 4,
				}),
				halfKm: S.taper.map((taper) => Math.max(70, taper * half * share)),
			}
		}
		if (!place(strand(0, 1))) continue
		if (rng() > S.paired) continue
		const share = 0.45 + 0.4 * rng()
		place(strand(half * (1 + share) * 1.05 + draw(S.pairGapKm), share))
	}
	return { arcIsles, slivers, vents }
}

function field({ mesh, pieces, isles }: FieldParams): IsleField {
	const n = mesh.numRegions
	const inlandKm = new Float32Array(n).fill(-Infinity)
	const roomKm = new Float32Array(n)
	const arcTopKm = new Float32Array(n)
	for (const isle of isles.arcIsles) {
		const { alongKm, acrossKm } = pieces[isle.piece]
		for (let r = 0; r < n; r++) {
			const u = (alongKm[r] - isle.alongKm) / (0.5 * isle.longKm)
			if (Math.abs(u) > 4 || acrossKm[r] === Infinity) continue
			const v =
				(acrossKm[r] -
					isle.offKm -
					isle.slant * (alongKm[r] - isle.alongKm) -
					isle.bow * isle.halfKm * (u * u * 2 - 1)) /
				isle.halfKm
			const q = Math.hypot(u, v)
			const inland =
				q < 1
					? isle.halfKm * (1 - q)
					: -(q - 1) *
						isle.halfKm *
						(Math.hypot((u * 0.5 * isle.longKm) / isle.halfKm, v) / q)
			if (inland <= inlandKm[r]) continue
			inlandKm[r] = inland
			roomKm[r] = isle.halfKm
			arcTopKm[r] = isle.topKm
		}
	}
	for (const strand of isles.slivers) {
		const { distKm, widthKm } = DISTRIBUTED_OUTLINE.frameStrand({
			mesh,
			strand,
			reachKm: 2600,
		})
		for (let r = 0; r < n; r++) {
			const inland = widthKm[r] - distKm[r]
			if (inland <= inlandKm[r]) continue
			inlandKm[r] = inland
			roomKm[r] = widthKm[r]
			arcTopKm[r] = 0
		}
	}
	return { inlandKm, roomKm, arcTopKm }
}

export const DISTRIBUTED_ISLES = { cut, plan, field }
