import type {
	GrowLobesParams,
	Highlands,
	HighlandsParams,
	Lobe,
	OutlineParams,
	PlaceSwellsParams,
	ShoreLevelParams,
	Swell,
} from "@/model/geography/young/highlands/types"
import { YOUNG_CONFIG } from "@/model/geography/young/young-config"
import { MATH } from "@/model/shared/math/core"
import { SimplexNoise } from "@/model/shared/math/simplex-noise"
import { VEC3 } from "@/model/shared/math/vec3"
import type { Vec3 } from "@/model/shared/math/vec3/types"
import { RNG } from "@/model/shared/random/rng"

const OUTLINE = YOUNG_CONFIG.outline
const HIGH = YOUNG_CONFIG.highland
const LOW = YOUNG_CONFIG.lowland
const EARTH_KM = YOUNG_CONFIG.referenceRadiusKm
const OUTLINE_SALT = 0x70a1
const HEIGHT_SALT = 0x70a2
const SWELL_SALT = 0x70a3
const DEFAULT_ROUGHNESS = 0.4

function placeSwells({
	seed,
	landCoverage,
	landDistribution,
	continentSizeVariety,
}: PlaceSwellsParams): Swell[] {
	const rng = RNG.makeRng((seed ^ SWELL_SALT) >>> 0)
	const scarceShare = Math.min(landCoverage, 1 - landCoverage)
	const count = Math.round(1 + landDistribution * (OUTLINE.maxSwells - 1))
	const weights = Array.from(
		{ length: count },
		() => OUTLINE.varietySpan ** (continentSizeVariety * (2 * rng() - 1)),
	)
	const total = weights.reduce((sum, weight) => sum + weight, 0)
	const swells: Swell[] = []
	for (const weight of weights.sort((a, b) => b - a)) {
		const share = (scarceShare * weight) / total
		const reachKm = capKm(share)
		let centre: Vec3 = [0, 0, 1]
		let widest = -Infinity
		for (let i = 0; i < OUTLINE.placeTries; i++) {
			const at = randomPoint(rng)
			const gap = swells.reduce(
				(least, swell) =>
					Math.min(
						least,
						VEC3.greatCircleKm({ a: at, b: swell.centre, radiusKm: EARTH_KM }) -
							reachKm -
							swell.reachKm,
					),
				Infinity,
			)
			if (gap <= widest) continue
			widest = gap
			centre = at
		}
		swells.push({ centre, reachKm, lobes: growLobes({ centre, share, rng }) })
	}
	return swells
}

function randomPoint(rng: () => number): Vec3 {
	const z = 2 * rng() - 1
	const angle = 2 * Math.PI * rng()
	const flat = Math.sqrt(1 - z * z)
	return [flat * Math.cos(angle), flat * Math.sin(angle), z]
}

function capKm(share: number): number {
	return EARTH_KM * Math.acos(1 - 2 * Math.min(1, share))
}

function growLobes({ centre, share, rng }: GrowLobesParams): Lobe[] {
	const [fewest, most] = OUTLINE.lobes
	const count = fewest + Math.floor((most - fewest + 1) * rng())
	const lobes: Lobe[] = [
		{ at: centre, radiusKm: capKm(share * OUTLINE.coreShare) },
	]
	for (let i = 1; i < count; i++) {
		const from = lobes[Math.floor(rng() * lobes.length)]
		const radiusKm =
			capKm(share) *
			(OUTLINE.lobeSize[0] +
				(OUTLINE.lobeSize[1] - OUTLINE.lobeSize[0]) * rng())
		const pole = VEC3.unit(VEC3.cross({ a: from.at, b: randomPoint(rng) }))
		lobes.push({
			at: VEC3.rotateAbout({
				p: from.at,
				axis: pole,
				angle: (OUTLINE.lobeOverlap * (from.radiusKm + radiusKm)) / EARTH_KM,
			}),
			radiusKm,
		})
	}
	return lobes
}

