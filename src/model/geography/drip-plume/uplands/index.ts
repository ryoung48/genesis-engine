import { DRIP_PLUME_CONFIG } from "@/model/geography/drip-plume/drip-plume-config"
import type {
	Dome,
	PlaceDomesParams,
	RaiseDomesParams,
	RaisedDomes,
	Uplands,
	UplandsParams,
} from "@/model/geography/drip-plume/uplands/types"
import { DISCS } from "@/model/geography/lid/discs"
import { ISLANDS } from "@/model/geography/lid/islands"
import { LAGOONS } from "@/model/geography/lid/lagoons"
import { SWELLS } from "@/model/geography/lid/swells"
import { TEXTURE } from "@/model/geography/lid/texture"
import { MATH } from "@/model/shared/math/core"
import { VEC3 } from "@/model/shared/math/vec3"
import { RNG } from "@/model/shared/random/rng"

const OUTLINE = DRIP_PLUME_CONFIG.outline
const ISLES = DRIP_PLUME_CONFIG.islands
const PLAIN = DRIP_PLUME_CONFIG.plain
const DOMES = DRIP_PLUME_CONFIG.domes
const X = DRIP_PLUME_CONFIG.texture
const SWELL_SALT = 0x3d10
const EDGE_SALT = 0x3d11
const RELIEF_SALT = 0x3d12
const ISLAND_SALT = 0x3d13
const DOME_SALT = 0x3d14
const PLAIN_SALT = 0x3d15
const HIGH_SALT = 0x3d16
const SEA_SALT = 0x3d17
const DEFAULT_ROUGHNESS = 0.4
const SPHERE = 4 * Math.PI

function placeDomes({
	mesh,
	seed,
	inlandKm,
	landCoverage,
	landDistribution,
	islands,
}: PlaceDomesParams): Dome[] {
	const rng = RNG.makeRng((seed ^ DOME_SALT) >>> 0)
	const nearest = DISCS.nearest(mesh)
	const shape = () => ({
		axis: SWELLS.randomPoint(rng),
		stretch: MATH.within({ range: DOMES.stretch, at: rng() }),
	})
	const domes: Dome[] = []
	const wanted = Math.round(
		DOMES.count +
			DOMES.countPerShare * landCoverage +
			DOMES.countPerSpread * landDistribution,
	)
	for (let i = 0; i < wanted; i++) {
		let best = 0
		let region = -1
		for (let k = 0; k < DOMES.candidates; k++) {
			const at = SWELLS.randomPoint(rng)
			const vary = MATH.within({ range: DOMES.roomVary, at: rng() })
			const candidate = nearest(at)
			const room = domes.reduce(
				(least, dome) =>
					Math.min(
						least,
						SWELLS.apartKm({ a: at, b: dome.at }) -
							dome.reachKm -
							DOMES.apartKm,
					),
				inlandKm[candidate],
			)
			if (room * vary <= best) continue
			best = room * vary
			region = candidate
		}
		if (region < 0) continue
		const reachKm = MATH.clamp({
			value: DOMES.reachShare * best,
			lo: DOMES.reachKm[0],
			hi: DOMES.reachKm[1],
		})
		const size =
			(reachKm - DOMES.reachKm[0]) / (DOMES.reachKm[1] - DOMES.reachKm[0])
		domes.push({
			at: VEC3.at({ xyz: mesh.r_xyz, cell: region }),
			...shape(),
			reachKm,
			peakKm:
				MATH.within({ range: DOMES.peakKm, at: Math.sqrt(size) }) *
				MATH.within({ range: DOMES.peakVary, at: rng() }),
			island: false,
		})
	}
	return [
		...domes,
		...islands.map(({ at, radiusKm }) => ({
			at,
			...shape(),
			reachKm: DOMES.islandReach * radiusKm,
			peakKm: MATH.within({
				range: DOMES.islandPeakKm,
				at:
					(radiusKm - ISLES.radiusKm[0]) /
					(ISLES.radiusKm[1] - ISLES.radiusKm[0]),
			}),
			island: true,
		})),
	]
}

