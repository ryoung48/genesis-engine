import { DEFORMABLE_CRUST } from "@/model/geography/deformable-lid/crust"
import { DEFORMABLE_CONFIG } from "@/model/geography/deformable-lid/deformable-config"
import { DEFORMABLE_GROUND } from "@/model/geography/deformable-lid/ground"
import { DEFORMABLE_VENTS } from "@/model/geography/deformable-lid/vents"
import { WATERLINE } from "@/model/geography/lid/waterline"
import { SIM_MESH } from "@/model/geography/tectonics/sim-mesh"
import { SYNTHETIC_PLATES } from "@/model/geography/tectonics/synthetic-plates"
import { TERRAIN_FEATURES } from "@/model/geography/tectonics/terrain-features"
import type { BoundaryInfo } from "@/model/geography/tectonics/types"
import { WORLD_SAMPLE } from "@/model/geography/tectonics/world-sample"
import type {
	DeformableLidPlan,
	FoldBoundaryParams,
	RunDeformableLidPathParams,
	ScarDeformableLidParams,
} from "@/model/pipelines/deformable-lid-world/types"
import type { TectonicPathResult } from "@/model/pipelines/generate-world/types"
import { LID_WORLD } from "@/model/pipelines/lid-world"
import { PRESENT_TECTONICS } from "@/model/pipelines/present-tectonics"
import type { PresentTectonics } from "@/model/pipelines/present-tectonics/types"
import { MATH } from "@/model/shared/math/core"
import { TIMING } from "@/model/shared/timing"

const FEATURE = TERRAIN_FEATURES.genesisTerrainFeature
const W = DEFORMABLE_CONFIG.waterline
const Q = DEFORMABLE_CONFIG.stress
const SQUEEZED = 1

function prepareTectonics({
	mesh,
	params,
	ground,
}: DeformableLidPlan): PresentTectonics {
	const { seed } = params
	const simMesh = SIM_MESH.get()
	const space = SIM_MESH.space(params.planetRadiusKm)
	const sample = WORLD_SAMPLE.build({ simMesh, mesh })
	const crust = DEFORMABLE_CRUST.build({ space, seed, sample, ground })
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
			sites: DEFORMABLE_VENTS.sites({ space, seed, vents: ground.vents }),
		}),
	})
}

function foldBoundary({
	plan: { mesh, ground },
	elevation,
}: FoldBoundaryParams): BoundaryInfo {
	const boundary = SYNTHETIC_PLATES.buildDummyBoundary({ mesh, elevation })
	for (let r = 0; r < mesh.numRegions; r++) {
		if (elevation[r] <= 0 || ground.crest[r] < Q.fromCrest) continue
		boundary.r_boundaryType[r] = SQUEEZED
		boundary.r_stress[r] = ground.crest[r]
	}
	return boundary
}

function scar({ plan, heightKm, mark }: ScarDeformableLidParams): void {
	const { mesh, params, ground } = plan
	const { inlandKm, crest, rings } = ground
	for (let r = 0; r < mesh.numRegions; r++)
		heightKm[r] += W.crispShare * (ground.heightKm[r] - heightKm[r])
	WATERLINE.level({ mesh, heightKm, landCoverage: params.landCoverage, ...W })
	for (let region = 0; region < mesh.numRegions; region++) {
		if (inlandKm[region] > 0 && heightKm[region] > 0)
			mark({
				region,
				feature: FEATURE.FOLD_RIDGES,
				magnitude: 0.05 + crest[region],
			})
		else if (rings.t[region] < DEFORMABLE_CONFIG.rings.markWithin)
			mark({
				region,
				feature: FEATURE.CORONA,
				magnitude: MATH.clamp01(0.1 + Math.abs(ground.heightKm[region])),
			})
	}
}

function run({
	mesh,
	params,
	pipelineTiming,
	onProgress,
}: RunDeformableLidPathParams): TectonicPathResult {
	const ground = TIMING.measure({
		stage: "deformable-ground",
		timings: pipelineTiming,
		fn: () =>
			DEFORMABLE_GROUND.build({
				mesh,
				seed: params.seed,
				landCoverage: params.landCoverage,
				landDistribution: params.landDistribution,
				continentSizeVariety: params.continentSizeVariety,
				roughness: params.roughness,
				maxElevKm: LID_WORLD.heightRange(params).maxElevKm,
			}),
	})
	onProgress?.("deformable-ground", 29)
	const plan = { mesh, params, ground }
	return LID_WORLD.path({
		mesh,
		params,
		heightKm: ground.heightKm,
		boundary: (elevation) => foldBoundary({ plan, elevation }),
		quakeShare: Q.quakeShare,
		prepareTectonics: () => prepareTectonics(plan),
		scar: (surface) => {
			scar({ plan, ...surface })
			return []
		},
		recordGeology: ({ present, land }) =>
			DEFORMABLE_CRUST.record({ crust: present.crust, land }),
	})
}

export const DEFORMABLE_LID_WORLD = { run }
