import { CULTURE } from "@/model/history/sim/culture"
import type {
	DerivedSociety,
	DeriveReligionMetadataParams,
	DeriveSocietyParams,
	ReligionMetadata,
} from "@/model/history/sim/derive/types"
import { GENDER_SYSTEM } from "@/model/history/sim/gender-system"
import { GRAPH_PARTITION } from "@/model/history/sim/graph-partition"
import { HERITAGE } from "@/model/history/sim/heritage"
import { NATIONS } from "@/model/history/sim/nations"
import { RELIGION } from "@/model/history/sim/religion"
import { RELIGION_GENDER } from "@/model/history/sim/religion/gender"
import { MATH } from "@/model/shared/math/core"
import { TIMING } from "@/model/shared/timing"
import { TECH_LEVEL } from "@/model/society/tech-level"

// The political layer of a procedurally generated history's initial conditions:
// nation / culture / heritage / religion partitions over the province graph.
// Runs inside the genesis build pipeline (see derive-province-society) so the
// assignments ship with the generated world; the genesis worker then wraps them
// in a procedural HistoryRecord / HistoryState (see sim/record).
function deriveSociety(params: DeriveSocietyParams): DerivedSociety {
	const { timings } = params
	let cultures: DerivedSociety["cultures"]
	let heritages: DerivedSociety["heritages"]
	let religions: DerivedSociety["religions"]
	let religionFamilies: DerivedSociety["religionFamilies"]
	let religionFamilySources: DerivedSociety["religionFamilySources"]
	let nations: DerivedSociety["nations"]

	const hasNations = TECH_LEVEL.hasNations({ leaderLevel: params.leaderLevel })
	const providedSettledMask = params.settledMask
	const statehoodMask = params.statehoodMask

	if (params.provinces) {
		const provinceCount = params.provinces.count
		const { desolate } = params.provinces

		if (params.population) {
			const provinceContinent = new Uint8Array(provinceCount)
			for (
				let region = 0;
				region < params.provinces.regionProvince.length;
				region++
			) {
				const province = params.provinces.regionProvince[region]
				if (province < 0) continue
				const landmark = params.landmarks.regionLandmark[region]
				if (landmark >= 0 && params.landmarks.type[landmark] === 0) {
					provinceContinent[province] = 1
				}
			}

			// Earth-imported worlds (raster-based provinces, identifiable by
			// realIds -- see computeProvincesFromRaster) get their political
			// layer from the earth-history engine (src/model/history/record/),
			// not the procedural flood-fill nation/government generator.
			const isEarthImportRaster = !!params.provinces.realIds
			if (!isEarthImportRaster && !hasNations) {
				nations = NATIONS.emptyPartition(provinceCount)
			} else if (hasNations && !isEarthImportRaster) {
				const provinces = params.provinces
				const population = params.population
				const sizePlan = TECH_LEVEL.sizePlan({
					leaderLevel: params.leaderLevel,
				})
				nations = TIMING.measure({
					stage: "nations",
					timings,
					fn: () =>
						NATIONS.computeNations({
							provinces,
							coastal: params.coastal,
							riverVisible: params.riverVisible,
							waterAccess: params.waterAccess,
							provinceContinent,
							habitability: population.habitability,
							r_xyz: params.r_xyz,
							seed: params.seed,
							calibrationYear: Math.round(
								MATH.piecewise({
									domain: [
										0.5, 1.4, 2, 2.5, 2.855, 3.15, 3.296, 4.1, 4.404, 4.662,
										6.19, 7.8,
									],
									range: [
										-10000, -3000, -1000, 2, 476, 867, 1066, 1500, 1600, 1701,
										1914, 2025,
									],
									x: params.leaderLevel,
								}),
							),
							planetRadiusKm: params.planetRadiusKm,
							activeMask: statehoodMask,
							agrarian: params.agrarianShare ?? null,
							nationPercentages: sizePlan.percentages,
							nationBuckets: sizePlan.buckets,
							leadingTechLevel: params.leaderLevel,
							migrationWave: population.migrationWave,
						}),
				})
			}
		}

		TIMING.measure({
			stage: "cultures",
			timings,
			fn: () => {
				const settledMask =
					providedSettledMask ??
					(() => {
						const m = new Uint8Array(provinceCount)
						for (let p = 0; p < provinceCount; p++) {
							if (!desolate[p]) m[p] = 1
						}
						return m
					})()
				const inhabited = params.population
					? Uint8Array.from(params.population.population, (people) =>
							people > 0 ? 1 : 0,
						)
					: settledMask
				cultures = CULTURE.computeCultures({
					provinces: params.provinces!,
					seed: params.seed,
					settledMask,
					inhabited,
				})
				heritages = HERITAGE.computeHeritages({
					cultures: cultures!,
					seed: params.seed,
				})
				religions = RELIGION.computeReligions({
					cultures: cultures!,
					seed: params.seed,
				})
				const families = RELIGION.computeReligionFamilies({
					religions: religions!,
					seed: params.seed,
				})
				religionFamilies = families.assignment
				const religionSources = religions.seeds
				const cultureSources = cultures.seeds
				religionFamilySources = families.seeds.map(
					(religion) => cultureSources[religionSources[religion]],
				)
				religions!.colors = GRAPH_PARTITION.deriveChildColors({
					childCount: religions!.count,
					childToParent: religionFamilies,
					parentColors: families.colors,
					seed: params.seed + 6281,
				})
				cultures!.colors = GRAPH_PARTITION.deriveChildColors({
					childCount: cultures!.count,
					childToParent: heritages!.assignment,
					parentColors: heritages!.colors,
					seed: params.seed + 5101,
				})
				// Organization naming needs the emperor's culture, which isn't known
				// until cultures are computed -- patch it in now rather than
				// reordering the pipeline.
				if (nations?.organizations?.length) {
					for (const org of nations.organizations) {
						const capital = nations.seeds[org.leadNationIndex]
						org.cultureIdx =
							capital !== undefined ? cultures!.assignment[capital] : -1
					}
				}
			},
		})
	}

	return {
		nations,
		cultures,
		heritages,
		religions,
		religionFamilies,
		religionFamilySources,
	}
}