function outlineKm({ mesh, swells, side }: OutlineParams): Float32Array {
	const lobes = swells.flatMap((swell) => swell.lobes)
	const out = new Float32Array(mesh.numRegions)
	for (let r = 0; r < mesh.numRegions; r++) {
		const at = VEC3.at({ xyz: mesh.r_xyz, cell: r })
		let sum = 0
		for (const lobe of lobes) {
			const km =
				lobe.radiusKm -
				VEC3.greatCircleKm({ a: at, b: lobe.at, radiusKm: EARTH_KM })
			sum += Math.exp(km / OUTLINE.blendKm)
		}
		out[r] = side * OUTLINE.blendKm * Math.log(sum)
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

function build({
	mesh,
	seed,
	landCoverage,
	landDistribution,
	continentSizeVariety,
	roughness,
	maxElevKm,
}: HighlandsParams): Highlands {
	const { numRegions: n, r_xyz } = mesh
	const inlandKm = outlineKm({
		mesh,
		swells: placeSwells({
			seed,
			landCoverage: MATH.clamp01(landCoverage),
			landDistribution,
			continentSizeVariety,
		}),
		side: landCoverage > 0.5 ? -1 : 1,
	})
	const edge = new SimplexNoise((seed ^ OUTLINE_SALT) >>> 0)
	const relief = new SimplexNoise((seed ^ HEIGHT_SALT) >>> 0)
	const wave = ({
		noise,
		r,
		km,
		octaves,
	}: {
		noise: SimplexNoise
		r: number
		km: number
		octaves: number
	}) => {
		const f = EARTH_KM / km
		return noise.fbm(
			r_xyz[3 * r] * f + km,
			r_xyz[3 * r + 1] * f,
			r_xyz[3 * r + 2] * f - km,
			octaves,
			0.5,
		)
	}
	for (let r = 0; r < n; r++)
		inlandKm[r] +=
			OUTLINE.broadAmpKm *
				wave({ noise: edge, r, km: OUTLINE.broadKm, octaves: 2 }) +
			OUTLINE.fineAmpKm *
				wave({ noise: edge, r, km: OUTLINE.fineKm, octaves: 4 })
	const shore = shoreLevel({ mesh, inlandKm, landCoverage })
	const heightKm = new Float32Array(n)
	const tall = maxElevKm / HIGH.referenceMaxElevKm
	const rough = roughness / DEFAULT_ROUGHNESS
	for (let r = 0; r < n; r++) {
		inlandKm[r] -= shore
		const inland = inlandKm[r]
		const grain =
			rough *
			HIGH.roughAmpKm *
			wave({ noise: relief, r, km: HIGH.roughKm, octaves: 3 })
		if (inland > 0) {
			const rise = 1 - Math.exp(-((inland / HIGH.riseKm) ** HIGH.risePower))
			const swell =
				HIGH.swellAmpKm *
				wave({ noise: relief, r, km: HIGH.swellKm, octaves: 3 }) *
				MATH.ramp({ range: HIGH.swellFromKm, x: inland })
			heightKm[r] =
				tall * Math.max(0.01, HIGH.topKm * rise + swell + grain * rise)
			continue
		}
		const out = -inland
		const slope = MATH.smoothstep({
			edge0: LOW.shelfReachKm,
			edge1: LOW.floorReachKm,
			x: out,
		})
		const swell =
			LOW.swellAmpKm * wave({ noise: relief, r, km: LOW.swellKm, octaves: 3 })
		const deep =
			LOW.deepKm *
			MATH.ramp({
				range: LOW.deepFrom,
				x: wave({ noise: relief, r, km: LOW.deepWaveKm, octaves: 2 }),
			}) *
			MATH.ramp({ range: LOW.deepReachKm, x: out })
		heightKm[r] = Math.min(
			-0.01,
			-LOW.shelfKm * Math.min(1, out / LOW.shelfReachKm) -
				slope * (LOW.floorKm - LOW.shelfKm + swell) -
				deep +
				0.5 * grain * slope,
		)
	}
	return { inlandKm, heightKm }
}

export const HIGHLANDS = { build }
