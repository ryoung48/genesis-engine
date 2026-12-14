import { CULTURE } from "@/model/history/sim/culture"
import type {
	DerivedSociety,
	DeriveReligionMetadataParams,
	DeriveSocietyParams,
	ProjectReligionsParams,
	ProvinceReligions,
	ReligionMetadata,
	RestrictGenderSystemsParams,
} from "@/model/history/sim/derive/types"
import { GENDER_SYSTEM } from "@/model/history/sim/gender-system"
import { GRAPH_PARTITION } from "@/model/history/sim/graph-partition"
import { HERITAGE } from "@/model/history/sim/heritage"
import { NATIONS } from "@/model/history/sim/nations"
import { PEOPLES } from "@/model/history/sim/peoples"
import { RELIGION } from "@/model/history/sim/religion"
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
	let cultureReligions: DerivedSociety["cultureReligions"]
	let cultureReligionFamilies: DerivedSociety["cultureReligionFamilies"]
	let cultureReligionFamilySources: DerivedSociety["cultureReligionFamilySources"]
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
				const { population } = params
				if (!params.isEarthImport && population) {
					const peoples = PEOPLES.derive({
						travel: {
							provinces: params.provinces!,
							r_xyz: params.r_xyz,
							radiusKm: params.planetRadiusKm,
							topography: params.topography,
							vegetation: params.vegetation,
							coastal: params.coastal,
							riverVisible: params.riverVisible,
							wayOfLife: params.wayOfLife ?? undefined,
						},
						active: settledMask,
						inhabited,
						population,
						seed: params.seed,
					})
					cultures = peoples.cultures
					heritages = peoples.heritages
				} else {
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
				}
				if (params.isEarthImport) {
					cultureReligions = RELIGION.computeReligions({
						cultures: cultures!,
						seed: params.seed,
					})
					const families = RELIGION.computeReligionFamilies({
						religions: cultureReligions!,
						seed: params.seed,
					})
					cultureReligionFamilies = families.assignment
					const religionSources = cultureReligions.seeds
					const cultureSources = cultures.seeds
					cultureReligionFamilySources = families.seeds.map(
						(religion) => cultureSources[religionSources[religion]],
					)
					cultureReligions!.colors = GRAPH_PARTITION.deriveChildColors({
						childCount: cultureReligions!.count,
						childToParent: cultureReligionFamilies,
						parentColors: families.colors,
						seed: params.seed + 6281,
					})
				}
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
		cultureReligions,
		cultureReligionFamilies,
		cultureReligionFamilySources,
	}
}

function deriveReligionMetadata({
	society,
	population,
	agrarianShare,
	seed,
}: DeriveReligionMetadataParams): ReligionMetadata {
	const {
		cultures,
		cultureReligions,
		cultureReligionFamilies,
		cultureReligionFamilySources,
	} = society
	if (
		!cultures ||
		!cultureReligions ||
		!cultureReligionFamilies ||
		!cultureReligionFamilySources
	)
		return { religionTypes: undefined }
	const religionTypes = RELIGION.assignReligionTypes({
		religionFamilies: cultureReligionFamilies,
		familySourceProvinces: cultureReligionFamilySources,
		provincePopulation: population?.population,
		provinceTechLevel: population?.techLevel,
		agrarianShare,
		seed,
	})
	return { religionTypes }
}

function projectReligions({
	society,
	provinces,
	population,
}: ProjectReligionsParams): ProvinceReligions {
	const { cultures, cultureReligions, cultureReligionFamilies } = society
	if (!provinces || !cultures || !cultureReligions || !cultureReligionFamilies)
		return { religions: undefined, religionFamilies: undefined }
	const assignment = new Int32Array(provinces.count).fill(-1)
	for (let province = 0; province < provinces.count; province++) {
		if (population && !(population.population[province] > 0)) continue
		const culture = cultures.assignment[province]
		if (culture >= 0)
			assignment[province] = cultureReligions.assignment[culture]
	}
	const size = new Int32Array(cultureReligions.count)
	for (const religion of assignment) if (religion >= 0) size[religion]++
	const { adjOffset, adjList } = GRAPH_PARTITION.partitionAdjacency({
		count: cultureReligions.count,
		assignment,
		adjOffset: provinces.adjOffset,
		adjList: provinces.adjList,
	})
	return {
		religions: {
			assignment,
			seeds: Int32Array.from(
				cultureReligions.seeds,
				(culture) => cultures.seeds[culture],
			),
			languageSeeds: cultureReligions.languageSeeds,
			nameSeeds: cultureReligions.nameSeeds,
			count: cultureReligions.count,
			adjOffset,
			adjList,
			size,
			colors: cultureReligions.colors,
		},
		religionFamilies: cultureReligionFamilies,
	}
}

function restrictGenderSystems({
	cultures,
	religions,
	religionGender,
	seed,
}: RestrictGenderSystemsParams): void {
	if (!cultures?.genderSystems || !religions) return
	cultures.genderSystems = GENDER_SYSTEM.restrict({
		systems: cultures.genderSystems,
		cultureToReligion: Int32Array.from(
			cultures.seeds,
			(province) => religions.assignment[province],
		),
		religionGender,
		seed,
	})
}

export const SIM_DERIVE = {
	deriveSociety,
	deriveReligionMetadata,
	projectReligions,
	restrictGenderSystems,
}
