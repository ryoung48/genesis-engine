import { SWELLS } from "@/model/geography/lid/swells"
import { CRACKS } from "@/model/geography/stagnant-lid/cracks"
import { STAGNANT_CRUST } from "@/model/geography/stagnant-lid/crust"
import { GROUND } from "@/model/geography/stagnant-lid/ground"
import { STAGNANT_CONFIG } from "@/model/geography/stagnant-lid/stagnant-config"
import { STAGNANT_VENTS } from "@/model/geography/stagnant-lid/vents"
import { SIM_MESH } from "@/model/geography/tectonics/sim-mesh"
import { SYNTHETIC_PLATES } from "@/model/geography/tectonics/synthetic-plates"
import { TERRAIN_FEATURES } from "@/model/geography/tectonics/terrain-features"
import { WORLD_SAMPLE } from "@/model/geography/tectonics/world-sample"
import type { StampedCrater } from "@/model/geography/terrain/craters/types"
import { DRAINAGE } from "@/model/geography/terrain/drainage"
import { INLETS } from "@/model/geography/terrain/sea-level/inlets"
import { IMPACTS } from "@/model/geography/young/impacts"
import type { Impact } from "@/model/geography/young/impacts/types"
import type { TectonicPathResult } from "@/model/pipelines/generate-world/types"
import { LID_WORLD } from "@/model/pipelines/lid-world"
import { PRESENT_TECTONICS } from "@/model/pipelines/present-tectonics"
import type { PresentTectonics } from "@/model/pipelines/present-tectonics/types"
import type {
	DrainParams,
	PlanStagnantCratersParams,
	RunStagnantLidPathParams,
	ScarStagnantLidParams,
	SettleParams,
	SiltParams,
	StagnantLidPlan,
} from "@/model/pipelines/stagnant-lid-world/types"
import { VEC3 } from "@/model/shared/math/vec3"
import { TIMING } from "@/model/shared/timing"

const FEATURE = TERRAIN_FEATURES.genesisTerrainFeature
const IMPACT_SALT = 0x4c51

function planCraters({
	mesh,
	seed,
	ground: { inlandKm, bulges },
}: PlanStagnantCratersParams): Impact[] {
	return IMPACTS.planCraters({
		mesh,
		seed: seed ^ IMPACT_SALT,
		inlandKm,
		basins: [],
		rain: STAGNANT_CONFIG.rain,
	}).filter(({ region, diameterKm }) => {
		const at = VEC3.at({ xyz: mesh.r_xyz, cell: region })
		return bulges.every(
			(bulge) =>
				SWELLS.apartKm({ a: at, b: bulge.at }) >
				STAGNANT_CONFIG.crater.bulgeKeepOut * bulge.reachKm + 0.5 * diameterKm,
		)
	})
}

function prepareTectonics({
	mesh,
	params,
	ground,
	cracks,
}: StagnantLidPlan): PresentTectonics {
	const { seed } = params
	const simMesh = SIM_MESH.get()
	const space = SIM_MESH.space(params.planetRadiusKm)
	const sample = WORLD_SAMPLE.build({ simMesh, mesh })
	const crust = STAGNANT_CRUST.build({ space, seed, sample, ground, cracks })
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
			sites: STAGNANT_VENTS.sites({ space, seed, bulges: ground.bulges }),
		}),
	})
}

function settle({ mesh, heightKm, landCoverage, touched }: SettleParams): void {
	if (landCoverage <= 0 || landCoverage >= 1) return
	const shoreKm = SWELLS.shoreLevel({ mesh, inlandKm: heightKm, landCoverage })
	const { adjOffset, adjList } = mesh
	const drowned: number[] = []
	for (let r = 0; r < mesh.numRegions; r++) {
		const dry = heightKm[r] > 0
		heightKm[r] -= shoreKm
		if (!dry || heightKm[r] > 0) continue
		drowned.push(r)
		touched[r] = 1
	}
	const narrow = drowned.filter((r) => {
		const around = adjList.subarray(adjOffset[r], adjOffset[r + 1])
		const wet = around.filter((nb) => heightKm[nb] <= 0).length
		return wet <= STAGNANT_CONFIG.narrowShare * around.length
	})
	for (const r of narrow) heightKm[r] = STAGNANT_CONFIG.narrowKm
}

