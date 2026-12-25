import { DISTRIBUTED_CRUST } from "@/model/geography/distributed/crust"
import { STRAITS } from "@/model/geography/distributed/straits"
import { EARLY_CRUST } from "@/model/geography/early-plates/crust"
import { EARLY_CONFIG } from "@/model/geography/early-plates/early-config"
import { EARLY_GROUND } from "@/model/geography/early-plates/ground"
import type { EarlyGround } from "@/model/geography/early-plates/ground/types"
import { LAGOONS } from "@/model/geography/episodic-lid/lagoons"
import { WATERLINE } from "@/model/geography/lid/waterline"
import { SLUGGISH_PLATES } from "@/model/geography/sluggish-lid/plates"
import { TERRAIN_FEATURES } from "@/model/geography/tectonics/terrain-features"
import { INLETS } from "@/model/geography/terrain/sea-level/inlets"
import type {
	FeatureAtParams,
	RegionFeature,
	RunEarlyPlatesPathParams,
	ScarEarlyPlatesParams,
} from "@/model/pipelines/early-plates-world/types"
import type { TectonicPathResult } from "@/model/pipelines/generate-world/types"
import { LID_WORLD } from "@/model/pipelines/lid-world"
import type { EdgeSetting } from "@/model/pipelines/lid-world/types"
import { TIMING } from "@/model/shared/timing"

const FEATURE = TERRAIN_FEATURES.genesisTerrainFeature
const Q = EARLY_CONFIG.stress
const M = EARLY_CONFIG.marks
const W = EARLY_CONFIG.waterline
const CONVERGING = 1
const SPREADING_APART = 2

function edgeSettings({
	pieces,
	ridges,
	collisions,
}: EarlyGround): EdgeSetting[] {
	return [
		...pieces.map((line) => ({
			line,
			type: CONVERGING,
			stress: Q.slab,
			ashore: false,
		})),
		...ridges.map((line) => ({
			line,
			type: SPREADING_APART,
			stress: Q.ridge,
			ashore: false,
		})),
		...collisions.map((line) => ({
			line,
			type: CONVERGING,
			stress: Q.collision,
			ashore: true,
		})),
	]
}

function featureAt({
	ground,
	region: r,
	heightKm,
}: FeatureAtParams): RegionFeature | null {
	const { trenchKm, bandKm, arcKm, swellKm, liftKm, ranges, rangeOf } = ground
	if (heightKm <= 0) {
		if (trenchKm[r] > M.trenchFromKm)
			return { feature: FEATURE.TRENCH, magnitude: trenchKm[r] }
		return bandKm[r] > M.ridgeFromKm
			? { feature: FEATURE.MID_OCEAN_RIDGE, magnitude: M.ridge }
			: null
	}
	if (arcKm[r] > 0)
		return { feature: FEATURE.ISLAND_ARC, magnitude: M.least + arcKm[r] }
	if (swellKm[r] > 0)
		return { feature: FEATURE.HOTSPOT_VOLCANO, magnitude: M.ridge }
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
}: ScarEarlyPlatesParams): void {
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
			...EARLY_CONFIG.straits.height,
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
}: RunEarlyPlatesPathParams): TectonicPathResult {
	const ground = TIMING.measure({
		stage: "early-plates-ground",
		timings: pipelineTiming,
		fn: () =>
			EARLY_GROUND.build({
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
		stage: "early-plates-map",
		timings: pipelineTiming,
		fn: () =>
			SLUGGISH_PLATES.build({
				mesh,
				edges: ground.edges,
				inlandKm: ground.inlandKm,
			}),
	})
	onProgress?.("early-plates-ground", 29)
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
					ashoreFromKm: Q.collisionFromKm,
				}),
			quakeShare: Q.quakeShare,
			prepareTectonics: () =>
				LID_WORLD.presentVented({
					mesh,
					params,
					vents: ground.vents,
					crustOf: (at) => EARLY_CRUST.build({ ...at, ground }),
				}),
			scar: (surface) => {
				scar({ mesh, params, ground, ...surface })
				return []
			},
			recordGeology: ({ present, land }) =>
				DISTRIBUTED_CRUST.record({
					crust: present.crust,
					land,
					shape: EARLY_CONFIG.crust,
				}),
		}),
		plates: edges.plates,
		plateAssignment: edges.plateOf,
	}
}

export const EARLY_PLATES_WORLD = { run }
