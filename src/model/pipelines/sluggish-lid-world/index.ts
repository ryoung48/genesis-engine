import { EPISODIC_VENTS } from "@/model/geography/episodic-lid/vents"
import { WATERLINE } from "@/model/geography/lid/waterline"
import { SLUGGISH_CRUST } from "@/model/geography/sluggish-lid/crust"
import { SLUGGISH_GROUND } from "@/model/geography/sluggish-lid/ground"
import { SLUGGISH_PLATES } from "@/model/geography/sluggish-lid/plates"
import { SLUGGISH_CONFIG } from "@/model/geography/sluggish-lid/sluggish-config"
import { SIM_MESH } from "@/model/geography/tectonics/sim-mesh"
import { SYNTHETIC_PLATES } from "@/model/geography/tectonics/synthetic-plates"
import { TERRAIN_FEATURES } from "@/model/geography/tectonics/terrain-features"
import type { BoundaryInfo } from "@/model/geography/tectonics/types"
import { WORLD_SAMPLE } from "@/model/geography/tectonics/world-sample"
import type { TectonicPathResult } from "@/model/pipelines/generate-world/types"
import { LID_WORLD } from "@/model/pipelines/lid-world"
import { PRESENT_TECTONICS } from "@/model/pipelines/present-tectonics"
import type { PresentTectonics } from "@/model/pipelines/present-tectonics/types"
import type {
	FeatureAtParams,
	RegionFeature,
	RunSluggishLidPathParams,
	ScarSluggishLidParams,
	SluggishBoundaryParams,
	SluggishLidPlan,
} from "@/model/pipelines/sluggish-lid-world/types"
import { TIMING } from "@/model/shared/timing"

const FEATURE = TERRAIN_FEATURES.genesisTerrainFeature
const Q = SLUGGISH_CONFIG.stress
const M = SLUGGISH_CONFIG.marks
const W = SLUGGISH_CONFIG.waterline
const CONVERGING = 1
const SPREADING_APART = 2
const SLIDING = 3

function prepareTectonics({
	mesh,
	params,
	ground,
}: SluggishLidPlan): PresentTectonics {
	const { seed } = params
	const simMesh = SIM_MESH.get()
	const space = SIM_MESH.space(params.planetRadiusKm)
	const sample = WORLD_SAMPLE.build({ simMesh, mesh })
	const crust = SLUGGISH_CRUST.build({ space, seed, sample, ground })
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
			sites: EPISODIC_VENTS.sites({ space, seed, vents: ground.vents }),
		}),
	})
}

function boundary({
	plan: { mesh, ground, edges },
	elevation,
}: SluggishBoundaryParams): BoundaryInfo {
	const out = SYNTHETIC_PLATES.buildDummyBoundary({ mesh, elevation })
	const { r_boundaryType, r_stress, r_hasOcean, r_bothOcean } = out
	const { lines, belts, liftKm } = ground
	const pull = (km: number) => Math.max(0, 1 - km / Q.reachKm) ** 2
	const setting = [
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
	for (let r = 0; r < mesh.numRegions; r++) {
		const sea = elevation[r] <= 0
		let type = SLIDING
		let stress = Q.quiet * pull(edges.edgeKm[r])
		let nearest: number = Q.reachKm
		for (const { line, ashore, ...edge } of setting) {
			const across = Math.abs(line.acrossKm[r])
			if (across >= nearest) continue
			if (line.alongKm[r] < 0 || line.alongKm[r] > line.track.lengthKm) continue
			if (ashore && (sea || liftKm[r] < Q.beltFromKm)) continue
			nearest = across
			type = edge.type
			stress = edge.stress * pull(across)
		}
		if (stress <= 0) continue
		r_boundaryType[r] = type
		r_stress[r] = stress
		const wet = sea || (type !== SLIDING && ground.inlandKm[r] <= 0)
		r_hasOcean[r] = wet ? 1 : 0
		r_bothOcean[r] = sea ? 1 : 0
	}
	return out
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
	for (let r = 0; r < mesh.numRegions; r++)
		heightKm[r] += W.crispShare * (ground.heightKm[r] - heightKm[r])
	WATERLINE.level({ mesh, heightKm, landCoverage: params.landCoverage, ...W })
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
			boundary: (elevation) => boundary({ plan, elevation }),
			quakeShare: Q.quakeShare,
			prepareTectonics: () => prepareTectonics(plan),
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
