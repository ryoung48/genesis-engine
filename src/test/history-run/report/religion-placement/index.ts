import { RELIGION } from "@/model/history/sim/religion"
import type { GenesisParams } from "@/model/pipelines/types"
import { SEED_LABEL } from "@/model/shared/random/seed-label"
import { TIMING } from "@/model/shared/timing"
import { FARMING_WAY_OF_LIFE } from "@/model/society/farming/way-of-life"
import type {
	PlacementCandidateRow,
	PlacementReport,
	PlacementReportParams,
	UniversalChanceParams,
	WorldParamsParams,
} from "@/test/history-run/report/religion-placement/types"
import { REPORT_STATISTICS } from "@/test/history-run/report/statistics"
import { DEFAULT_WORLD_PARAMS } from "@/ui/genesis/generation/defaults"

const SEED_LABEL_0UHXYS = "0uhxys"
const TYPE_NAMES = RELIGION.religionTypeNames
const UNIVERSAL = new Set(["Dualistic", "Monotheistic", "Non-theistic"])
const CHANCE_STEPS = 1000
const TOP_FAMILIES = 4
const TOP_RELIGIONS = 5

function universalChance({ techLevel }: UniversalChanceParams): number {
	let universal = 0
	for (let step = 0; step < CHANCE_STEPS; step++)
		if (
			UNIVERSAL.has(
				TYPE_NAMES[
					RELIGION.drawType({ techLevel, unit: (step + 0.5) / CHANCE_STEPS })
				],
			)
		)
			universal++
	return universal / CHANCE_STEPS
}

