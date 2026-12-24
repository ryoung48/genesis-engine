import { DRIP_PLUME_CONFIG } from "@/model/geography/drip-plume/drip-plume-config"
import type {
	Dome,
	Island,
	IslandShoreParams,
	PlaceDomesParams,
	PlaceIslandsParams,
	RaiseDomesParams,
	RaisedDomes,
	Uplands,
	UplandsParams,
} from "@/model/geography/drip-plume/uplands/types"
import { DISCS } from "@/model/geography/lid/discs"
import { SWELLS } from "@/model/geography/lid/swells"
import { MATH } from "@/model/shared/math/core"
import { VEC3 } from "@/model/shared/math/vec3"
import { RNG } from "@/model/shared/random/rng"

const OUTLINE = DRIP_PLUME_CONFIG.outline
const ISLANDS = DRIP_PLUME_CONFIG.islands
const PLAIN = DRIP_PLUME_CONFIG.plain
const DOMES = DRIP_PLUME_CONFIG.domes
const SWELL_SALT = 0x3d10
const EDGE_SALT = 0x3d11
const RELIEF_SALT = 0x3d12
const ISLAND_SALT = 0x3d13
const DOME_SALT = 0x3d14
const DEFAULT_ROUGHNESS = 0.4
const SPHERE = 4 * Math.PI

function placeIslands({
	mesh,
	seed,
	inlandKm,
	landCoverage,
}: PlaceIslandsParams): Island[] {
	const rng = RNG.makeRng((seed ^ ISLAND_SALT) >>> 0)
	const nearest = DISCS.nearest(mesh)
	const wanted = Math.round(MATH.within({ range: ISLANDS.count, at: rng() }))
	const budget = ISLANDS.landShare * Math.min(landCoverage, 1 - landCoverage)
	const islands: Island[] = []
	let used = 0
	for (let i = 0; i < ISLANDS.tries && islands.length < wanted; i++) {
		const at = SWELLS.randomPoint(rng)
		const radiusKm = MATH.within({
			range: ISLANDS.radiusKm,
			at: rng() ** ISLANDS.smallPower,
		})
		const share = 0.25 * (radiusKm / SWELLS.earthKm) ** 2
		if (used + share > budget) continue
		const region = nearest(at)
		if (inlandKm[region] > -radiusKm - ISLANDS.clearKm) continue
		if (
			islands.some(
				(other) =>
					SWELLS.apartKm({ a: at, b: other.at }) <
					ISLANDS.gapKm + radiusKm + other.radiusKm,
			)
		)
			continue
		used += share
		islands.push({ at, region, radiusKm })
	}
	return islands
}

function islandShore({ mesh, islands, edge }: IslandShoreParams): Float32Array {
	const out = new Float32Array(mesh.numRegions).fill(-Infinity)
	if (islands.length === 0) return out
	for (let r = 0; r < mesh.numRegions; r++) {
		const p = VEC3.at({ xyz: mesh.r_xyz, cell: r })
		for (const { at, radiusKm } of islands) {
			const km = SWELLS.apartKm({ a: p, b: at })
			if (km > 8 * radiusKm) continue
			const inland =
				radiusKm *
				(1 -
					km / radiusKm +
					ISLANDS.edgeShare * edge({ r, km: 1.6 * radiusKm, octaves: 4 }))
			const seaward =
				(DRIP_PLUME_CONFIG.seabed.shelfReachKm /
					(ISLANDS.shelfReach * radiusKm)) *
				inland
			out[r] = Math.max(out[r], inland > 0 ? inland : seaward)
		}
	}
	return out
}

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
			region,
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
		...islands.map(({ at, region, radiusKm }) => ({
			at,
			region,
			...shape(),
			reachKm: DOMES.islandReach * radiusKm,
			peakKm: MATH.within({
				range: DOMES.islandPeakKm,
				at:
					(radiusKm - ISLANDS.radiusKm[0]) /
					(ISLANDS.radiusKm[1] - ISLANDS.radiusKm[0]),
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
	const islands = placeIslands({ mesh, seed, inlandKm, landCoverage })
	const offshore = islandShore({ mesh, islands, edge })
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
	const tall = maxElevKm / PLAIN.referenceMaxElevKm
	const rough = roughness / DEFAULT_ROUGHNESS
	const raised = raiseDomes({ mesh, domes, inlandKm, relief, rough })
	const heightKm = new Float32Array(n)
	for (let r = 0; r < n; r++) {
		const inland = inlandKm[r]
		const grain =
			rough * PLAIN.roughAmpKm * relief({ r, km: PLAIN.roughKm, octaves: 3 })
		if (inland > 0) {
			const rise = 1 - Math.exp(-inland / PLAIN.riseKm)
			const swell =
				PLAIN.swellAmpKm * relief({ r, km: PLAIN.swellKm, octaves: 3 })
			heightKm[r] =
				tall *
				Math.max(0.01, (PLAIN.topKm + swell + grain) * rise + raised.liftKm[r])
			continue
		}
		heightKm[r] = SWELLS.seabedKm({
			r,
			outKm: -inland,
			grainKm: grain,
			relief,
			seabed: DRIP_PLUME_CONFIG.seabed,
		})
	}
	return { inlandKm, heightKm, domes, ...raised }
}

export const UPLANDS = { build }
