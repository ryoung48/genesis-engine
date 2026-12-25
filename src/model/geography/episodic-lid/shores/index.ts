import { EPISODIC_CONFIG } from "@/model/geography/episodic-lid/episodic-config"
import type {
	CoastKmParams,
	FillKmParams,
	IslandAtParams,
	IslandHit,
	ShapeShoresParams,
	StripShareParams,
} from "@/model/geography/episodic-lid/shores/types"
import { TRACKS } from "@/model/geography/squishy-lid/tracks"
import type { Grain } from "@/model/geography/squishy-lid/tracks/types"
import { MATH } from "@/model/shared/math/core"

const C = EPISODIC_CONFIG.coast
const A = EPISODIC_CONFIG.arcs
const GRAIN_SALT = 0x7e11

function grainOf(seed: number): Grain {
	return TRACKS.grain((seed ^ GRAIN_SALT) >>> 0)
}

function coastKm({ margin, alongKm, grain }: CoastKmParams): number {
	return C.wobble.reduce(
		(sum, { km, ampKm }, i) =>
			sum +
			ampKm *
				grain({
					alongKm,
					acrossKm: 0,
					longKm: km,
					wideKm: 1,
					lane: margin.lane + 0.13 * (i + 1),
				}),
		margin.insetKm,
	)
}

function stripShare({ shore, alongKm }: StripShareParams): number {
	const { fromKm, toKm, strip, stripKm } = shore
	if (strip === 0) return -1
	return strip < 0
		? (fromKm + stripKm - alongKm) / stripKm
		: (alongKm - (toKm - stripKm)) / stripKm
}

function fillKm({ margin, shore, alongKm, grain }: FillKmParams): number {
	const { fromKm, toKm, strip } = shore
	if (alongKm < fromKm || alongKm > toKm) return 0
	const tip = (edge: number) => Math.sqrt(MATH.clamp01(edge / C.endKm))
	const ends = tip(alongKm - fromKm) * tip(toKm - alongKm)
	if (strip === 0) return C.fillKm * ends
	const narrow = MATH.ramp({
		range: [-0.15, 0.1],
		x: stripShare({ shore, alongKm }),
	})
	const broken =
		1 -
		C.stripBreaks *
			narrow *
			MATH.smoothstep({
				edge0: 0,
				edge1: 0.3,
				x: grain({
					alongKm,
					acrossKm: 0,
					longKm: C.stripBreakKm,
					wideKm: 1,
					lane: margin.lane + 0.61,
				}),
			})
	return (
		MATH.lerp({ start: C.fillKm, end: C.stripKm, position: narrow }) *
		broken *
		ends
	)
}

function islandAt({
	margin,
	alongKm,
	acrossKm,
	grain,
}: IslandAtParams): IslandHit {
	const hit = { inlandKm: -Infinity, peakKm: 0 }
	margin.islands.forEach((island, i) => {
		const u = (alongKm - island.alongKm) / island.halfLongKm
		const v = (acrossKm - island.acrossKm) / island.halfWideKm
		const far = Math.hypot(u, v)
		if (far > 12) return
		const t =
			far +
			A.ragged *
				grain({
					alongKm,
					acrossKm,
					longKm: A.raggedLongKm,
					wideKm: A.raggedWideKm,
					lane: margin.lane + 3 + i,
				})
		const inlandKm = island.halfWideKm * (1 - t) * (t < 1 ? 1 : A.seaward)
		if (inlandKm <= hit.inlandKm) return
		hit.inlandKm = inlandKm
		hit.peakKm = island.peakKm * MATH.clamp01(1.15 * (1 - t))
	})
	return hit
}

function shape({ mesh, seed, margins, inlandKm }: ShapeShoresParams): void {
	const grain = grainOf(seed)
	for (const margin of margins) {
		const { alongKm, acrossKm, track, shore } = margin
		for (let r = 0; r < mesh.numRegions; r++) {
			const across = acrossKm[r]
			const along = alongKm[r]
			if (across === Infinity || along < 0 || along > track.lengthKm) continue
			const edge = across - coastKm({ margin, alongKm: along, grain })
			const before = shore ? shore.fromKm - along : 0
			const past = shore ? Math.max(before, along - shore.toKm) : Infinity
			if (edge < 0)
				inlandKm[r] = Math.min(
					inlandKm[r],
					edge + 5 * Math.max(0, -C.clearKm - edge),
				)
			if (past > 0) {
				const mouth = shore?.strip === (before > 0 ? -1 : 1)
				inlandKm[r] = Math.min(
					inlandKm[r],
					-220 +
						3 *
							Math.max(
								0,
								Math.abs(across) - (mouth ? C.mouthKm : C.clearFadeKm),
							) +
						(past < 900 && !mouth ? 2 * (900 - past) : 0),
				)
			}
			if (!shore || edge < 0) continue
			const fill = fillKm({ margin, shore, alongKm: along, grain })
			const out = stripShare({ shore, alongKm: along })
			if (out > 0) {
				const channel = MATH.within({ range: C.channelKm, at: out })
				const behind = edge - C.stripKm - 0.5 * channel
				inlandKm[r] = Math.min(
					inlandKm[r],
					Math.max(behind - 0.5 * channel, -behind - 0.5 * channel),
				)
			}
			if (fill > 0)
				inlandKm[r] = Math.max(inlandKm[r], Math.min(edge, fill - edge))
		}
	}
}

function addIslands({
	mesh,
	seed,
	margins,
	inlandKm,
}: ShapeShoresParams): void {
	const grain = grainOf(seed)
	for (const margin of margins)
		for (let r = 0; r < mesh.numRegions; r++) {
			if (margin.acrossKm[r] === Infinity) continue
			inlandKm[r] = Math.max(
				inlandKm[r],
				islandAt({
					margin,
					alongKm: margin.alongKm[r],
					acrossKm: margin.acrossKm[r],
					grain,
				}).inlandKm,
			)
		}
}

export const SHORES = {
	stripShare,
	grainOf,
	coastKm,
	fillKm,
	islandAt,
	shape,
	addIslands,
}
