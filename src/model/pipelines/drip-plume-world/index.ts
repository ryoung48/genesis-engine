import { CORONAE } from "@/model/geography/drip-plume/coronae"
import { DRIP_PLUME_CRUST } from "@/model/geography/drip-plume/crust"
import { DRIP_PLUME_CONFIG } from "@/model/geography/drip-plume/drip-plume-config"
import { UPLANDS } from "@/model/geography/drip-plume/uplands"
import { DRIP_PLUME_VENTS } from "@/model/geography/drip-plume/vents"
import { LAGOONS } from "@/model/geography/lid/lagoons"
import { WATERLINE } from "@/model/geography/lid/waterline"
import { SIM_MESH } from "@/model/geography/tectonics/sim-mesh"
import { SYNTHETIC_PLATES } from "@/model/geography/tectonics/synthetic-plates"
import { TERRAIN_FEATURES } from "@/model/geography/tectonics/terrain-features"
import { WORLD_SAMPLE } from "@/model/geography/tectonics/world-sample"
import type { StampedCrater } from "@/model/geography/terrain/craters/types"
import { IMPACTS } from "@/model/geography/young/impacts"
import { YOUNG_CONFIG } from "@/model/geography/young/young-config"
import type {
	DripPlumePlan,
	RunDripPlumePathParams,
	ScarDripPlumeParams,
} from "@/model/pipelines/drip-plume-world/types"
import type { TectonicPathResult } from "@/model/pipelines/generate-world/types"
import { LID_WORLD } from "@/model/pipelines/lid-world"
import { PRESENT_TECTONICS } from "@/model/pipelines/present-tectonics"
import type { PresentTectonics } from "@/model/pipelines/present-tectonics/types"
import { TIMING } from "@/model/shared/timing"

const FEATURE = TERRAIN_FEATURES.genesisTerrainFeature
const IMPACT_SALT = 0x3d51

function prepareTectonics({
	mesh,
	params,
	uplands,
	coronae,
}: DripPlumePlan): PresentTectonics {
	const { seed } = params
	const simMesh = SIM_MESH.get()
	const space = SIM_MESH.space(params.planetRadiusKm)
	const sample = WORLD_SAMPLE.build({ simMesh, mesh })
	const crust = DRIP_PLUME_CRUST.build({ space, seed, sample, uplands })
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
			...DRIP_PLUME_VENTS.build({
				space,
				crust,
				seed,
				domes: uplands.domes,
				coronae,
			}),
		}),
	})
}

function scar({ plan, heightKm, mark }: ScarDripPlumeParams): StampedCrater[] {
	const { mesh, params, uplands, coronae, craters } = plan
	LID_WORLD.restore({
		heightKm,
		groundKm: uplands.heightKm,
		share: DRIP_PLUME_CONFIG.texture.crispShare,
	})
	LAGOONS.dry({
		mesh,
		heightKm,
		dryKm: DRIP_PLUME_CONFIG.texture.dryKm,
	})
	WATERLINE.silt({ mesh, heightKm })
	const eroded = heightKm.slice()
	const ringed = CORONAE.raise({ mesh, seed: params.seed, heightKm, coronae })
	const before = heightKm.slice()
	const stamped = IMPACTS.stamp({
		mesh,
		planetRadiusKm: params.planetRadiusKm,
		seed: params.seed,
		heightKm,
		basins: [],
		craters,
		shape: YOUNG_CONFIG.craters.shape,
	})
	WATERLINE.siltOutside({
		mesh,
		heightKm,
		isKept: (r) => stamped.mark[r] + ringed[r] > 0,
	})
	for (let region = 0; region < mesh.numRegions; region++) {
		if (uplands.liftKm[region] > DRIP_PLUME_CONFIG.domes.highlandFromKm)
			mark({
				region,
				feature: FEATURE.VOLCANIC_HIGHLAND,
				magnitude: uplands.liftKm[region],
			})
		if (ringed[region])
			mark({
				region,
				feature: FEATURE.CORONA,
				magnitude: Math.abs(before[region] - eroded[region]),
			})
		if (stamped.mark[region])
			mark({
				region,
				feature: FEATURE.IMPACT_CRATER,
				magnitude: Math.abs(heightKm[region] - before[region]),
			})
	}
	return stamped.craters
}

function run({
	mesh,
	params,
	pipelineTiming,
	onProgress,
}: RunDripPlumePathParams): TectonicPathResult {
	const { seed } = params
	const uplands = TIMING.measure({
		stage: "uplands",
		timings: pipelineTiming,
		fn: () =>
			UPLANDS.build({
				mesh,
				seed,
				landCoverage: params.landCoverage,
				landDistribution: params.landDistribution,
				continentSizeVariety: params.continentSizeVariety,
				roughness: params.roughness,
				maxElevKm: LID_WORLD.heightRange(params).maxElevKm,
			}),
	})
	onProgress?.("uplands", 22)
	const { inlandKm, domes } = uplands
	const plan = TIMING.measure({
		stage: "impact-plan",
		timings: pipelineTiming,
		fn: () => ({
			mesh,
			params,
			uplands,
			coronae: CORONAE.plan({ mesh, seed, inlandKm, domes }),
			craters: IMPACTS.planCraters({
				mesh,
				seed: seed ^ IMPACT_SALT,
				inlandKm,
				basins: [],
				rain: DRIP_PLUME_CONFIG.rain,
			}),
		}),
	})
	onProgress?.("impact-plan", 29)
	return LID_WORLD.path({
		mesh,
		params,
		heightKm: uplands.heightKm,
		boundary: (elevation) =>
			SYNTHETIC_PLATES.buildDummyBoundary({ mesh, elevation }),
		quakeShare: 0,
		prepareTectonics: () => prepareTectonics(plan),
		scar: (surface) => scar({ plan, ...surface }),
		recordGeology: ({ present, land }) =>
			DRIP_PLUME_CRUST.record({ crust: present.crust, land }),
	})
}

export const DRIP_PLUME_WORLD = { run }
