import type {
	CarryOutlineParams,
	Highlands,
	HighlandsParams,
	OutlineParams,
	ShoreLevelParams,
} from "@/model/geography/young/highlands/types"
import { YOUNG_CONFIG } from "@/model/geography/young/young-config"
import { MESH } from "@/model/mesh"
import { MATH } from "@/model/shared/math/core"
import { SimplexNoise } from "@/model/shared/math/simplex-noise"
import { SPREAD } from "@/model/shared/spread"

const OUTLINE = YOUNG_CONFIG.outline
const HIGH = YOUNG_CONFIG.highland
const LOW = YOUNG_CONFIG.lowland
const EARTH_KM = YOUNG_CONFIG.referenceRadiusKm
const OUTLINE_SALT = 0x70a1
const HEIGHT_SALT = 0x70a2
const DEFAULT_ROUGHNESS = 0.4

function outlineKm({
	coarseMesh,
	coarsePlate,
	coarsePlateIsOcean,
}: OutlineParams): Float32Array {
	const { numRegions: n, adjOffset, adjList } = coarseMesh
	const land = Uint8Array.from(coarsePlate, (plate) =>
		coarsePlateIsOcean.has(plate) ? 0 : 1,
	)
	const from = (side: number) => {
		const dist = Float64Array.from(land, (value) =>
			value === side ? 0 : Infinity,
		)
		SPREAD.km({
			mesh: coarseMesh,
			radiusKm: EARTH_KM,
			dist,
			maxKm: OUTLINE.maxInlandKm,
			canEnter: () => true,
			onReach: () => undefined,
		})
		return dist
	}
	const toSea = from(0)
	const toLand = from(1)
	let field = Float32Array.from(land, (value, c) =>
		value
			? Math.min(OUTLINE.maxInlandKm, toSea[c])
			: -Math.min(OUTLINE.maxInlandKm, toLand[c]),
	)
	for (let pass = 0; pass < OUTLINE.roundPasses; pass++) {
		const next = new Float32Array(n)
		for (let c = 0; c < n; c++) {
			let sum = field[c]
			for (let k = adjOffset[c]; k < adjOffset[c + 1]; k++)
				sum += field[adjList[k]]
			next[c] = sum / (1 + adjOffset[c + 1] - adjOffset[c])
		}
		field = next
	}
	return field
}

function carryOutline({
	mesh,
	coarseMesh,
	outline,
}: CarryOutlineParams): Float32Array {
	const { adjOffset, adjList, r_xyz: coarse } = coarseMesh
	const { r_xyz } = mesh
	const index = MESH.buildRegionSpatialIndex(coarseMesh)
	const spacing2 = (4 * Math.PI) / coarseMesh.numRegions
	const out = new Float32Array(mesh.numRegions)
	for (let r = 0; r < mesh.numRegions; r++) {
		const x = r_xyz[3 * r]
		const y = r_xyz[3 * r + 1]
		const z = r_xyz[3 * r + 2]
		const c = index.nearest(
			(Math.atan2(y, x) * 180) / Math.PI,
			(Math.asin(Math.max(-1, Math.min(1, z))) * 180) / Math.PI,
		)
		let sum = 0
		let total = 0
		const add = (cell: number) => {
			const d2 =
				(coarse[3 * cell] - x) ** 2 +
				(coarse[3 * cell + 1] - y) ** 2 +
				(coarse[3 * cell + 2] - z) ** 2
			const weight = Math.exp((-1.5 * d2) / spacing2)
			sum += weight * outline[cell]
			total += weight
		}
		add(c)
		for (let k = adjOffset[c]; k < adjOffset[c + 1]; k++) add(adjList[k])
		out[r] = sum / total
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
	coarseMesh,
	coarsePlate,
	coarsePlateIsOcean,
	seed,
	landCoverage,
	roughness,
	maxElevKm,
}: HighlandsParams): Highlands {
	const { numRegions: n, r_xyz } = mesh
	const inlandKm = carryOutline({
		mesh,
		coarseMesh,
		outline: outlineKm({ coarseMesh, coarsePlate, coarsePlateIsOcean }),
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
