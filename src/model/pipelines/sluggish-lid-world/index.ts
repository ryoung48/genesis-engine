import { LAGOONS } from "@/model/geography/lid/lagoons"
import { WATERLINE } from "@/model/geography/lid/waterline"
import { SLUGGISH_CRUST } from "@/model/geography/sluggish-lid/crust"
import { SLUGGISH_GROUND } from "@/model/geography/sluggish-lid/ground"
import { SLUGGISH_PLATES } from "@/model/geography/sluggish-lid/plates"
import { SLUGGISH_CONFIG } from "@/model/geography/sluggish-lid/sluggish-config"
import { TERRAIN_FEATURES } from "@/model/geography/tectonics/terrain-features"
import type { TectonicPathResult } from "@/model/pipelines/generate-world/types"
import { LID_WORLD } from "@/model/pipelines/lid-world"
import type { EdgeSetting } from "@/model/pipelines/lid-world/types"
import type {
	FeatureAtParams,
	RegionFeature,
	RunSluggishLidPathParams,
	ScarSluggishLidParams,
	SluggishLidPlan,
} from "@/model/pipelines/sluggish-lid-world/types"
import { TIMING } from "@/model/shared/timing"

const FEATURE = TERRAIN_FEATURES.genesisTerrainFeature
const Q = SLUGGISH_CONFIG.stress
const M = SLUGGISH_CONFIG.marks
const W = SLUGGISH_CONFIG.waterline
const CONVERGING = 1
const SPREADING_APART = 2

function edgeSettings({
	lines,
	belts,
}: SluggishLidPlan["ground"]): EdgeSetting[] {
	return [
		...lines.trenches.map((line) => ({
			line,
			type: CONVERGING,
			stress: Q.slab,
			ashore: false,
		})),
		...lines.ridges.map((line) => ({
			line,
			type: SPREADING_APART,
			stress: Q.ridge,
			ashore: false,
		})),
		...belts
			.filter(({ lesser }) => !lesser)
			.map((line) => ({
				line,
				type: CONVERGING,
				stress: Q.belt,
				ashore: true,
			})),
	]
}

function featureAt({
	ground,
	region: r,
	land,
}: FeatureAtParams): RegionFeature | null {
	const { trenchKm, riseKm, arcKm, liftKm, beltOf, isleKm } = ground
	if (!land && trenchKm[r] > M.trenchFromKm)
		return { feature: FEATURE.TRENCH, magnitude: trenchKm[r] }
	if (arcKm[r] > M.least)
		return { feature: FEATURE.ISLAND_ARC, magnitude: M.least + arcKm[r] }
	if (riseKm[r] > SLUGGISH_CONFIG.ridge.brimKm)
		return { feature: FEATURE.MID_OCEAN_RIDGE, magnitude: M.ridge }
	if (!land) return null
	if (isleKm[r] > 0)
		return { feature: FEATURE.VOLCANIC_HIGHLAND, magnitude: M.ridge }
	return beltOf[r] >= 0 && liftKm[r] > M.raisedFromKm
		? { feature: FEATURE.FOLD_RIDGES, magnitude: liftKm[r] }
		: null
}

function scar({ plan, heightKm, mark }: ScarSluggishLidParams): void {
	const { mesh, params, ground } = plan
	LID_WORLD.restore({
		heightKm,
		groundKm: ground.heightKm,
		share: W.crispShare,
	})
	WATERLINE.level({ mesh, heightKm, landCoverage: params.landCoverage, ...W })
	LAGOONS.dry({ mesh, heightKm, dryKm: W.dryKm })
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
}: RunSluggishLidPathParams): TectonicPathResult {
	const ground = TIMING.measure({
		stage: "sluggish-ground",
		timings: pipelineTiming,
		fn: () =>
			SLUGGISH_GROUND.build({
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
		stage: "sluggish-plates",
		timings: pipelineTiming,
		fn: () =>
			SLUGGISH_PLATES.build({
				mesh,
				edges: [
					...ground.lines.trenches,
					...ground.lines.ridges,
					...ground.belts.filter(({ lesser }) => !lesser),
				],
				inlandKm: ground.inlandKm,
			}),
	})
	onProgress?.("sluggish-ground", 29)
	const plan = { mesh, params, ground, edges }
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
					ashoreFromKm: Q.beltFromKm,
				}),
			quakeShare: Q.quakeShare,
			prepareTectonics: () =>
				LID_WORLD.presentVented({
					mesh,
					params,
					vents: ground.vents,
					crustOf: (at) => SLUGGISH_CRUST.build({ ...at, ground }),
				}),
			scar: (surface) => {
				scar({ plan, ...surface })
				return []
			},
			recordGeology: ({ present, land }) =>
				SLUGGISH_CRUST.record({ crust: present.crust, land }),
		}),
		plates: edges.plates,
		plateAssignment: edges.plateOf,
	}
}

export const SLUGGISH_LID_WORLD = { run }
