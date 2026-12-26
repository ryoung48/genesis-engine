import { EPISODIC_CRUST } from "@/model/geography/episodic-lid/crust"
import { EPISODIC_CONFIG } from "@/model/geography/episodic-lid/episodic-config"
import { EPISODIC_GROUND } from "@/model/geography/episodic-lid/ground"
import { LAGOONS } from "@/model/geography/episodic-lid/lagoons"
import { EPISODIC_VENTS } from "@/model/geography/episodic-lid/vents"
import { DISCS } from "@/model/geography/lid/discs"
import { WATERLINE } from "@/model/geography/lid/waterline"
import { FOLDS } from "@/model/geography/squishy-lid/folds"
import { SIM_MESH } from "@/model/geography/tectonics/sim-mesh"
import { SYNTHETIC_PLATES } from "@/model/geography/tectonics/synthetic-plates"
import { TERRAIN_FEATURES } from "@/model/geography/tectonics/terrain-features"
import type { BoundaryInfo } from "@/model/geography/tectonics/types"
import { WORLD_SAMPLE } from "@/model/geography/tectonics/world-sample"
import { INLETS } from "@/model/geography/terrain/sea-level/inlets"
import type {
	EpisodicBoundaryParams,
	EpisodicLidPlan,
	FeatureAtParams,
	RegionFeature,
	RunEpisodicLidPathParams,
	ScarEpisodicLidParams,
} from "@/model/pipelines/episodic-lid-world/types"
import type { TectonicPathResult } from "@/model/pipelines/generate-world/types"
import { LID_WORLD } from "@/model/pipelines/lid-world"
import { PRESENT_TECTONICS } from "@/model/pipelines/present-tectonics"
import type { PresentTectonics } from "@/model/pipelines/present-tectonics/types"
import { MATH } from "@/model/shared/math/core"
import { TIMING } from "@/model/shared/timing"

const FEATURE = TERRAIN_FEATURES.genesisTerrainFeature
const Q = EPISODIC_CONFIG.stress
const M = EPISODIC_CONFIG.marks
const CONVERGING = 1
const SPREADING_APART = 2

function prepareTectonics({
	mesh,
	params,
	ground,
}: EpisodicLidPlan): PresentTectonics {
	const { seed } = params
	const simMesh = SIM_MESH.get()
	const space = SIM_MESH.space(params.planetRadiusKm)
	const sample = WORLD_SAMPLE.build({ simMesh, mesh })
	const crust = EPISODIC_CRUST.build({ space, seed, sample, ground })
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
	plan: { mesh, ground },
	elevation,
}: EpisodicBoundaryParams): BoundaryInfo {
	const out = SYNTHETIC_PLATES.buildDummyBoundary({ mesh, elevation })
	const { r_boundaryType, r_stress, r_hasOcean, r_bothOcean } = out
	const { margins, swell, swellKm, foldOf, sutures, liftKm } = ground
	const axisKm = Q.ridgeEdges * DISCS.meshEdgeKm(mesh.numRegions)
	for (let r = 0; r < mesh.numRegions; r++) {
		if (
			swell &&
			swellKm[r] > 0 &&
			Math.abs(swell.acrossKm[r]) < axisKm &&
			elevation[r] <= 0
		) {
			r_boundaryType[r] = SPREADING_APART
			r_stress[r] = Q.ridge
			r_hasOcean[r] = 1
			r_bothOcean[r] = 1
		}
		if (foldOf[r] >= 0 && foldOf[r] < sutures && liftKm[r] > Q.sutureFromKm) {
			r_boundaryType[r] = CONVERGING
			r_stress[r] = Q.suture
		}
		for (const { alongKm, acrossKm, track } of margins) {
			if (
				acrossKm[r] < Q.slabKm[0] ||
				acrossKm[r] > Q.slabKm[1] ||
				alongKm[r] < 0 ||
				alongKm[r] > track.lengthKm
			)
				continue
			r_boundaryType[r] = CONVERGING
			r_stress[r] = 1
			r_hasOcean[r] = 1
		}
	}
	return out
}

function featureAt({
	ground,
	region: r,
	land,
}: FeatureAtParams): RegionFeature | null {
	const { trenchKm, swellKm, liftKm, foldOf, sutures, marginOf, margins } =
		ground
	if (!land) {
		if (trenchKm[r] > M.trenchFromKm)
			return { feature: FEATURE.TRENCH, magnitude: trenchKm[r] }
		return swellKm[r] > 0
			? { feature: FEATURE.MID_OCEAN_RIDGE, magnitude: M.ridge }
			: null
	}
	const margin = margins[marginOf[r]]
	if (margin)
		return {
			feature: margin.shore ? FEATURE.VOLCANIC_ARC : FEATURE.ISLAND_ARC,
			magnitude: M.least + liftKm[r],
		}
	if (foldOf[r] < 0 || liftKm[r] <= M.raisedFromKm) return null
	return {
		feature:
			foldOf[r] < sutures ? FEATURE.FOLD_RIDGES : FEATURE.VOLCANIC_HIGHLAND,
		magnitude: liftKm[r],
	}
}

function scar({ plan, heightKm, mark }: ScarEpisodicLidParams): void {
	const { mesh, params, ground } = plan
	FOLDS.sharpen({
		heightKm,
		groundKm: ground.heightKm,
		liftKm: ground.liftKm,
	})
	const before = heightKm.slice()
	const top = before.reduce((most, km, r) => (km > before[most] ? r : most), 0)
	WATERLINE.level({
		mesh,
		heightKm,
		landCoverage: params.landCoverage,
		...EPISODIC_CONFIG.waterline,
	})
	for (const region of LAGOONS.smallSeas({
		mesh,
		least: INLETS.maxPocketRegions(
			Uint8Array.from(heightKm, (km) => (km > 0 ? 1 : 0)),
		),
		isWet: (region) => heightKm[region] <= 0,
	}))
		heightKm[region] = EPISODIC_CONFIG.waterline.dryKm
	const shiftKm = heightKm[top] - before[top]
	const { fillFromKm, bumpKm } = EPISODIC_CONFIG.texture.hollows
	for (let r = 0; r < mesh.numRegions; r++)
		if (heightKm[r] > 0)
			heightKm[r] +=
				bumpKm *
				MATH.clamp01(0.5 + ground.grain[r]) *
				MATH.ramp({ range: fillFromKm, x: heightKm[r] - before[r] - shiftKm })
	WATERLINE.silt({ mesh, heightKm })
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
}: RunEpisodicLidPathParams): TectonicPathResult {
	const ground = TIMING.measure({
		stage: "episodic-ground",
		timings: pipelineTiming,
		fn: () =>
			EPISODIC_GROUND.build({
				mesh,
				seed: params.seed,
				landCoverage: params.landCoverage,
				landDistribution: params.landDistribution,
				continentSizeVariety: params.continentSizeVariety,
				roughness: params.roughness,
				maxElevKm: LID_WORLD.heightRange(params).maxElevKm,
			}),
	})
	onProgress?.("episodic-ground", 29)
	const plan = { mesh, params, ground }
	return LID_WORLD.path({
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
			EPISODIC_CRUST.record({ crust: present.crust, land }),
	})
}

export const EPISODIC_LID_WORLD = { run }
