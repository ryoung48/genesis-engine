import { DISTRIBUTED_CRUST } from "@/model/geography/distributed/crust"
import { DISTRIBUTED_CONFIG } from "@/model/geography/distributed/distributed-config"
import { DISTRIBUTED_GROUND } from "@/model/geography/distributed/ground"
import type { DistributedGround } from "@/model/geography/distributed/ground/types"
import { DISTRIBUTED_PLATES } from "@/model/geography/distributed/plates"
import { STRAITS } from "@/model/geography/distributed/straits"
import { LAGOONS } from "@/model/geography/episodic-lid/lagoons"
import { WATERLINE } from "@/model/geography/lid/waterline"
import { TERRAIN_FEATURES } from "@/model/geography/tectonics/terrain-features"
import { INLETS } from "@/model/geography/terrain/sea-level/inlets"
import type {
	FeatureAtParams,
	RegionFeature,
	RunDistributedPathParams,
	ScarDistributedParams,
} from "@/model/pipelines/distributed-world/types"
import type { TectonicPathResult } from "@/model/pipelines/generate-world/types"
import { LID_WORLD } from "@/model/pipelines/lid-world"
import type { EdgeSetting } from "@/model/pipelines/lid-world/types"
import { TIMING } from "@/model/shared/timing"

const FEATURE = TERRAIN_FEATURES.genesisTerrainFeature
const Q = DISTRIBUTED_CONFIG.stress
const M = DISTRIBUTED_CONFIG.marks
const W = DISTRIBUTED_CONFIG.waterline
const CONVERGING = 1
const SPREADING_APART = 2

function edgeSettings({
	pieces,
	quiet,
	buried,
}: DistributedGround): EdgeSetting[] {
	return [
		...pieces.map((line) => ({
			line,
			type: CONVERGING,
			stress: Q.slab,
			ashore: false,
		})),
		...quiet.map((line) => ({
			line,
			type: SPREADING_APART,
			stress: Q.quiet,
			ashore: false,
		})),
		...buried.map((line) => ({
			line,
			type: CONVERGING,
			stress: Q.buried,
			ashore: true,
		})),
	]
}

function featureAt({
	ground,
	region: r,
	heightKm,
}: FeatureAtParams): RegionFeature | null {
	const { trenchKm, arcKm, swellKm, liftKm, ranges, rangeOf, stretched } =
		ground
	if (heightKm <= 0) {
		if (trenchKm[r] > M.trenchFromKm)
			return { feature: FEATURE.TRENCH, magnitude: trenchKm[r] }
		if (swellKm[r] > M.swell)
			return { feature: FEATURE.HOTSPOT_VOLCANO, magnitude: M.swell }
		return stretched[r] && heightKm > -M.riftDepthKm
			? { feature: FEATURE.RIFT_VALLEY, magnitude: M.rift }
			: null
	}
	if (arcKm[r] > 0)
		return { feature: FEATURE.ISLAND_ARC, magnitude: M.least + arcKm[r] }
	if (swellKm[r] > 0)
		return { feature: FEATURE.VOLCANIC_HIGHLAND, magnitude: M.swell }
	const range = ranges[rangeOf[r]]
	return range && liftKm[r] > M.raisedFromKm
		? {
				feature: range.coastal ? FEATURE.VOLCANIC_ARC : FEATURE.FOLD_RIDGES,
				magnitude: liftKm[r],
			}
		: null
}

function scar({
	mesh,
	params,
	ground,
	heightKm,
	mark,
}: ScarDistributedParams): void {
	for (let r = 0; r < mesh.numRegions; r++)
		heightKm[r] += W.crispShare * (ground.heightKm[r] - heightKm[r])
	WATERLINE.level({ mesh, heightKm, landCoverage: params.landCoverage, ...W })
	for (const region of LAGOONS.smallSeas({
		mesh,
		least: INLETS.maxPocketRegions(
			Uint8Array.from(heightKm, (km) => (km > 0 ? 1 : 0)),
		),
		isWet: (region) => heightKm[region] <= 0,
	}))
		heightKm[region] = W.dryKm
	if (params.landCoverage <= 0.5)
		STRAITS.open({
			mesh,
			level: heightKm,
			...DISTRIBUTED_CONFIG.straits.height,
		})
	WATERLINE.silt({ mesh, heightKm })
	for (let region = 0; region < mesh.numRegions; region++) {
		const found = featureAt({ ground, region, heightKm: heightKm[region] })
		if (found) mark({ region, ...found })
	}
}

function run({
	mesh,
	params,
	pipelineTiming,
	onProgress,
}: RunDistributedPathParams): TectonicPathResult {
	const ground = TIMING.measure({
		stage: "distributed-ground",
		timings: pipelineTiming,
		fn: () =>
			DISTRIBUTED_GROUND.build({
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
		stage: "distributed-plates",
		timings: pipelineTiming,
		fn: () => DISTRIBUTED_PLATES.build({ mesh, ...ground }),
	})
	onProgress?.("distributed-ground", 29)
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
					quiet: Q.slide,
					ashoreFromKm: Q.buriedFromKm,
				}),
			quakeShare: Q.quakeShare,
			prepareTectonics: () =>
				LID_WORLD.presentVented({
					mesh,
					params,
					vents: ground.vents,
					crustOf: (at) =>
						DISTRIBUTED_CRUST.build({
							...at,
							ground,
							shape: DISTRIBUTED_CONFIG.crust,
						}),
				}),
			scar: (surface) => {
				scar({ mesh, params, ground, ...surface })
				return []
			},
			recordGeology: ({ present, land }) =>
				DISTRIBUTED_CRUST.record({
					crust: present.crust,
					land,
					shape: DISTRIBUTED_CONFIG.crust,
				}),
		}),
		plates: edges.plates,
		plateAssignment: edges.plateOf,
	}
}

export const DISTRIBUTED_WORLD = { run }
