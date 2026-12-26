import { WATERLINE } from "@/model/geography/lid/waterline"
import { LARGE_CORONAE } from "@/model/geography/squishy-lid/coronae"
import { SQUISHY_CRUST } from "@/model/geography/squishy-lid/crust"
import { FOLDS } from "@/model/geography/squishy-lid/folds"
import { SQUISHY_GROUND } from "@/model/geography/squishy-lid/ground"
import { RIFTS } from "@/model/geography/squishy-lid/rifts"
import { SQUISHY_CONFIG } from "@/model/geography/squishy-lid/squishy-config"
import { SQUISHY_VENTS } from "@/model/geography/squishy-lid/vents"
import { SIM_MESH } from "@/model/geography/tectonics/sim-mesh"
import { TERRAIN_FEATURES } from "@/model/geography/tectonics/terrain-features"
import { WORLD_SAMPLE } from "@/model/geography/tectonics/world-sample"
import type { TectonicPathResult } from "@/model/pipelines/generate-world/types"
import { LID_WORLD } from "@/model/pipelines/lid-world"
import { PRESENT_TECTONICS } from "@/model/pipelines/present-tectonics"
import type { PresentTectonics } from "@/model/pipelines/present-tectonics/types"
import type {
	RunSquishyLidPathParams,
	ScarSquishyLidParams,
	SquishyLidPlan,
} from "@/model/pipelines/squishy-lid-world/types"
import { TIMING } from "@/model/shared/timing"

const FEATURE = TERRAIN_FEATURES.genesisTerrainFeature

function prepareTectonics({
	mesh,
	params,
	ground,
}: SquishyLidPlan): PresentTectonics {
	const { seed } = params
	const simMesh = SIM_MESH.get()
	const space = SIM_MESH.space(params.planetRadiusKm)
	const sample = WORLD_SAMPLE.build({ simMesh, mesh })
	const crust = SQUISHY_CRUST.build({ space, seed, sample, ground })
	return LID_WORLD.present({
		simMesh,
		sample,
		space,
		crust,
		motion: LID_WORLD.stillLid(mesh.numRegions),
		volcanoes: PRESENT_TECTONICS.raiseVolcanoes({
			space,
			crust,
			seed,
			numRegions: mesh.numRegions,
			plumes: { plumes: [] },
			sites: SQUISHY_VENTS.sites({ space, seed, ground }),
		}),
	})
}

function scar({ plan, heightKm, mark }: ScarSquishyLidParams): void {
	const { mesh, params, ground } = plan
	const { inlandKm, rifts, coronae, gulfKm, liftKm, foldOf, folds } = ground
	const { seed } = params
	const eroded = heightKm.slice()
	FOLDS.sharpen({ heightKm, groundKm: ground.heightKm, liftKm })
	const ringed = LARGE_CORONAE.raise({ mesh, seed, heightKm, coronae })
	const ringedKm = heightKm.slice()
	const rifted = RIFTS.cutGrabens({ mesh, seed, inlandKm, heightKm, rifts })
	const riftedKm = heightKm.slice()
	const touched = rifted.map((cut, r) => (cut || gulfKm[r] < 0 ? 1 : 0))
	for (let r = 0; r < mesh.numRegions; r++)
		if (gulfKm[r] < 0) heightKm[r] = Math.min(heightKm[r], gulfKm[r])
	const { narrowShare, dryKm } = SQUISHY_CONFIG.waterline
	WATERLINE.settle({
		mesh,
		heightKm,
		landCoverage: params.landCoverage,
		touched,
		narrowShare,
		dryKm,
	})
	WATERLINE.drain({ mesh, heightKm, touched, dryKm })
	WATERLINE.silt({ mesh, heightKm })
	for (let region = 0; region < mesh.numRegions; region++) {
		if (liftKm[region] > SQUISHY_CONFIG.fold.highlandFromKm)
			mark({
				region,
				feature:
					foldOf[region] >= 0 && folds[foldOf[region]].plateau
						? FEATURE.PLATEAU_UPLIFT
						: FEATURE.VOLCANIC_HIGHLAND,
				magnitude: liftKm[region],
			})
		if (ringed[region])
			mark({
				region,
				feature: FEATURE.CORONA,
				magnitude: Math.abs(ringedKm[region] - eroded[region]),
			})
		if (rifted[region] || gulfKm[region] < 0)
			mark({
				region,
				feature: FEATURE.RIFT_VALLEY,
				magnitude: 0.05 + Math.abs(riftedKm[region] - ringedKm[region]),
			})
	}
}

function run({
	mesh,
	params,
	pipelineTiming,
	onProgress,
}: RunSquishyLidPathParams): TectonicPathResult {
	const ground = TIMING.measure({
		stage: "squishy-ground",
		timings: pipelineTiming,
		fn: () =>
			SQUISHY_GROUND.build({
				mesh,
				seed: params.seed,
				landCoverage: params.landCoverage,
				landDistribution: params.landDistribution,
				continentSizeVariety: params.continentSizeVariety,
				roughness: params.roughness,
				maxElevKm: LID_WORLD.heightRange(params).maxElevKm,
			}),
	})
	onProgress?.("squishy-ground", 29)
	const plan = { mesh, params, ground }
	return LID_WORLD.path({
		mesh,
		params,
		heightKm: ground.heightKm,
		boundary: (elevation) =>
			LID_WORLD.riftBoundary({
				mesh,
				elevation,
				stress: RIFTS.stress({ mesh, rifts: ground.rifts }),
			}),
		quakeShare: SQUISHY_CONFIG.stress.quakeShare,
		prepareTectonics: () => prepareTectonics(plan),
		scar: (surface) => {
			scar({ plan, ...surface })
			return []
		},
		recordGeology: ({ present, land }) =>
			SQUISHY_CRUST.record({ crust: present.crust, land }),
	})
}

export const SQUISHY_LID_WORLD = { run }
