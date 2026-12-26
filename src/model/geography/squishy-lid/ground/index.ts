import { ISLANDS } from "@/model/geography/lid/islands"
import { LAGOONS } from "@/model/geography/lid/lagoons"
import { SWELLS } from "@/model/geography/lid/swells"
import { TEXTURE } from "@/model/geography/lid/texture"
import { LARGE_CORONAE } from "@/model/geography/squishy-lid/coronae"
import { FOLDS } from "@/model/geography/squishy-lid/folds"
import type {
	SettleParams,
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
const X = SQUISHY_CONFIG.texture
const R = SQUISHY_CONFIG.rifts
const V = SQUISHY_CONFIG.riftVents
const SWELL_SALT = 0x5b01
const EDGE_SALT = 0x5b02
const RELIEF_SALT = 0x5b03
const ISLAND_SALT = 0x5b04
const VENT_GRAIN_SALT = 0x5b05
const PLAIN_SALT = 0x5b06
const HIGH_SALT = 0x5b07
const SEA_SALT = 0x5b08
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
	const settle = ({ field, coverage }: SettleParams) => {
		const shore = SWELLS.shoreLevel({
			mesh,
			inlandKm: field,
			landCoverage: coverage,
		})
		for (let r = 0; r < n; r++) field[r] -= shore
	}
	settle({ field: inlandKm, coverage: landCoverage })
	const mainRifts = RIFTS.plan({ mesh, seed, inlandKm })
	const mainBand = RIFTS.bandKm({ mesh, seed, rifts: mainRifts })
	for (let r = 0; r < n; r++)
		inlandKm[r] +=
			OUTLINE.broadAmpKm * edge({ r, km: OUTLINE.broadKm, octaves: 2 }) +
			OUTLINE.fineAmpKm * edge({ r, km: OUTLINE.fineKm, octaves: 3 }) +
			OUTLINE.raggedAmpKm * edge({ r, km: OUTLINE.raggedKm, octaves: 2 }) -
			R.pullKm *
				MATH.smoothstep({ edge0: -R.pullReachKm, edge1: 100, x: mainBand[r] })
	settle({ field: inlandKm, coverage: landCoverage })
	const large = LARGE_CORONAE.planLarge({
		mesh,
		seed,
		inlandKm,
		bandKm: mainBand,
	})
	LARGE_CORONAE.clearLand({ mesh, coronae: large, inlandKm })
	settle({ field: inlandKm, coverage: landCoverage })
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
	settle({
		field: inlandKm,
		coverage: landCoverage - islandArea / SPHERE,
	})
	for (let r = 0; r < n; r++) inlandKm[r] = Math.max(inlandKm[r], offshore[r])
	const rifts = [
		...mainRifts,
		...RIFTS.planFresh({ mesh, seed, inlandKm, rifts: mainRifts }),
	]
	const plannedKm = inlandKm.slice()
	RIFTS.cutCoasts({ mesh, seed, inlandKm: plannedKm, rifts })
	settle({ field: plannedKm, coverage: landCoverage })
	TEXTURE.roughenShore({
		mesh,
		seed,
		rough,
		shore: X.shore,
		held: (r) => MATH.ramp({ range: X.heldKm, x: mainBand[r] }),
		inlandKm,
	})
	settle({ field: inlandKm, coverage: landCoverage })
	for (const r of LAGOONS.smallSeas({
		mesh,
		least: 1,
		isWet: (region) => inlandKm[region] <= 0,
	}))
		inlandKm[r] = 1 - inlandKm[r]
	const gulfKm = RIFTS.cutCoasts({ mesh, seed, inlandKm, rifts })
	settle({ field: inlandKm, coverage: landCoverage })
	const bandKm = RIFTS.bandKm({ mesh, seed, rifts })
	const coronae = LARGE_CORONAE.planSmall({
		mesh,
		seed,
		inlandKm: plannedKm,
		bandKm,
		coronae: large,
	})
	const folds = FOLDS.plan({
		mesh,
		seed,
		inlandKm: plannedKm,
		islands,
		rifts,
	})
	const tall = maxElevKm / PLAIN.referenceMaxElevKm
	const raised = FOLDS.raise({
		mesh,
		folds,
		inlandKm,
		rough,
		grain: FOLDS.grainOf(seed),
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
				seabed: SQUISHY_CONFIG.seabed,
			}) -
				R.deepKm *
					MATH.ramp({ range: R.deepEdgeKm, x: bandKm[r] }) *
					MATH.ramp({ range: R.deepOffshoreKm, x: -inland }) +
				coat.seaKm({ r, outKm: -inland }),
		)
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
