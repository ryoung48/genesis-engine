import { POPULATION_AT } from "@/model/pipelines/population-at"
import type { RetimeParams } from "@/model/pipelines/retime/types"
import { SOCIETY_TAIL } from "@/model/pipelines/society-tail"
import type { GenesisWorld } from "@/model/pipelines/types"
import { TIMING } from "@/model/shared/timing"
import type { StageTiming } from "@/model/shared/timing/types"

function retime({ world, targetTechLevel }: RetimeParams): GenesisWorld {
	const { populationInputs: inputs, provinces } = world
	if (!inputs || !provinces || !world.rivers)
		throw new Error("This world cannot be retimed")
	const startedAt = performance.now()
	const params = { ...world.params, targetTechLevel }
	const populationTimings: StageTiming[] = []
	const at = TIMING.measure({
		stage: "population",
		timings: populationTimings,
		fn: () => POPULATION_AT.at({ inputs, leaderLevel: targetTechLevel }),
	})
	const tail = SOCIETY_TAIL.run({
		mesh: world.mesh,
		params,
		isLand: world.isLand,
		post: {
			coastal: inputs.coastal,
			settledMask: at.settledMask,
			agrarianShare: at.agrarianShare,
			landmarks: inputs.landmarks,
			population: at.population,
			provinces,
			rivers: world.rivers,
			topography: inputs.topography,
			waterAccess: world.waterAccess,
			farming: at.farming,
			settlementSource: inputs.settlement,
			settlementYear: at.settlementYear,
		},
		cache: world.chronicle ?? null,
		onProgress: undefined,
	})
	const { provinceSociety } = tail
	const parts: StageTiming[] = [...populationTimings]
	TIMING.append({
		stage: "Society",
		timings: parts,
		ms: tail.societyMs,
		children: provinceSociety.timings,
	})
	TIMING.append({
		stage: "Infrastructure",
		timings: parts,
		ms: tail.infrastructureMs,
		children: tail.infrastructureStages,
	})
	const timings: StageTiming[] = []
	TIMING.append({
		stage: "Retime",
		timings,
		ms: performance.now() - startedAt,
		children: parts,
	})
	return {
		...world,
		params,
		population: at.population,
		farming: at.farming,
		tradeGoods: at.tradeGoods,
		chronicle: tail.chronicle?.cache,
		nations: provinceSociety.nations,
		cultures: provinceSociety.cultures,
		heritages: provinceSociety.heritages,
		religions: provinceSociety.religions,
		religionFamilies: provinceSociety.religionFamilies,
		religionTypes: provinceSociety.religionTypes,
		religionGender: provinceSociety.religionGender,
		landmarks: provinceSociety.landmarks,
		settlementRegions: provinceSociety.settlementRegions,
		settlementWaterLandmarks: provinceSociety.settlementWaterLandmarks,
		settlementPortRegions: provinceSociety.settlementPortRegions,
		routes: tail.routes,
		urbanPopulation: tail.urbanPopulation,
		development: tail.development,
		timings,
	}
}

export const RETIME = { retime }
