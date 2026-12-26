import { ISLANDS } from "@/model/geography/lid/islands"
import { SWELLS } from "@/model/geography/lid/swells"
import { LARGE_CORONAE } from "@/model/geography/squishy-lid/coronae"
import { FOLDS } from "@/model/geography/squishy-lid/folds"
import type {
	SquishyGround,
	SquishyGroundParams,
	SwellVentsParams,
} from "@/model/geography/squishy-lid/ground/types"
import { RIFTS } from "@/model/geography/squishy-lid/rifts"
import { SQUISHY_CONFIG } from "@/model/geography/squishy-lid/squishy-config"
import { TRACKS } from "@/model/geography/squishy-lid/tracks"
import { MATH } from "@/model/shared/math/core"

const OUTLINE = SQUISHY_CONFIG.outline
const ISLES = SQUISHY_CONFIG.islands
const PLAIN = SQUISHY_CONFIG.plain
const R = SQUISHY_CONFIG.rifts
const V = SQUISHY_CONFIG.riftVents
const SWELL_SALT = 0x5b01
const EDGE_SALT = 0x5b02
const RELIEF_SALT = 0x5b03
const ISLAND_SALT = 0x5b04
const VENT_GRAIN_SALT = 0x5b05
const DEFAULT_ROUGHNESS = 0.4
const SPHERE = 4 * Math.PI

function swellVents({
	mesh,
	inlandKm,
	heightKm,
	liftKm,
	vents,
	grain,
	tall,
}: SwellVentsParams): void {
	vents.forEach((vent, lane) => {
		const { rift, alongKm, acrossKm, swellKm, longKm, wideKm, sea } = vent
		if (swellKm === -Infinity) return
		for (let r = 0; r < mesh.numRegions; r++) {
			const across = rift.acrossKm[r] - acrossKm
			const along = rift.alongKm[r] - alongKm
			if (Math.abs(across) > 3 * wideKm || Math.abs(along) > 2.5 * longKm)
				continue
			const streak = grain({
				alongKm: along,
				acrossKm: across,
				longKm: V.streakLongKm,
				wideKm: V.streakWideKm,
				lane,
			})
			const t = Math.hypot(along / longKm, across / wideKm) + 0.55 * streak
			if (sea) {
				if (inlandKm[r] > 0) continue
				const topKm = swellKm - 0.9 * Math.max(0, t) ** 1.5
				const weight = MATH.clamp01(2.2 - t)
				heightKm[r] += Math.max(0, topKm - heightKm[r]) * weight
				continue
			}
			if (inlandKm[r] <= 0) continue
			const lift =
				swellKm *
				Math.exp(-(Math.max(0, t) ** 2)) *
				(1 - Math.exp(-inlandKm[r] / 120))
			const add = Math.max(0, lift - liftKm[r])
			liftKm[r] += add
			heightKm[r] += tall * add
		}
	})
}

function build({
	mesh,
	seed,
	landCoverage,
	landDistribution,
	continentSizeVariety,
	roughness,
	maxElevKm,
}: SquishyGroundParams): SquishyGround {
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
	const settle = (coverage: number) => {
		const shore = SWELLS.shoreLevel({ mesh, inlandKm, landCoverage: coverage })
		for (let r = 0; r < n; r++) inlandKm[r] -= shore
	}
	settle(landCoverage)
	const mainRifts = RIFTS.plan({ mesh, seed, inlandKm })
	const mainBand = RIFTS.bandKm({ mesh, seed, rifts: mainRifts })
	for (let r = 0; r < n; r++)
		inlandKm[r] +=
			OUTLINE.broadAmpKm * edge({ r, km: OUTLINE.broadKm, octaves: 2 }) +
			OUTLINE.fineAmpKm * edge({ r, km: OUTLINE.fineKm, octaves: 3 }) +
			OUTLINE.raggedAmpKm * edge({ r, km: OUTLINE.raggedKm, octaves: 2 }) -
			R.pullKm *
				MATH.smoothstep({ edge0: -R.pullReachKm, edge1: 100, x: mainBand[r] })
	settle(landCoverage)
	const large = LARGE_CORONAE.planLarge({
		mesh,
		seed,
		inlandKm,
		bandKm: mainBand,
	})
	LARGE_CORONAE.clearLand({ mesh, coronae: large, inlandKm })
	settle(landCoverage)
	const taken = inlandKm.map((inland, r) => Math.max(inland, mainBand[r]))
	for (const { at, radiusKm } of large)
		for (let r = 0; r < n; r++)
			taken[r] = Math.max(
				taken[r],
				1.4 * radiusKm -
					SWELLS.apartKm({
						a: at,
						b: [
							mesh.r_xyz[3 * r],
							mesh.r_xyz[3 * r + 1],
							mesh.r_xyz[3 * r + 2],
						],
					}),
			)
	const islands = ISLANDS.place({
		mesh,
		seed: (seed ^ ISLAND_SALT) >>> 0,
		inlandKm: taken,
		landCoverage,
		shape: ISLES,
	})
	const offshore = ISLANDS.shoreKm({
		mesh,
		islands,
		edge,
		shape: ISLES,
		shelfReachKm: SQUISHY_CONFIG.seabed.shelfReachKm,
	})
	let islandArea = 0
	for (let r = 0; r < n; r++)
		if (offshore[r] > 0) islandArea += mesh.regionArea[r]
	settle(landCoverage - islandArea / SPHERE)
	for (let r = 0; r < n; r++) inlandKm[r] = Math.max(inlandKm[r], offshore[r])
	const rifts = [
		...mainRifts,
		...RIFTS.planFresh({ mesh, seed, inlandKm, rifts: mainRifts }),
	]
	const gulfKm = RIFTS.cutCoasts({ mesh, seed, inlandKm, rifts })
	settle(landCoverage)
	const bandKm = RIFTS.bandKm({ mesh, seed, rifts })
	const coronae = LARGE_CORONAE.planSmall({
		mesh,
		seed,
		inlandKm,
		bandKm,
		coronae: large,
	})
	const folds = FOLDS.plan({ mesh, seed, inlandKm, islands, rifts })
	const tall = maxElevKm / PLAIN.referenceMaxElevKm
	const rough = roughness / DEFAULT_ROUGHNESS
	const raised = FOLDS.raise({
		mesh,
		folds,
		inlandKm,
		rough,
		grain: FOLDS.grainOf(seed),
	})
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
		heightKm[r] =
			SWELLS.seabedKm({
				r,
				outKm: -inland,
				grainKm: grain,
				relief,
				seabed: SQUISHY_CONFIG.seabed,
			}) -
			R.deepKm *
				MATH.ramp({ range: R.deepEdgeKm, x: bandKm[r] }) *
				MATH.ramp({ range: R.deepOffshoreKm, x: -inland })
	}
	const riftVents = RIFTS.placeVents({
		mesh,
		seed,
		inlandKm,
		gulfKm,
		rifts,
	})
	swellVents({
		mesh,
		inlandKm,
		heightKm,
		liftKm: raised.liftKm,
		vents: riftVents,
		grain: TRACKS.grain((seed ^ VENT_GRAIN_SALT) >>> 0),
		tall,
	})
	return {
		inlandKm,
		heightKm,
		...raised,
		folds,
		rifts,
		riftVents,
		coronae,
		gulfKm,
	}
}

export const SQUISHY_GROUND = { build }