function drain({ mesh, heightKm, touched }: DrainParams): void {
	const isLand = Uint8Array.from(heightKm, (km) => (km > 0 ? 1 : 0))
	const { label, size } = INLETS.waterComponents({ mesh, isLand })
	const open = new Int32Array(size.length)
	for (let r = 0; r < mesh.numRegions; r++)
		if (!isLand[r] && !touched[r]) open[label[r]]++
	const least = INLETS.maxPocketRegions(isLand)
	for (let r = 0; r < mesh.numRegions; r++)
		if (!isLand[r] && touched[r] && open[label[r]] < least)
			heightKm[r] = STAGNANT_CONFIG.narrowKm
}

function silt({ mesh, heightKm }: SiltParams): void {
	const { waterLevel } = DRAINAGE.order({
		mesh,
		elevation: heightKm,
		isLand: Uint8Array.from(heightKm, (km) => (km > 0 ? 1 : 0)),
		sinks: new Uint8Array(mesh.numRegions),
	})
	for (let r = 0; r < mesh.numRegions; r++)
		if (heightKm[r] > 0) heightKm[r] = Math.max(heightKm[r], waterLevel[r])
}

function scar({
	plan,
	heightKm,
	mark,
}: ScarStagnantLidParams): StampedCrater[] {
	const { mesh, params, ground, cracks, craters } = plan
	const eroded = heightKm.slice()
	const stamped = IMPACTS.stamp({
		mesh,
		planetRadiusKm: params.planetRadiusKm,
		seed: params.seed,
		heightKm,
		basins: [],
		craters,
		shape: STAGNANT_CONFIG.crater,
	})
	const cratered = heightKm.slice()
	const carved = CRACKS.carve({ mesh, heightKm, cracks })
	const carvedKm = heightKm.slice()
	const { touched } = carved
	settle({ mesh, heightKm, landCoverage: params.landCoverage, touched })
	drain({ mesh, heightKm, touched })
	silt({ mesh, heightKm })
	for (let region = 0; region < mesh.numRegions; region++) {
		if (ground.liftKm[region] > STAGNANT_CONFIG.bulges.highlandFromKm)
			mark({
				region,
				feature: FEATURE.VOLCANIC_HIGHLAND,
				magnitude: STAGNANT_CONFIG.bulges.markKm,
			})
		if (stamped.mark[region])
			mark({
				region,
				feature: FEATURE.IMPACT_CRATER,
				magnitude: Math.abs(cratered[region] - eroded[region]),
			})
		if (carved.rift[region] || carved.valley[region])
			mark({
				region,
				feature: carved.rift[region]
					? FEATURE.RIFT_VALLEY
					: FEATURE.VALLEY_NETWORK,
				magnitude: Math.abs(carvedKm[region] - cratered[region]),
			})
	}
	return stamped.craters
}

function run({
	mesh,
	params,
	pipelineTiming,
	onProgress,
}: RunStagnantLidPathParams): TectonicPathResult {
	const { seed, landCoverage } = params
	const ground = TIMING.measure({
		stage: "bulges",
		timings: pipelineTiming,
		fn: () =>
			GROUND.build({
				mesh,
				seed,
				landCoverage,
				landDistribution: params.landDistribution,
				continentSizeVariety: params.continentSizeVariety,
				roughness: params.roughness,
				maxElevKm: LID_WORLD.heightRange(params).maxElevKm,
			}),
	})
	onProgress?.("bulges", 20)
	const cracks = TIMING.measure({
		stage: "cracks",
		timings: pipelineTiming,
		fn: () => CRACKS.plan({ mesh, seed, landCoverage, ground }),
	})
	onProgress?.("cracks", 26)
	const craters = TIMING.measure({
		stage: "impact-plan",
		timings: pipelineTiming,
		fn: () => planCraters({ mesh, seed, ground }),
	})
	onProgress?.("impact-plan", 29)
	const plan = { mesh, params, ground, cracks, craters }
	return LID_WORLD.path({
		mesh,
		params,
		heightKm: ground.heightKm,
		boundary: (elevation) =>
			SYNTHETIC_PLATES.buildDummyBoundary({ mesh, elevation }),
		quakeShare: 0,
		prepareTectonics: () => prepareTectonics(plan),
		scar: (surface) => scar({ plan, ...surface }),
		recordGeology: ({ present, land }) =>
			STAGNANT_CRUST.record({ crust: present.crust, land }),
	})
}

export const STAGNANT_LID_WORLD = { run }
