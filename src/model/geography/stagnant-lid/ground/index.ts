import { DISCS } from "@/model/geography/lid/discs"
import { LAGOONS } from "@/model/geography/lid/lagoons"
import { SWELLS } from "@/model/geography/lid/swells"
import { TEXTURE } from "@/model/geography/lid/texture"
import { BULGES } from "@/model/geography/stagnant-lid/bulges"
import type {
	BiteShoreParams,
	Ground,
	GroundParams,
	UplandEdgeParams,
} from "@/model/geography/stagnant-lid/ground/types"
import { STAGNANT_CONFIG } from "@/model/geography/stagnant-lid/stagnant-config"
import { MATH } from "@/model/shared/math/core"
import { VEC3 } from "@/model/shared/math/vec3"
import { RNG } from "@/model/shared/random/rng"

const OUTLINE = STAGNANT_CONFIG.outline
const BITES = STAGNANT_CONFIG.bites
const PLAIN = STAGNANT_CONFIG.plain
const X = STAGNANT_CONFIG.texture
const UPLAND = STAGNANT_CONFIG.upland
const SWELL_SALT = 0x4c01
const EDGE_SALT = 0x4c02
const RELIEF_SALT = 0x4c03
const BITE_SALT = 0x4c04
const PLAIN_SALT = 0x4c05
const HIGH_SALT = 0x4c06
const SEA_SALT = 0x4c07
const DEFAULT_ROUGHNESS = 0.4

function biteShore({ mesh, seed, inlandKm }: BiteShoreParams): void {
	const rng = RNG.makeRng((seed ^ BITE_SALT) >>> 0)
	const nearest = DISCS.nearest(mesh)
	const smooth = inlandKm.slice()
	for (let i = 0; i < BITES.tries; i++) {
		const region = nearest(SWELLS.randomPoint(rng))
		const radiusKm = MATH.within({
			range: BITES.radiusKm,
			at: rng() ** BITES.smallPower,
		})
		if (smooth[region] < BITES.shoreKm[0] || smooth[region] > BITES.shoreKm[1])
			continue
		const cells = DISCS.gather({
			mesh,
			region,
			reachKm: BITES.reach * radiusKm,
		})
		for (const { region: r, km } of cells)
			inlandKm[r] = Math.min(inlandKm[r], km - radiusKm)
	}
}

function uplandEdge({
	mesh,
	inlandKm,
	bulges,
	relief,
}: UplandEdgeParams): Float32Array {
	const n = mesh.numRegions
	const edge = new Float32Array(n)
	const land: number[] = []
	for (let r = 0; r < n; r++) {
		const p = VEC3.at({ xyz: mesh.r_xyz, cell: r })
		edge[r] =
			(UPLAND.inlandWeight * Math.min(inlandKm[r], UPLAND.inlandCapKm)) /
				UPLAND.inlandCapKm +
			relief({ r, km: UPLAND.broadKm, octaves: 2 }) +
			UPLAND.fineAmp * relief({ r, km: UPLAND.fineKm, octaves: 3 }) +
			UPLAND.raggedAmp * relief({ r, km: UPLAND.raggedKm, octaves: 2 })
		let swollen = 0
		for (const bulge of bulges)
			for (const { at, reachKm } of [
				{ at: bulge.at, reachKm: bulge.reachKm },
				...bulge.shields.map(({ at, radiusKm }) => ({
					at,
					reachKm: 1.4 * radiusKm,
				})),
			])
				swollen = Math.max(
					swollen,
					Math.exp(
						-(
							(SWELLS.apartKm({ a: p, b: at }) /
								(UPLAND.bulgeReach * reachKm)) **
							2
						),
					),
				)
		edge[r] += UPLAND.bulgeWeight * swollen
		if (inlandKm[r] > 0) land.push(edge[r])
	}
	land.sort((a, b) => b - a)
	const level = land[Math.floor(UPLAND.share * land.length)] ?? 0
	for (let r = 0; r < n; r++) edge[r] -= level
	return edge
}