function deriveReligionMetadata({
	society,
	population,
	urbanPopulation,
	agrarianShare,
	isEarthImport,
	seed,
}: DeriveReligionMetadataParams): ReligionMetadata {
	const { cultures, religions, religionFamilies, religionFamilySources } =
		society
	if (!cultures || !religions || !religionFamilies || !religionFamilySources)
		return { religionTypes: undefined, religionGender: undefined }
	const sources = religionFamilySources.slice()
	if (urbanPopulation) {
		const largestUrbanPopulation = new Float32Array(sources.length)
		for (let province = 0; province < urbanPopulation.length; province++) {
			const urban = urbanPopulation[province]
			if (urban <= 0) continue
			const culture = cultures.assignment[province]
			const family = religionFamilies[religions.assignment[culture]]
			if (family >= 0 && urban > largestUrbanPopulation[family]) {
				largestUrbanPopulation[family] = urban
				sources[family] = province
			}
		}
	}
	const religionTypes = RELIGION.assignReligionTypes({
		religionFamilies,
		familySourceProvinces: sources,
		provincePopulation: population?.population,
		provinceTechLevel: population?.techLevel,
		agrarianShare,
		seed,
	})
	const religionGender = isEarthImport
		? undefined
		: RELIGION_GENDER.assign({
				religionTypes,
				religionFamilies,
				familyCount: religionFamilySources.length,
				seed,
			})
	if (cultures.genderSystems)
		cultures.genderSystems = GENDER_SYSTEM.restrict({
			systems: cultures.genderSystems,
			cultureToReligion: religions.assignment,
			religionGender,
			seed,
		})
	return { religionTypes, religionGender }
}

export const SIM_DERIVE = {
	deriveSociety,
	deriveReligionMetadata,
}