function raiseDomes({
	mesh,
	domes,
	inlandKm,
	relief,
	rough,
}: RaiseDomesParams): RaisedDomes {
	const n = mesh.numRegions
	const liftKm = new Float32Array(n)
	const domeOf = new Int16Array(n).fill(-1)
	const frames = domes.map((dome) => {
		const along = VEC3.unit(VEC3.cross({ a: dome.at, b: dome.axis }))
		return { ...dome, along, across: VEC3.cross({ a: dome.at, b: along }) }
	})
	for (let r = 0; r < n; r++) {
		if (inlandKm[r] <= 0) continue
		const p = VEC3.at({ xyz: mesh.r_xyz, cell: r })
		const bend = 1 + DOMES.warpAmp * relief({ r, km: DOMES.warpKm, octaves: 4 })
		const rugged =
			1 +
			rough * DOMES.ruggedAmp * relief({ r, km: DOMES.ruggedKm, octaves: 4 })
		let squares = 0
		let most = 0
		frames.forEach((dome, i) => {
			const km = SWELLS.apartKm({ a: p, b: dome.at })
			if (km > 4 * dome.reachKm * dome.stretch) return
			const u = VEC3.dot({ a: p, b: dome.along })
			const v = VEC3.dot({ a: p, b: dome.across })
			const flat = Math.hypot(u, v) || 1
			const t =
				((km * bend) / dome.reachKm) *
				Math.hypot(
					u / flat / Math.sqrt(dome.stretch),
					(v / flat) * Math.sqrt(dome.stretch),
				)
			const lift =
				dome.peakKm *
				Math.exp(-(t ** 1.6)) *
				(1 - Math.exp(-inlandKm[r] / (DOMES.gateShare * dome.reachKm)))
			squares += lift * lift
			if (lift <= most) return
			most = lift
			domeOf[r] = i
		})
		liftKm[r] = Math.sqrt(squares) * rugged
	}
	return { liftKm, domeOf }
}

function build({
	mesh,
	seed,
	landCoverage,
	landDistribution,
	continentSizeVariety,
	roughness,
	maxElevKm,
}: UplandsParams): Uplands {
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
	const edge = SWELLS.waves({ mesh, seed: (seed ^ EDGE_SALT) >>> 0 })
	const relief = SWELLS.waves({ mesh, seed: (seed ^ RELIEF_SALT) >>> 0 })
	for (let r = 0; r < n; r++)
		inlandKm[r] +=
			OUTLINE.broadAmpKm * edge({ r, km: OUTLINE.broadKm, octaves: 2 }) +
			OUTLINE.fineAmpKm * edge({ r, km: OUTLINE.fineKm, octaves: 3 }) +
			OUTLINE.raggedAmpKm * edge({ r, km: OUTLINE.raggedKm, octaves: 2 })
	const settle = (coverage: number) => {
		const shore = SWELLS.shoreLevel({ mesh, inlandKm, landCoverage: coverage })
		for (let r = 0; r < n; r++) inlandKm[r] -= shore
	}
	settle(landCoverage)
	const islands = ISLANDS.place({
		mesh,
		seed: (seed ^ ISLAND_SALT) >>> 0,
		inlandKm,
		landCoverage,
		shape: ISLES,
	})
	const offshore = ISLANDS.shoreKm({
		mesh,
		islands,
		edge,
		shape: ISLES,
		shelfReachKm: DRIP_PLUME_CONFIG.seabed.shelfReachKm,
	})
	let islandArea = 0
	for (let r = 0; r < n; r++)
		if (offshore[r] > 0) islandArea += mesh.regionArea[r]
	settle(landCoverage - islandArea / SPHERE)
	const domes = placeDomes({
		mesh,
		seed,
		inlandKm,
		landCoverage,
		landDistribution,
		islands,
	})
	for (let r = 0; r < n; r++) inlandKm[r] = Math.max(inlandKm[r], offshore[r])
	TEXTURE.roughenShore({
		mesh,
		seed,
		rough,
		shore: X.shore,
		held: () => 0,
		inlandKm,
	})
	settle(landCoverage)
	for (const r of LAGOONS.smallSeas({
		mesh,
		least: 1,
		isWet: (region) => inlandKm[region] <= 0,
	}))
		inlandKm[r] = 1 - inlandKm[r]
	const tall = maxElevKm / PLAIN.referenceMaxElevKm
	const raised = raiseDomes({ mesh, domes, inlandKm, relief, rough })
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
	for (let r = 0; r < n; r++) {
		const inland = inlandKm[r]
		const grain =
			rough * PLAIN.roughAmpKm * relief({ r, km: PLAIN.roughKm, octaves: 3 })
		if (inland > 0) {
			const rise = 1 - Math.exp(-inland / PLAIN.riseKm)
			const swell =
				PLAIN.swellAmpKm * relief({ r, km: PLAIN.swellKm, octaves: 3 })
			raised.liftKm[r] *= coat.liftGain(r)
			heightKm[r] =
				tall *
				Math.max(
					0.01,
					coat.plainKm({ r, km: PLAIN.topKm + swell + grain }) * rise +
						raised.liftKm[r],
				)
			continue
		}
		heightKm[r] = Math.min(
			-0.01,
			SWELLS.seabedKm({
				r,
				outKm: -inland,
				grainKm: grain,
				deepGrain: rough * X.sea.basin * grains.sea[r],
				relief,
				seabed: DRIP_PLUME_CONFIG.seabed,
			}) + coat.seaKm({ r, outKm: -inland }),
		)
	}
	return { inlandKm, heightKm, domes, ...raised }
}

export const UPLANDS = { build }
