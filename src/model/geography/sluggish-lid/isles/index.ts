import { DISCS } from "@/model/geography/lid/discs"
import { SWELLS } from "@/model/geography/lid/swells"
import { WALKS } from "@/model/geography/lid/walks"
import type {
	GrowIsleParams,
	Isle,
	IsleField,
	IsleFieldParams,
	IsleLobe,
	PlanIslesParams,
} from "@/model/geography/sluggish-lid/isles/types"
import { SLUGGISH_CONFIG } from "@/model/geography/sluggish-lid/sluggish-config"
import { MATH } from "@/model/shared/math/core"
import { VEC3 } from "@/model/shared/math/vec3"
import { RNG } from "@/model/shared/random/rng"

const I = SLUGGISH_CONFIG.isles
const PLAN_SALT = 0x8f51
const EDGE_SALT = 0x8f52
const STRIDE = 6
const RAD = Math.PI / 180

function grow({ rng, at, along, radiusKm }: GrowIsleParams): Isle {
	const draw = (range: readonly [number, number]) =>
		MATH.within({ range, at: rng() })
	const lobes: IsleLobe[] = [{ at, radiusKm, vent: true }]
	const seaward = draw(I.seaward)
	const out = (angle: number, km: number) =>
		WALKS.stride({
			at,
			along: VEC3.rotateAbout({ p: along, axis: at, angle }),
			km,
		}).at
	if (radiusKm > I.armedFromKm) {
		const arms = Math.floor(draw(I.arms))
		const first = 2 * Math.PI * rng()
		for (let i = 0; i < arms; i++)
			lobes.push({
				at: out(
					first + (i * 2 * Math.PI) / 3 + 0.6 * (2 * rng() - 1),
					draw(I.armOut) * radiusKm,
				),
				radiusKm: draw(I.armSize) * radiusKm,
				vent: true,
			})
		lobes[0].vent = arms < 3
	} else
		for (const side of [0, Math.PI])
			lobes.push({
				at: out(
					side + RAD * I.lensDeg * (2 * rng() - 1),
					draw(I.lensSteps) * radiusKm,
				),
				radiusKm: draw(I.lensSize) * radiusKm,
				vent: false,
			})
	return {
		radiusKm,
		reachKm: lobes.reduce(
			(most, lobe) =>
				Math.max(most, SWELLS.apartKm({ a: at, b: lobe.at }) + lobe.radiusKm),
			0,
		),
		seaward,
		lobes,
	}
}

function plan({
	mesh,
	seed,
	inlandKm,
	landCoverage,
	continentSizeVariety,
	lines,
	heading,
}: PlanIslesParams): Isle[] {
	const rng = RNG.makeRng((seed ^ PLAN_SALT) >>> 0)
	const nearest = DISCS.nearest(mesh)
	const spots = [...lines.trenches, ...lines.ridges].flatMap(({ track }) =>
		track.points.filter((_, i) => i % STRIDE === 0).map(({ at }) => at),
	)
	const wanted = Math.round(MATH.within({ range: I.count, at: rng() }))
	const budget = I.landShare * Math.min(landCoverage, 1 - landCoverage)
	const spread = MATH.within({ range: I.spread, at: continentSizeVariety })
	const isles: Isle[] = []
	let used = 0
	for (let i = 0; i < I.tries && isles.length < wanted; i++) {
		const at = SWELLS.randomPoint(rng)
		const isle = grow({
			rng,
			at,
			along: VEC3.at({ xyz: heading, cell: nearest(at) }),
			radiusKm: I.middleKm * Math.exp(spread * (2 * rng() - 1)),
		})
		const share =
			0.25 * isle.lobes.length ** 0.7 * (isle.radiusKm / SWELLS.earthKm) ** 2
		if (used + share > budget) continue
		if (inlandKm[nearest(at)] > -isle.reachKm - I.clearKm) continue
		if (
			spots.some(
				(other) =>
					SWELLS.apartKm({ a: at, b: other }) < isle.reachKm + I.lineGapKm,
			) ||
			isles.some(
				(other) =>
					SWELLS.apartKm({ a: at, b: other.lobes[0].at }) <
					isle.reachKm + other.reachKm + I.gapKm,
			)
		)
			continue
		used += share
		isles.push(isle)
	}
	return isles
}

function field({ mesh, seed, isles, tongue }: IsleFieldParams): IsleField {
	const nearest = DISCS.nearest(mesh)
	const inlandKm = new Float32Array(mesh.numRegions).fill(-Infinity)
	const liftKm = new Float32Array(mesh.numRegions)
	const edge = SWELLS.waves({ mesh, seed: (seed ^ EDGE_SALT) >>> 0 })
	for (const { radiusKm, reachKm, seaward, lobes } of isles) {
		const blendKm = I.blendShare * radiusKm
		for (const { region: r } of DISCS.gather({
			mesh,
			region: nearest(lobes[0].at),
			reachKm: reachKm + 2200,
		})) {
			const at = VEC3.at({ xyz: mesh.r_xyz, cell: r })
			let sum = 0
			let summit = 0
			for (const lobe of lobes) {
				const km = SWELLS.apartKm({ a: at, b: lobe.at })
				sum += Math.exp((lobe.radiusKm - km) / blendKm)
				if (!lobe.vent) continue
				summit = Math.max(
					summit,
					Math.exp(-((km / (I.summitShare * radiusKm)) ** 2)),
				)
			}
			const inland =
				blendKm * Math.log(sum) +
				radiusKm *
					(I.wobble * edge({ r, km: 1.6 * radiusKm, octaves: 4 }) +
						I.tongue * tongue[r])
			const inside = inland > 0 ? inland : seaward * inland
			if (inside <= inlandKm[r]) continue
			inlandKm[r] = inside
			liftKm[r] =
				I.highKm *
					MATH.smoothstep({
						edge0: I.highShare[0] * radiusKm,
						edge1: I.highShare[1] * radiusKm,
						x:
							inland +
							0.45 * radiusKm * edge({ r, km: 0.7 * radiusKm, octaves: 2 }),
					}) +
				I.summitKm * summit * MATH.clamp01((inland / radiusKm) * 3)
		}
	}
	return { inlandKm, liftKm }
}

export const ISLES = { plan, field }
