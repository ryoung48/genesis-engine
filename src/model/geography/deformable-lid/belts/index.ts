import type {
	Belt,
	BeltField,
	BeltFieldParams,
	GrowBeltParams,
	GuideParams,
	InlandFoldsParams,
	PlanBeltsParams,
	Strand,
	StrandParams,
	StraysParams,
	WidthParams,
} from "@/model/geography/deformable-lid/belts/types"
import { DEFORMABLE_CONFIG } from "@/model/geography/deformable-lid/deformable-config"
import { DISCS } from "@/model/geography/lid/discs"
import { SWELLS } from "@/model/geography/lid/swells"
import { WALKS } from "@/model/geography/lid/walks"
import { TRACKS } from "@/model/geography/squishy-lid/tracks"
import { MATH } from "@/model/shared/math/core"
import { VEC3 } from "@/model/shared/math/vec3"
import { RNG } from "@/model/shared/random/rng"

const B = DEFORMABLE_CONFIG.belts
const BELT_SALT = 0x6d01
const INLAND_SALT = 0x6d02
const RAD = Math.PI / 180

function strand({ rng, from, lengthKm, halfKm }: StrandParams): Strand {
	const bend =
		RAD * MATH.within({ range: B.bendDeg, at: rng() }) * (rng() < 0.5 ? -1 : 1)
	const waveKm = lengthKm * MATH.within({ range: B.bendShare, at: rng() })
	const phase = 2 * Math.PI * rng()
	return {
		track: TRACKS.trace({
			start: from,
			lengthKm,
			bendAt: (km) => bend * Math.sin((2 * Math.PI * km) / waveKm + phase),
		}),
		halfKm,
	}
}

function grow({ rng, centre, areaKm2 }: GrowBeltParams): Belt {
	const count = MATH.clamp({
		value: Math.round(areaKm2 / B.strandKm2),
		lo: 1,
		hi: B.most,
	})
	const sizes = Array.from({ length: count }, () => 0.6 + 0.8 * rng())
	const total = sizes.reduce((sum, size) => sum + size, 0)
	const strands: Strand[] = []
	for (const size of sizes.sort((a, b) => b - a)) {
		const share = (areaKm2 * size) / total
		const aspect = MATH.within({ range: B.aspect, at: rng() })
		const lengthKm = Math.sqrt(aspect * share)
		const halfKm = (0.58 * share) / lengthKm
		const parent = strands[Math.floor(rng() * strands.length)]
		const base = parent
			? TRACKS.at({
					track: parent.track,
					km:
						parent.track.lengthKm *
						MATH.within({ range: B.branchAt, at: rng() }),
				})
			: {
					at: centre,
					along: VEC3.unit(
						VEC3.cross({ a: centre, b: SWELLS.randomPoint(rng) }),
					),
				}
		const heading = parent
			? TRACKS.turned({
					walker: base,
					angle:
						RAD *
						MATH.within({ range: B.branchDeg, at: rng() }) *
						(rng() < 0.5 ? -1 : 1),
				})
			: base
		const behindKm =
			lengthKm *
			(parent ? MATH.within({ range: B.branchFrom, at: rng() }) : 0.5)
		const back = WALKS.stride({ ...heading, km: -behindKm })
		strands.push(strand({ rng, from: back, lengthKm, halfKm }))
	}
	return { strands }
}

function strays({
	rng,
	belts,
	count,
	sizeVariety,
	areaKm2,
}: StraysParams): Belt[] {
	const { varietySpan } = DEFORMABLE_CONFIG.outline
	const sizes = Array.from(
		{ length: count },
		() => varietySpan ** (sizeVariety * (2 * rng() - 1)),
	)
	const total = sizes.reduce((sum, size) => sum + size, 0)
	const out: Belt[] = []
	for (const size of sizes) {
		const taken = [...belts, ...out].flatMap(({ strands }) =>
			strands.flatMap(({ track, halfKm }) =>
				track.points
					.filter((_, i) => i % 8 === 0)
					.map(({ at }) => ({ at, halfKm })),
			),
		)
		const spots = Array.from({ length: B.strays.candidates }, () => {
			const at = SWELLS.randomPoint(rng)
			return {
				at,
				room: taken.reduce(
					(least, other) =>
						Math.min(
							least,
							SWELLS.apartKm({ a: at, b: other.at }) - other.halfKm,
						),
					Infinity,
				),
			}
		})
		const { at } = spots.reduce((best, spot) =>
			spot.room > best.room ? spot : best,
		)
		out.push(grow({ rng, centre: at, areaKm2: (areaKm2 * size) / total }))
	}
	return out
}

