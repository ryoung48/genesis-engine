import type {
	GrowLobesParams,
	Lobe,
	OutlineParams,
	PlaceSwellsParams,
	SeabedKmParams,
	ShoreLevelParams,
	Swell,
	WaveField,
	WaveFieldParams,
} from "@/model/geography/lid/swells/types"
import { MATH } from "@/model/shared/math/core"
import { SimplexNoise } from "@/model/shared/math/simplex-noise"
import { VEC3 } from "@/model/shared/math/vec3"
import type { Vec3 } from "@/model/shared/math/vec3/types"
import { RNG } from "@/model/shared/random/rng"
import { UNITS } from "@/model/shared/units"

const EARTH_KM = UNITS.defaultPlanetRadiusKm

function randomPoint(rng: () => number): Vec3 {
	const z = 2 * rng() - 1
	const angle = 2 * Math.PI * rng()
	const flat = Math.sqrt(1 - z * z)
	return [flat * Math.cos(angle), flat * Math.sin(angle), z]
}

function capKm(share: number): number {
	return EARTH_KM * Math.acos(1 - 2 * Math.min(1, share))
}

function apartKm({ a, b }: { a: Vec3; b: Vec3 }): number {
	return VEC3.greatCircleKm({ a, b, radiusKm: EARTH_KM })
}

function growLobes({ centre, share, rng, outline }: GrowLobesParams): Lobe[] {
	const [fewest, most] = outline.lobes
	const count = fewest + Math.floor((most - fewest + 1) * rng())
	const lobes: Lobe[] = [
		{ at: centre, radiusKm: capKm(share * outline.coreShare) },
	]
	for (let i = 1; i < count; i++) {
		const from = lobes[Math.floor(rng() * lobes.length)]
		const radiusKm =
			capKm(share) *
			(outline.lobeSize[0] +
				(outline.lobeSize[1] - outline.lobeSize[0]) * rng())
		const pole = VEC3.unit(VEC3.cross({ a: from.at, b: randomPoint(rng) }))
		lobes.push({
			at: VEC3.rotateAbout({
				p: from.at,
				axis: pole,
				angle: (outline.lobeOverlap * (from.radiusKm + radiusKm)) / EARTH_KM,
			}),
			radiusKm,
		})
	}
	return lobes
}

function place({
	seed,
	landCoverage,
	landDistribution,
	continentSizeVariety,
	outline,
}: PlaceSwellsParams): Swell[] {
	const rng = RNG.makeRng(seed)
	const scarceShare = Math.min(landCoverage, 1 - landCoverage)
	const count = Math.round(1 + landDistribution * (outline.maxSwells - 1))
	const weights = Array.from(
		{ length: count },
		() => outline.varietySpan ** (continentSizeVariety * (2 * rng() - 1)),
	)
	const total = weights.reduce((sum, weight) => sum + weight, 0)
	const swells: Swell[] = []
	for (const weight of weights.sort((a, b) => b - a)) {
		const share = (scarceShare * weight) / total
		const reachKm = capKm(share)
		let centre: Vec3 = [0, 0, 1]
		let widest = -Infinity
		for (let i = 0; i < outline.placeTries; i++) {
			const at = randomPoint(rng)
			const gap = swells.reduce(
				(least, swell) =>
					Math.min(
						least,
						apartKm({ a: at, b: swell.centre }) - reachKm - swell.reachKm,
					),
				Infinity,
			)
			if (gap <= widest) continue
			widest = gap
			centre = at
		}
		swells.push({
			centre,
			reachKm,
			lobes: growLobes({ centre, share, rng, outline }),
		})
	}
	return swells
}

function outlineKm({ mesh, ...params }: OutlineParams): Float32Array {
	const { blendKm } = params.outline
	const landCoverage = MATH.clamp01(params.landCoverage)
	const lobes = place({ ...params, landCoverage }).flatMap(
		(swell) => swell.lobes,
	)
	const side = landCoverage > 0.5 ? -1 : 1
	const out = new Float32Array(mesh.numRegions)
	for (let r = 0; r < mesh.numRegions; r++) {
		const at = VEC3.at({ xyz: mesh.r_xyz, cell: r })
		let sum = 0
		for (const lobe of lobes)
			sum += Math.exp(
				(lobe.radiusKm - apartKm({ a: at, b: lobe.at })) / blendKm,
			)
		out[r] = side * blendKm * Math.log(sum)
	}
	return out
}

function shoreLevel({
	mesh,
	inlandKm,
	landCoverage,
}: ShoreLevelParams): number {
	const order = Uint32Array.from(inlandKm, (_, r) => r).sort(
		(a, b) => inlandKm[b] - inlandKm[a],
	)
	const target = MATH.clamp01(landCoverage) * 4 * Math.PI
	let area = 0
	for (const r of order) {
		if (area >= target) return inlandKm[r]
		area += mesh.regionArea[r]
	}
	return inlandKm[order[order.length - 1]] - 1
}

function waves({ mesh, seed }: WaveFieldParams): WaveField {
	const { r_xyz } = mesh
	const noise = new SimplexNoise(seed)
	return ({ r, km, octaves }) => {
		const f = EARTH_KM / km
		return noise.fbm(
			r_xyz[3 * r] * f + km,
			r_xyz[3 * r + 1] * f,
			r_xyz[3 * r + 2] * f - km,
			octaves,
			0.5,
		)
	}
}

function seabedKm({
	r,
	outKm,
	grainKm,
	deepGrain,
	relief,
	seabed,
}: SeabedKmParams): number {
	const slope = MATH.smoothstep({
		edge0: seabed.shelfReachKm,
		edge1: seabed.floorReachKm,
		x: outKm,
	})
	const swell =
		seabed.swellAmpKm * relief({ r, km: seabed.swellKm, octaves: 3 })
	const deep =
		seabed.deepKm *
		MATH.ramp({
			range: seabed.deepFrom,
			x: relief({ r, km: seabed.deepWaveKm, octaves: 2 }) + deepGrain,
		}) *
		MATH.ramp({ range: seabed.deepReachKm, x: outKm })
	return Math.min(
		-0.01,
		-seabed.shelfKm * Math.min(1, outKm / seabed.shelfReachKm) -
			slope * (seabed.floorKm - seabed.shelfKm + swell) -
			deep +
			0.5 * grainKm * slope,
	)
}

export const SWELLS = {
	earthKm: EARTH_KM,
	randomPoint,
	apartKm,
	place,
	outlineKm,
	shoreLevel,
	waves,
	seabedKm,
}
