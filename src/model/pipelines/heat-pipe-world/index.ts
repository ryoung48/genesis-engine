import { STRAITS } from "@/model/geography/distributed/straits"
import { HEAT_PIPE_CRUST } from "@/model/geography/heat-pipe/crust"
import { HEAT_PIPE_GROUND } from "@/model/geography/heat-pipe/ground"
import { HEAT_PIPE_CONFIG } from "@/model/geography/heat-pipe/heat-pipe-config"
import { LAVA_LAKES } from "@/model/geography/heat-pipe/lava-lakes"
import { LAGOONS } from "@/model/geography/lid/lagoons"
import { WATERLINE } from "@/model/geography/lid/waterline"
import { TRACKS } from "@/model/geography/squishy-lid/tracks"
import { SIM_MESH } from "@/model/geography/tectonics/sim-mesh"
import { TERRAIN_FEATURES } from "@/model/geography/tectonics/terrain-features"
import { WORLD_SAMPLE } from "@/model/geography/tectonics/world-sample"
import type { VolcanoSite } from "@/model/geography/terrain/volcano-edifices/types"
import type { TectonicPathResult } from "@/model/pipelines/generate-world/types"
import type {
	HeatPipePlan,
	HeatPipeSitesParams,
	RunHeatPipePathParams,
	ScarHeatPipeParams,
} from "@/model/pipelines/heat-pipe-world/types"
import { LID_WORLD } from "@/model/pipelines/lid-world"
import { PRESENT_TECTONICS } from "@/model/pipelines/present-tectonics"
import type { PresentTectonics } from "@/model/pipelines/present-tectonics/types"
import { MATH } from "@/model/shared/math/core"
import { RNG } from "@/model/shared/random/rng"
import { TIMING } from "@/model/shared/timing"

const FEATURE = TERRAIN_FEATURES.genesisTerrainFeature
const Q = HEAT_PIPE_CONFIG.stress
const M = HEAT_PIPE_CONFIG.marks
const W = HEAT_PIPE_CONFIG.waterline
const SITE_SALT = 0xf701
const CONVERGING = 1
const SITE_KIND = {
	landHotspot: "landHotspot",
	hotspot: "hotspot",
	drowned: "hotspot",
	lake: "rift",
} as const

function sites({ space, seed, vents }: HeatPipeSitesParams): VolcanoSite[] {
	const rng = RNG.makeRng((seed ^ SITE_SALT) >>> 0)
	return vents.map(({ at: [x, y, z], kind }): VolcanoSite => {
		const { heightKm, radiusKm } = HEAT_PIPE_CONFIG.cones[kind]
		return {
			cell: space.nearest({ x, y, z }),
			kind: SITE_KIND[kind],
			heightKm: MATH.within({ range: heightKm, at: rng() }),
			radiusKm: MATH.within({ range: radiusKm, at: rng() }),
			ageMyr: 0,
			strike: null,
			floorKm: null,
			active: true,
			supervolcano: false,
		}
	})
}

function prepareTectonics({
	mesh,
	params,
	ground,
}: HeatPipePlan): PresentTectonics {
	const { seed } = params
	const simMesh = SIM_MESH.get()
	const space = SIM_MESH.space(params.planetRadiusKm)
	const sample = WORLD_SAMPLE.build({ simMesh, mesh })
	const crust = HEAT_PIPE_CRUST.build({ space, seed, sample, ground })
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
			sites: sites({ space, seed, vents: ground.vents }),
		}),
	})
}

function scar({
	mesh,
	params,
	ground,
	heightKm,
	mark,
}: ScarHeatPipeParams): void {
	LID_WORLD.restore({
		heightKm,
		groundKm: ground.heightKm,
		share: W.crispShare,
	})
	WATERLINE.level({ mesh, heightKm, landCoverage: params.landCoverage, ...W })
	if (params.landCoverage <= 0.5) {
		LAGOONS.dry({ mesh, heightKm, dryKm: W.dryKm })
		STRAITS.open({ mesh, level: heightKm, ...HEAT_PIPE_CONFIG.straits })
	}
	LAVA_LAKES.pool({ heightKm, ...ground.lava, lakes: ground.lakes })
	WATERLINE.silt({ mesh, heightKm })
	for (let region = 0; region < mesh.numRegions; region++) {
		if (heightKm[region] <= 0) continue
		if (ground.lava.lakeOf[region] >= 0)
			mark({ region, feature: FEATURE.LAVA_LAKE, magnitude: M.lake })
		if (ground.ridgeKm[region] > M.ridgeFromKm)
			mark({
				region,
				feature: FEATURE.FOLD_RIDGES,
				magnitude: ground.ridgeKm[region],
			})
		if (ground.domeKm[region] > HEAT_PIPE_CONFIG.shields.highlandFromKm)
			mark({
				region,
				feature: FEATURE.VOLCANIC_HIGHLAND,
				magnitude: ground.domeKm[region],
			})
	}
}

function run({
	mesh,
	params,
	pipelineTiming,
	onProgress,
}: RunHeatPipePathParams): TectonicPathResult {
	const ground = TIMING.measure({
		stage: "heat-pipe-ground",
		timings: pipelineTiming,
		fn: () =>
			HEAT_PIPE_GROUND.build({
				mesh,
				seed: params.seed,
				landCoverage: params.landCoverage,
				landDistribution: params.landDistribution,
				continentSizeVariety: params.continentSizeVariety,
				roughness: params.roughness,
				maxElevKm: LID_WORLD.heightRange(params).maxElevKm,
			}),
	})
	onProgress?.("heat-pipe-ground", 29)
	return LID_WORLD.path({
		mesh,
		params,
		heightKm: ground.heightKm,
		boundary: (elevation) =>
			LID_WORLD.edgeBoundary({
				mesh,
				elevation,
				settings: ground.belts.map((track) => ({
					line: {
						track,
						...TRACKS.frame({ mesh, track, reachKm: Q.reachKm }),
					},
					type: CONVERGING,
					stress: Q.ridge,
					ashore: true,
				})),
				edgeKm: new Float64Array(mesh.numRegions).fill(Infinity),
				inlandKm: ground.inlandKm,
				liftKm: ground.ridgeKm,
				reachKm: Q.reachKm,
				quiet: 0,
				ashoreFromKm: Q.ridgeFromKm,
			}),
		quakeShare: Q.quakeShare,
		prepareTectonics: () => prepareTectonics({ mesh, params, ground }),
		scar: (surface) => {
			scar({ mesh, params, ground, ...surface })
			return []
		},
		recordGeology: HEAT_PIPE_CRUST.record,
	})
}

export const HEAT_PIPE_WORLD = { run }