function plan({ seed, ...shape }: PlanBeltsParams): Belt[] {
	const salted = (seed ^ BELT_SALT) >>> 0
	const landCoverage = MATH.clamp01(shape.landCoverage)
	const scarce = Math.min(landCoverage, 1 - landCoverage)
	const rng = RNG.makeRng((salted ^ 0xffff) >>> 0)
	const strayShare = MATH.within({
		range: B.strays.landShare,
		at: MATH.clamp01(shape.landDistribution / B.strays.fullAt),
	})
	const belts = SWELLS.place({
		...shape,
		landCoverage,
		seed: salted,
		outline: DEFORMABLE_CONFIG.outline,
	})
		.filter(({ reachKm }) => reachKm > 0)
		.map(({ centre, reachKm }) =>
			grow({
				rng,
				centre,
				areaKm2:
					(1 - strayShare) *
					2 *
					Math.PI *
					SWELLS.earthKm ** 2 *
					(1 - Math.cos(reachKm / SWELLS.earthKm)),
			}),
		)
	if (scarce <= 0) return belts
	return [
		...belts,
		...strays({
			rng,
			belts,
			count: Math.round(MATH.within({ range: B.strays.count, at: rng() })),
			sizeVariety: shape.continentSizeVariety,
			areaKm2: strayShare * scarce * 4 * Math.PI * SWELLS.earthKm ** 2,
		}),
	]
}

function inlandFolds({ seed, landCoverage, belts }: InlandFoldsParams): Belt[] {
	if (landCoverage <= 0.5) return []
	const count = Math.round(
		(landCoverage * 4 * Math.PI * SWELLS.earthKm ** 2) / B.inland.perKm2,
	)
	return strays({
		rng: RNG.makeRng((seed ^ INLAND_SALT) >>> 0),
		belts,
		count,
		sizeVariety: B.inland.sizeVariety,
		areaKm2: count * B.inland.areaKm2,
	})
}

function widthShare({ along, lengthKm }: WidthParams): number {
	const tip = MATH.clamp01(
		Math.min(along, lengthKm - along) / (B.tipShare * lengthKm),
	)
	return Math.sqrt(tip * (2 - tip))
}

function field({ mesh, belts }: BeltFieldParams): BeltField {
	const n = mesh.numRegions
	const sum = new Float64Array(n)
	const nearShare = new Float32Array(n)
	const along = new Float32Array(3 * n)
	const farKm = Math.PI * SWELLS.earthKm
	for (const { strands } of belts)
		for (const { track, halfKm } of strands) {
			const frame = TRACKS.frame({ mesh, track, reachKm: farKm })
			for (let r = 0; r < n; r++) {
				const alongKm = frame.alongKm[r]
				const across = Math.abs(frame.acrossKm[r])
				const beyond = Math.max(-alongKm, alongKm - track.lengthKm, 0)
				const width =
					halfKm * widthShare({ along: alongKm, lengthKm: track.lengthKm })
				const inside = width - Math.hypot(across, beyond)
				sum[r] += Math.exp(inside / B.blendKm)
				const near = Math.exp(
					-(
						(Math.hypot(across, beyond) /
							(DEFORMABLE_CONFIG.flow.beltReach * halfKm)) **
						2
					),
				)
				if (near <= nearShare[r]) continue
				nearShare[r] = near
				along.set(TRACKS.at({ track, km: alongKm }).along, 3 * r)
			}
		}
	return {
		insideKm: Float32Array.from(sum, (value) =>
			Math.max(-farKm, B.blendKm * Math.log(value)),
		),
		nearShare,
		along,
	}
}

function guide({
	mesh,
	belts,
	field: { nearShare, along },
}: GuideParams): void {
	const nearest = DISCS.nearest(mesh)
	for (const { strands } of belts)
		for (const { track, halfKm } of strands)
			for (let i = 0; i < track.points.length; i += B.inland.stride) {
				const point = track.points[i]
				for (const { region, km } of DISCS.gather({
					mesh,
					region: nearest(point.at),
					reachKm: B.inland.reach * halfKm,
				})) {
					const near = Math.exp(
						-((km / (DEFORMABLE_CONFIG.flow.beltReach * halfKm)) ** 2),
					)
					if (near <= nearShare[region]) continue
					nearShare[region] = near
					along.set(point.along, 3 * region)
				}
			}
}

export const BELTS = { plan, inlandFolds, field, guide }
