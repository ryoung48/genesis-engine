import { STRAITS } from "@/model/geography/distributed/straits"
import { LAGOONS } from "@/model/geography/lid/lagoons"
import { WATERLINE } from "@/model/geography/lid/waterline"
import { RIDGE_ONLY_CRUST } from "@/model/geography/ridge-only/crust"
import { RIDGE_ONLY_GROUND } from "@/model/geography/ridge-only/ground"
import type { RidgeOnlyGround } from "@/model/geography/ridge-only/ground/types"
import { RIDGE_ONLY_CONFIG } from "@/model/geography/ridge-only/ridge-only-config"
import { SLUGGISH_PLATES } from "@/model/geography/sluggish-lid/plates"
import { TERRAIN_FEATURES } from "@/model/geography/tectonics/terrain-features"
import type { TectonicPathResult } from "@/model/pipelines/generate-world/types"
import { LID_WORLD } from "@/model/pipelines/lid-world"
import type { EdgeSetting } from "@/model/pipelines/lid-world/types"
import type {
	FeatureAtParams,
	RegionFeature,
	RunRidgeOnlyPathParams,
	ScarRidgeOnlyParams,
} from "@/model/pipelines/ridge-only-world/types"
import { TIMING } from "@/model/shared/timing"

const FEATURE = TERRAIN_FEATURES.genesisTerrainFeature
const Q = RIDGE_ONLY_CONFIG.stress
const M = RIDGE_ONLY_CONFIG.marks
const W = RIDGE_ONLY_CONFIG.waterline
const CONVERGING = 1
const SPREADING_APART = 2

function edgeSettings({ ridges, seams }: RidgeOnlyGround): EdgeSetting[] {
	return [
		...ridges.map((line) => ({
			line,
			type: SPREADING_APART,
			stress: Q.ridge,
			ashore: false,
		})),
		...seams.map((line) => ({
			line,
			type: CONVERGING,
			stress: Q.seam,
			ashore: true,
		})),
	]
}

function featureAt({
	ground: { riseKm, trailKm, liftKm, foldShare },
	region: r,
	land,
}: FeatureAtParams): RegionFeature | null {
	if (!land)
		return riseKm[r] > RIDGE_ONLY_CONFIG.rise.brimKm
			? { feature: FEATURE.MID_OCEAN_RIDGE, magnitude: M.ridge }
			: null
	if (trailKm[r] > M.least)
		return { feature: FEATURE.HOTSPOT_VOLCANO, magnitude: M.ridge }
	if (
		foldShare[r] > RIDGE_ONLY_CONFIG.folds.leastShare &&
		liftKm[r] > M.foldFromKm
	)
		return { feature: FEATURE.FOLD_RIDGES, magnitude: liftKm[r] }
	return liftKm[r] > M.plateauFromKm
		? { feature: FEATURE.PLATEAU_UPLIFT, magnitude: liftKm[r] }
		: null
}

function scar({
	mesh,
	params,
	ground,
	heightKm,
	mark,
}: ScarRidgeOnlyParams): void {
	LID_WORLD.restore({
		heightKm,
		groundKm: ground.heightKm,
		share: W.crispShare,
	})
	WATERLINE.level({ mesh, heightKm, landCoverage: params.landCoverage, ...W })
	LAGOONS.dry({ mesh, heightKm, dryKm: W.dryKm })
	if (params.landCoverage <= 0.5)
		STRAITS.open({
			mesh,
			level: heightKm,
			...RIDGE_ONLY_CONFIG.straits.height,
		})
	WATERLINE.silt({ mesh, heightKm })
	for (let region = 0; region < mesh.numRegions; region++) {
		const found = featureAt({ ground, region, land: heightKm[region] > 0 })
		if (found) mark({ region, ...found })
	}
}

function run({
	mesh,
	params,
	pipelineTiming,
	onProgress,
}: RunRidgeOnlyPathParams): TectonicPathResult {
	const ground = TIMING.measure({
		stage: "ridge-only-ground",
		timings: pipelineTiming,
		fn: () =>
			RIDGE_ONLY_GROUND.build({
				mesh,
				seed: params.seed,
				landCoverage: params.landCoverage,
				landDistribution: params.landDistribution,
				continentSizeVariety: params.continentSizeVariety,
				roughness: params.roughness,
				maxElevKm: LID_WORLD.heightRange(params).maxElevKm,
			}),
	})
	const edges = TIMING.measure({
		stage: "ridge-only-plates",
		timings: pipelineTiming,
		fn: () =>
			SLUGGISH_PLATES.build({
				mesh,
				edges: [...ground.ridges, ...ground.seams],
				inlandKm: ground.inlandKm,
			}),
	})
	onProgress?.("ridge-only-ground", 29)
	return {
		...LID_WORLD.path({
			mesh,
			params,
			heightKm: ground.heightKm,
			boundary: (elevation) =>
				LID_WORLD.edgeBoundary({
					mesh,
					elevation,
					settings: edgeSettings(ground),
					edgeKm: edges.edgeKm,
					inlandKm: ground.inlandKm,
					liftKm: ground.liftKm,
					reachKm: Q.reachKm,
					quiet: Q.quiet,
					ashoreFromKm: Q.seamFromKm,
				}),
			quakeShare: Q.quakeShare,
			prepareTectonics: () =>
				LID_WORLD.presentVented({
					mesh,
					params,
					vents: ground.vents,
					crustOf: ({ space, sample }) =>
						RIDGE_ONLY_CRUST.build({ space, sample, ground }),
				}),
			scar: (surface) => {
				scar({ mesh, params, ground, ...surface })
				return []
			},
			recordGeology: ({ present, land }) =>
				RIDGE_ONLY_CRUST.record({ crust: present.crust, land }),
		}),
		plates: edges.plates,
		plateAssignment: edges.plateOf,
	}
}

export const RIDGE_ONLY_WORLD = { run }