function build({
	mesh,
	seed,
	landCoverage,
	landDistribution,
	continentSizeVariety,
	roughness,
	maxElevKm,
}: GroundParams): Ground {
	const n = mesh.numRegions
	const rough = roughness / DEFAULT_ROUGHNESS
	const inlandKm = SWELLS.outlineKm({
		mesh,
		seed: (seed ^ SWELL_SALT) >>> 0,
		landCoverage,
		landDistribution,
		continentSizeVariety,
		outline: OUTLINE,
	})
	const shape = SWELLS.waves({ mesh, seed: (seed ^ EDGE_SALT) >>> 0 })
	const relief = SWELLS.waves({ mesh, seed: (seed ^ RELIEF_SALT) >>> 0 })
	for (let r = 0; r < n; r++)
		inlandKm[r] +=
			OUTLINE.broadAmpKm * shape({ r, km: OUTLINE.broadKm, octaves: 2 }) +
			OUTLINE.fineAmpKm * shape({ r, km: OUTLINE.fineKm, octaves: 3 })
	const settle = () => {
		const shore = SWELLS.shoreLevel({ mesh, inlandKm, landCoverage })
		for (let r = 0; r < n; r++) inlandKm[r] -= shore
	}
	settle()
	biteShore({ mesh, seed, inlandKm })
	settle()
	const plannedKm = inlandKm.slice()
	TEXTURE.roughenShore({
		mesh,
		seed,
		rough,
		shore: X.shore,
		held: () => 0,
		inlandKm,
	})
	settle()
	for (const r of LAGOONS.smallSeas({
		mesh,
		least: 1,
		isWet: (region) => inlandKm[region] <= 0,
	}))
		inlandKm[r] = 1 - inlandKm[r]
	const bulges = BULGES.place({
		mesh,
		seed,
		inlandKm: plannedKm,
		landCoverage,
		landDistribution,
	})
	const liftKm = BULGES.raise({ mesh, bulges, inlandKm, relief })
	const edge = uplandEdge({
		mesh,
		inlandKm: plannedKm,
		bulges,
		relief,
	})
	const grains = TEXTURE.grains({
		mesh,
		seeds: {
			plain: (seed ^ PLAIN_SALT) >>> 0,
			highland: (seed ^ HIGH_SALT) >>> 0,
			sea: (seed ^ SEA_SALT) >>> 0,
		},
		texture: X,
	})
	const coat = TEXTURE.coat({ grains, rough, texture: X })
	const heightKm = new Float32Array(n)
	const tall = maxElevKm / PLAIN.referenceMaxElevKm
	for (let r = 0; r < n; r++) {
		const inland = inlandKm[r]
		const grain =
			rough * PLAIN.roughAmpKm * relief({ r, km: PLAIN.roughKm, octaves: 3 })
		if (inland <= 0) {
			heightKm[r] = Math.min(
				-0.01,
				SWELLS.seabedKm({
					r,
					outKm: -inland,
					grainKm: grain,
					deepGrain: rough * X.sea.basin * grains.sea[r],
					relief,
					seabed: STAGNANT_CONFIG.seabed,
				}) + coat.seaKm({ r, outKm: -inland }),
			)
			continue
		}
		const rise = 1 - Math.exp(-inland / PLAIN.riseKm)
		const upland = MATH.smoothstep({
			edge0: -UPLAND.scarp,
			edge1: UPLAND.scarp,
			x: edge[r],
		})
		const swell =
			PLAIN.swellAmpKm * relief({ r, km: PLAIN.swellKm, octaves: 2 })
		const high =
			UPLAND.stepKm +
			UPLAND.swellAmpKm * relief({ r, km: UPLAND.swellKm, octaves: 3 })
		liftKm[r] *= coat.liftGain(r)
		heightKm[r] =
			tall *
			Math.max(
				0.02,
				PLAIN.shoreKm +
					rise *
						coat.plainKm({
							r,
							km: PLAIN.topKm - PLAIN.shoreKm + swell + grain + upland * high,
						}) +
					liftKm[r],
			)
	}
	return { inlandKm, plannedKm, heightKm, uplandEdge: edge, liftKm, bulges }
}

export const GROUND = { build }
