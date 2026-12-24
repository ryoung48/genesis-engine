import type { PlateMotion } from "@/model/geography/tectonics/plate-motion/types"
import { SIM_MESH } from "@/model/geography/tectonics/sim-mesh"
import { SYNTHETIC_PLATES } from "@/model/geography/tectonics/synthetic-plates"
import { TERRAIN_FEATURES } from "@/model/geography/tectonics/terrain-features"
import type { BoundaryInfo } from "@/model/geography/tectonics/types"
import { WORLD_SAMPLE } from "@/model/geography/tectonics/world-sample"
import type { StampedCrater } from "@/model/geography/terrain/craters/types"
import { YOUNG_CRUST } from "@/model/geography/young/crust"
import { HIGHLANDS } from "@/model/geography/young/highlands"
import { IMPACTS } from "@/model/geography/young/impacts"
import { RIFT_BELT } from "@/model/geography/young/rift-belt"
import { RIFT_MOUTHS } from "@/model/geography/young/rift-mouths"
import { YOUNG_VENTS } from "@/model/geography/young/vents"
import { YOUNG_CONFIG } from "@/model/geography/young/young-config"
import type { TectonicPathResult } from "@/model/pipelines/generate-world/types"
import { LID_WORLD } from "@/model/pipelines/lid-world"
import { PRESENT_TECTONICS } from "@/model/pipelines/present-tectonics"
import type { PresentTectonics } from "@/model/pipelines/present-tectonics/types"
import type {
	RiftBoundaryParams,
	RunYoungPathParams,
	ScarYoungParams,
	YoungPlan,
} from "@/model/pipelines/young-world/types"
import { TIMING } from "@/model/shared/timing"
import { UNITS } from "@/model/shared/units"

const LID = 0
const FEATURE = TERRAIN_FEATURES.genesisTerrainFeature

function riftBoundary({ plan, elevation }: RiftBoundaryParams): BoundaryInfo {
	const { mesh, belt } = plan
	const boundary = SYNTHETIC_PLATES.buildDummyBoundary({ mesh, elevation })
	const edgeKm = UNITS.meanEdgeLengthKm({
		mesh,
		planetRadiusKm: YOUNG_CONFIG.referenceRadiusKm,
	})
	for (let r = 0; r < mesh.numRegions; r++) {
		if (Math.abs(belt.acrossKm[r]) > 0.6 * edgeKm) continue
		if (belt.strength[r] < YOUNG_CONFIG.rift.stressShare) continue
		boundary.r_boundaryType[r] = 2
		boundary.r_stress[r] = belt.strength[r]
		if (elevation[r] > 0) continue
		boundary.r_hasOcean[r] = 1
		boundary.r_bothOcean[r] = 1
	}
	return boundary
}

function prepareTectonics(plan: YoungPlan): PresentTectonics {
	const { mesh, params, inlandKm, belt, basins, craters } = plan
	const simMesh = SIM_MESH.get()
	const space = SIM_MESH.space(params.planetRadiusKm)
	const sample = WORLD_SAMPLE.build({ simMesh, mesh })
	const crust = YOUNG_CRUST.build({
		space,
		sample,
		inlandKm,
		belt,
		basins,
		craters,
	})
	const motion: PlateMotion = {
		plates: {
			cellPlate: new Int32Array(mesh.numRegions).fill(LID),
			vec: new Map([[LID, { pole: belt.points[0].along, omega: 1 }]]),
			isOcean: new Set(),
			density: new Map(),
		},
		cmYrPerUnit: YOUNG_CONFIG.volcano.lidCmYr,
	}
	const volcanoes = PRESENT_TECTONICS.placeVolcanoes({
		space,
		crust,
		motion,
		seed: params.seed,
		seaAgeMyr: new Float32Array(crust.numCells),
		numRegions: mesh.numRegions,
		leadingSites: () =>
			YOUNG_VENTS.sites({ space, seed: params.seed, belt, basins }),
	})
	YOUNG_CRUST.calmPlumes({ crust })
	return LID_WORLD.present({
		simMesh,
		sample,
		space,
		crust,
		motion,
		volcanoes,
	})
}

function scar({ plan, heightKm, mark }: ScarYoungParams): StampedCrater[] {
	const { mesh, params, belt, inlandKm, basins, craters } = plan
	const eroded = heightKm.slice()
	const raised = RIFT_BELT.raise({ mesh, belt, seed: params.seed, heightKm })
	const before = heightKm.slice()
	const stamped = IMPACTS.stamp({
		mesh,
		planetRadiusKm: params.planetRadiusKm,
		seed: params.seed,
		heightKm,
		basins,
		craters,
		shape: YOUNG_CONFIG.craters.shape,
	})
	RIFT_MOUTHS.open({
		mesh,
		belt,
		raised,
		seed: params.seed,
		eroded,
		cratered: stamped.mark,
		heightKm,
	})
	for (let r = 0; r < mesh.numRegions; r++) {
		if (inlandKm[r] > YOUNG_CONFIG.crust.highlandFromKm)
			mark({
				region: r,
				feature: FEATURE.ANORTHOSITE_HIGHLAND,
				magnitude: YOUNG_CONFIG.featureFloor,
			})
		if (raised.ridge[r] || raised.valley[r])
			mark({
				region: r,
				feature: raised.valley[r]
					? FEATURE.RIFT_VALLEY
					: FEATURE.EXPANSION_RIDGE,
				magnitude: Math.abs(before[r] - eroded[r]),
			})
		if (stamped.mark[r])
			mark({
				region: r,
				feature: FEATURE.IMPACT_CRATER,
				magnitude: Math.abs(heightKm[r] - before[r]),
			})
	}
	return stamped.craters
}

function run({
	mesh,
	params,
	pipelineTiming,
	onProgress,
}: RunYoungPathParams): TectonicPathResult {
	const { seed } = params
	const { inlandKm, heightKm } = TIMING.measure({
		stage: "highlands",
		timings: pipelineTiming,
		fn: () =>
			HIGHLANDS.build({
				mesh,
				seed,
				landCoverage: params.landCoverage,
				landDistribution: params.landDistribution,
				continentSizeVariety: params.continentSizeVariety,
				roughness: params.roughness,
				maxElevKm: LID_WORLD.heightRange(params).maxElevKm,
			}),
	})
	onProgress?.("highlands", 16)
	const belt = TIMING.measure({
		stage: "rift-belt",
		timings: pipelineTiming,
		fn: () => RIFT_BELT.build({ mesh, seed }),
	})
	onProgress?.("rift-belt", 26)
	const { basins, craters } = TIMING.measure({
		stage: "impact-plan",
		timings: pipelineTiming,
		fn: () => {
			const planned = IMPACTS.planBasins({ mesh, seed, inlandKm, belt })
			return {
				basins: planned,
				craters: IMPACTS.planCraters({
					mesh,
					seed,
					inlandKm,
					basins: planned,
					rain: YOUNG_CONFIG.rain,
				}),
			}
		},
	})
	onProgress?.("impact-plan", 29)
	const plan: YoungPlan = { mesh, params, inlandKm, belt, basins, craters }
	return LID_WORLD.path({
		mesh,
		params,
		heightKm,
		boundary: (elevation) => riftBoundary({ plan, elevation }),
		quakeShare: YOUNG_CONFIG.rift.quakeShare,
		prepareTectonics: () => prepareTectonics(plan),
		scar: (surface) => scar({ plan, ...surface }),
		recordGeology: ({ present, land }) =>
			YOUNG_CRUST.record({ crust: present.crust, land }),
	})
}

export const YOUNG_WORLD = { run }