function summarize({
	world,
	leaderLevel,
}: PlacementReportParams): PlacementReport {
	const {
		religions,
		religionFamilies,
		religionTypes,
		religionPlacement,
		provinces,
		population,
		urbanPopulation,
		farming,
		nations,
		cultures,
	} = world
	if (
		!religions ||
		!religionFamilies ||
		!religionTypes ||
		!religionPlacement ||
		!provinces ||
		!population ||
		!urbanPopulation ||
		!farming ||
		!nations ||
		!cultures
	)
		throw new Error("World has no placed religions")
	const wayOfLife = FARMING_WAY_OF_LIFE.wayOfLife({
		farming,
		graph: provinces,
		year: population.startYear,
		leaderLevel,
	})
	const { founderCount } = religionPlacement
	const typeName = (religion: number) => TYPE_NAMES[religionTypes[religion]]
	const residents = (province: number) =>
		population.population[province] + urbanPopulation[province]

	const provinceCount = new Map<string, number>()
	const residentCount = new Map<string, number>()
	const familyResidents = new Map<number, number>()
	const religionSize = new Int32Array(religions.count)
	let inhabited = 0
	let totalResidents = 0
	let stateResidents = 0
	let violations = 0
	let foragers = 0
	const converted = new Set(religionPlacement.foragerConverted)
	let universalProvinces = 0
	for (let province = 0; province < provinces.count; province++) {
		const religion = religions.assignment[province]
		if (religion < 0) continue
		inhabited++
		religionSize[religion]++
		const type = typeName(religion)
		provinceCount.set(type, (provinceCount.get(type) ?? 0) + 1)
		residentCount.set(
			type,
			(residentCount.get(type) ?? 0) + residents(province),
		)
		totalResidents += residents(province)
		if (UNIVERSAL.has(type)) universalProvinces++
		const settled = (world.colonialCultures?.settlerHome[province] ?? -1) >= 0
		const foraging = FARMING_WAY_OF_LIFE.foraging({
			field: wayOfLife,
			province,
		})
		if (foraging) foragers++
		if (
			!settled &&
			!converted.has(province) &&
			foraging &&
			type !== "Animistic"
		)
			violations++
		if (nations.sovereign[province] >= 0) {
			stateResidents += residents(province)
			const family = religionFamilies[religion]
			familyResidents.set(
				family,
				(familyResidents.get(family) ?? 0) + residents(province),
			)
		}
	}
	const topFamilies = [...familyResidents.values()]
		.sort((a, b) => b - a)
		.slice(0, TOP_FAMILIES)
		.reduce((a, b) => a + b, 0)

	let separate = 0
	let separateFaiths = 0
	for (let religion = 0; religion < founderCount; religion++) {
		const members = new Set<number>()
		for (let province = 0; province < provinces.count; province++)
			if (religions.assignment[province] === religion) members.add(province)
		let components = 0
		for (const start of members) {
			if (!members.has(start)) continue
			components++
			const stack = [start]
			members.delete(start)
			while (stack.length > 0) {
				const node = stack.pop() as number
				for (
					let j = provinces.adjOffset[node];
					j < provinces.adjOffset[node + 1];
					j++
				) {
					const next = provinces.adjList[j]
					if (members.delete(next)) stack.push(next)
				}
			}
		}
		if (components > 1) {
			separateFaiths++
			separate += components - 1
		}
	}

	const cultureReligions = new Map<number, Map<number, number>>()
	for (let province = 0; province < provinces.count; province++) {
		const religion = religions.assignment[province]
		const culture = cultures.assignment[province]
		if (religion < 0 || culture < 0) continue
		const counts = cultureReligions.get(culture) ?? new Map<number, number>()
		counts.set(religion, (counts.get(religion) ?? 0) + 1)
		cultureReligions.set(culture, counts)
	}
	let multiFaith = 0
	let outside = 0
	let counted = 0
	for (const counts of cultureReligions.values()) {
		const total = [...counts.values()].reduce((a, b) => a + b, 0)
		const majority = Math.max(...counts.values())
		if (counts.size > 1) multiFaith++
		outside += total - majority
		counted += total
	}

	const candidates = religionPlacement.candidates
	const rows: PlacementCandidateRow[] = candidates.map((candidate) => ({
		province: candidate.province,
		urbanPopulation: candidate.urbanPopulation,
		localTechLevel: candidate.techLevel,
		cradle: candidate.cradle,
		draw: candidate.drawnType >= 0 ? TYPE_NAMES[candidate.drawnType] : null,
		outcome: candidate.outcome,
	}))
	const retained = candidates.filter(
		(candidate) => candidate.outcome !== "thinned",
	)
	const share = (map: Map<string, number>, total: number) =>
		Object.fromEntries(
			TYPE_NAMES.map((type) => [type, (map.get(type) ?? 0) / total]),
		)
	const timing = TIMING.flatten(world.timings ?? []).find(
		(entry) => entry.Stage === "religions",
	)
	const sizes = Array.from(religionSize).filter((size) => size > 0)
	return {
		leaderLevel,
		inhabitedProvinces: inhabited,
		candidates: rows,
		retainedCandidates: retained.length,
		expectedUniversalDraws: retained.reduce(
			(sum, candidate) =>
				sum + universalChance({ techLevel: candidate.techLevel }),
			0,
		),
		foundedCount: founderCount,
		folkCount: religionPlacement.folkCount,
		typeShareByProvince: share(provinceCount, inhabited),
		typeShareByResident: share(residentCount, totalResidents),
		topFourFamilyShareOfStateResidents: topFamilies / stateResidents,
		foragerViolations: violations,
		foragerProvincesCrossed: religionPlacement.foragerCrossed.length,
		foragerProvinces: foragers,
		foragerProvincesConverted: converted.size,
		foundedFaithsWithSeparateTerritories: separateFaiths,
		separateFoundedTerritories: separate,
		multiFaithCultureShare: multiFaith / cultureReligions.size,
		outsideMajorityShare: outside / counted,
		religionStageMs: timing?.ms ?? null,
		ck3Comparison: {
			universalLandShare: universalProvinces / inhabited,
			religionCount: sizes.length,
			familyCount: new Set(
				Array.from(religionSize, (size, religion) =>
					size > 0 ? religionFamilies[religion] : -1,
				).filter((family) => family >= 0),
			).size,
			topFiveReligionsLandShare:
				sizes
					.toSorted((a, b) => b - a)
					.slice(0, TOP_RELIGIONS)
					.reduce((a, b) => a + b, 0) / inhabited,
			provincesPerReligion: REPORT_STATISTICS.sizeDistribution({ sizes }),
			foundedProvincesPerReligion: REPORT_STATISTICS.sizeDistribution({
				sizes: Array.from(religionSize.slice(0, founderCount)),
			}),
		},
	}
}

function worldParams({ leaderLevel }: WorldParamsParams): GenesisParams {
	const seed = SEED_LABEL.resolveSeedLabel(SEED_LABEL_0UHXYS)
	if (seed === null) throw new Error("Seed label does not resolve")
	return {
		...DEFAULT_WORLD_PARAMS,
		seed,
		targetTechLevel: leaderLevel,
		tideLock: null,
	}
}

export const PLACEMENT_REPORT = { summarize, worldParams }
