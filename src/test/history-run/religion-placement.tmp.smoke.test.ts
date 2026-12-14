import { writeFileSync } from "node:fs"
import { expect, it } from "vitest"
import { RELIGION } from "@/model/history/sim/religion"
import { GENERATE_WORLD } from "@/model/pipelines/generate-world"
import { SEED_LABEL } from "@/model/shared/random/seed-label"
import { FARMING_WAY_OF_LIFE } from "@/model/society/farming/way-of-life"
import { DEFAULT_WORLD_PARAMS } from "@/ui/genesis/generation/defaults"

it("traces civilization religion in 0uhxys", () => {
	const seed = SEED_LABEL.resolveSeedLabel("0uhxys")!
	const world = GENERATE_WORLD.generateGenesisWorld({
		params: {
			...DEFAULT_WORLD_PARAMS,
			seed,
			targetTechLevel: 3.15,
			tideLock: null,
		},
	})
	const {
		religions,
		religionFamilies,
		religionTypes,
		provinces,
		population,
		urbanPopulation,
		farming,
		nations,
	} = world
	if (
		!religions ||
		!religionFamilies ||
		!religionTypes ||
		!provinces ||
		!population ||
		!urbanPopulation ||
		!farming ||
		!nations
	)
		throw new Error("Missing society")
	const familyCount = religionFamilies.reduce(
		(count, family) => Math.max(count, family + 1),
		0,
	)
	const familySeeds = Int32Array.from({ length: familyCount }, (_, family) =>
		religionFamilies.indexOf(family),
	)
	const currentSources = familySeeds.map(
		(religion) => religions.seeds[religion],
	)
	const alternateSources = currentSources.slice()
	const bestUrban = new Float32Array(familyCount)
	const people = new Float64Array(familyCount)
	const statePeople = new Float64Array(familyCount)
	const stateProvinces = new Int32Array(familyCount)
	const way = FARMING_WAY_OF_LIFE.wayOfLife({
		farming,
		graph: provinces,
		year: population.startYear,
		leaderLevel: 3.15,
	})
	for (let province = 0; province < provinces.count; province++) {
		const religion = religions.assignment[province]
		if (religion < 0) continue
		const family = religionFamilies[religion]
		if (family === undefined || family < 0) continue
		const residents =
			population.population[province] + urbanPopulation[province]
		people[family] += residents
		if (nations.sovereign[province] >= 0) {
			statePeople[family] += residents
			stateProvinces[family]++
		}
		if (urbanPopulation[province] > bestUrban[family]) {
			bestUrban[family] = urbanPopulation[province]
			alternateSources[family] = province
		}
	}
	const args = {
		religionFamilies,
		provincePopulation: population.population,
		agrarianShare: Float32Array.from(
			way.farm,
			(farm, province) => farm + way.herd[province],
		),
		provinceTechLevel: population.techLevel,
		seed,
	}
	const current = RELIGION.assignReligionTypes({
		...args,
		familySourceProvinces: currentSources,
	})
	const alternate = RELIGION.assignReligionTypes({
		...args,
		familySourceProvinces: alternateSources,
	})
	const rows = Array.from(familySeeds, (religion, family) => ({
		family,
		statePeople: Math.round(statePeople[family]),
		stateProvinces: stateProvinces[family],
		people: Math.round(people[family]),
		oldSource: currentSources[family],
		oldTL: population.techLevel[currentSources[family]],
		oldSourcePopulation: population.population[currentSources[family]],
		oldType: RELIGION.religionTypeNames[religionTypes[religion]],
		newSource: alternateSources[family],
		newTL: population.techLevel[alternateSources[family]],
		newSourceUrban: bestUrban[family],
		newType: RELIGION.religionTypeNames[alternate[religion]],
	})).sort((a, b) => b.statePeople - a.statePeople)
	const summarize = (key: "oldType" | "newType") =>
		Object.fromEntries(
			RELIGION.religionTypeNames.map((type) => [
				type,
				{
					families: rows.filter((row) => row[key] === type).length,
					statePeople: rows
						.filter((row) => row[key] === type)
						.reduce((sum, row) => sum + row.statePeople, 0),
					stateProvinces: rows
						.filter((row) => row[key] === type)
						.reduce((sum, row) => sum + row.stateProvinces, 0),
				},
			]),
		)
	writeFileSync(
		`stats/religion-placement-${process.env.GENESIS_RELIGION_PLACEMENT_PHASE}.json`,
		JSON.stringify(
			{
				seed,
				current: summarize("oldType"),
				alternate: summarize("newType"),
				top: rows.slice(0, 16),
			},
			null,
			2,
		),
	)
	if (process.env.GENESIS_RELIGION_PLACEMENT_PHASE === "baseline")
		expect(current).toEqual(religionTypes)
	else expect(alternate).toEqual(religionTypes)
}, 150000)
