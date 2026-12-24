import type { PlateFronts } from "@/model/geography/tectonics/plate-fronts/types"
import type { PlateMotion } from "@/model/geography/tectonics/plate-motion/types"
import { SIM_MESH } from "@/model/geography/tectonics/sim-mesh"
import { SYNTHETIC_PLATES } from "@/model/geography/tectonics/synthetic-plates"
import { TERRAIN_FEATURES } from "@/model/geography/tectonics/terrain-features"
import type {
	BoundaryInfo,
	TectonicPlate,
} from "@/model/geography/tectonics/types"
import { WORLD_SAMPLE } from "@/model/geography/tectonics/world-sample"
import type { StampedCrater } from "@/model/geography/terrain/craters/types"
import { HEIGHT_SCALE } from "@/model/geography/terrain/height-scale"
import { YOUNG_CRUST } from "@/model/geography/young/crust"
import { HIGHLANDS } from "@/model/geography/young/highlands"
import { IMPACTS } from "@/model/geography/young/impacts"
import { RIFT_BELT } from "@/model/geography/young/rift-belt"
import { YOUNG_VENTS } from "@/model/geography/young/vents"
import { YOUNG_CONFIG } from "@/model/geography/young/young-config"
import type { TectonicPathResult } from "@/model/pipelines/generate-world/types"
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
const DEFAULT_MAX_ELEVATION_M = 6000
const NO_FRONTS: PlateFronts = {
	edges: {
		count: 0,
		cellA: new Int32Array(0),
		cellB: new Int32Array(0),
		plateA: new Int32Array(0),
		plateB: new Int32Array(0),
		closingCmYr: new Float32Array(0),
		alongCmYr: new Float32Array(0),
		overA: new Uint8Array(0),
	},
	subduction: [],
	ridge: [],
	collision: [],
	rift: [],
	transform: [],
}

function scales(plan: YoungPlan) {
	return {
		maxElevKm: (plan.params.maxElevation ?? DEFAULT_MAX_ELEVATION_M) / 1000,
		maxDepthKm: UNITS.getMaxOceanDepthKm(),
	}
}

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
	return {
		simMesh,
		sample,
		motion,
		fronts: NO_FRONTS,
		simFronts: [],
		space,
		crust,
		belts: { footprint: new Uint8Array(crust.numCells), reports: [] },
		past: {
			events: [],
			terraneAge: new Map(),
			seamKm: new Float32Array(crust.numCells),
			cores: 0,
		},
		record: null,
		...volcanoes,
		volcano: null,
	}
}

function scar({
	plan,
	elevation,
	featureMask,
	dominantFeature,
	dominantMagnitude,
}: ScarYoungParams): StampedCrater[] {
	const { mesh, params, belt, inlandKm, basins, craters } = plan
	const scale = scales(plan)
	const heightKm = Float32Array.from(elevation, (elev) =>
		HEIGHT_SCALE.elevToHeightKm({ elev, ...scale }),
	)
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
	})
	const mark = ({
		region,
		feature,
		magnitude,
	}: {
		region: number
		feature: number
		magnitude: number
	}) => {
		featureMask[region] |= 1 << (feature - 1)
		if (magnitude <= dominantMagnitude[region]) return
		dominantMagnitude[region] = magnitude
		dominantFeature[region] = feature
	}
	for (let r = 0; r < mesh.numRegions; r++) {
		if (heightKm[r] !== eroded[r])
			elevation[r] = HEIGHT_SCALE.heightKmToElev({
				heightKm: heightKm[r],
				...scale,
			})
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
	coarse,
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
				coarseMesh: coarse.coarseMesh,
				coarsePlate: coarse.coarse_r_plate,
				coarsePlateIsOcean: coarse.coarsePlateIsOcean,
				seed,
				landCoverage: params.landCoverage,
				roughness: params.roughness,
				maxElevKm: (params.maxElevation ?? DEFAULT_MAX_ELEVATION_M) / 1000,
			}),
	})
	onProgress?.("distance-fields", 16)
	const belt = TIMING.measure({
		stage: "rift-belt",
		timings: pipelineTiming,
		fn: () => RIFT_BELT.build({ mesh, seed }),
	})
	onProgress?.("elevation", 26)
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
				}),
			}
		},
	})
	onProgress?.("peak-compression", 29)
	const plan: YoungPlan = { mesh, params, inlandKm, belt, basins, craters }
	const scale = scales(plan)
	const elevation = Float32Array.from(heightKm, (km) =>
		HEIGHT_SCALE.heightKmToElev({ heightKm: km, ...scale }),
	)
	const n = mesh.numRegions
	const featureMask = new Uint32Array(n)
	const dominantFeature = new Uint8Array(n)
	const dominantMagnitude = new Float32Array(n)
	const plate: TectonicPlate = {
		id: LID,
		isOcean: false,
		pole: belt.points[0].along,
		omega: 0,
		regions: new Set(),
		growthRate: 1,
		growthDir: [0, 0, 0],
		dirStrength: 0,
	}
	return {
		plates: [plate],
		plateAssignment: new Int32Array(n).fill(LID),
		elevation,
		terrainFeatures: { featureMask, dominantFeature, dominantMagnitude },
		boundary: riftBoundary({ plan, elevation }),
		distFields: SYNTHETIC_PLATES.computeSimpleDistanceFields({
			mesh,
			elevation,
			planetRadiusKm: params.planetRadiusKm,
		}),
		arcRun: undefined,
		quakeShare: YOUNG_CONFIG.rift.quakeShare,
		prepareTectonics: () => prepareTectonics(plan),
		scar: (surface) =>
			scar({
				plan,
				elevation: surface,
				featureMask,
				dominantFeature,
				dominantMagnitude,
			}),
		recordGeology: ({ present, land }) =>
			YOUNG_CRUST.record({ crust: present.crust, land }),
	}
}

export const YOUNG_WORLD = { run }
