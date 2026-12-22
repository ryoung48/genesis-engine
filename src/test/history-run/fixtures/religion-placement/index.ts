import { expect } from "vitest"
import { VEGETATION } from "@/model/climate/classification/vegetation"
import { CLASSIFICATION } from "@/model/geography/terrain/classification"
import { RELIGION } from "@/model/history/sim/religion"
import { RELIGION_PLACEMENT } from "@/model/history/sim/religion/placement"
import type {
	PlaceReligionsParams,
	ReligionPlacement,
} from "@/model/history/sim/religion/placement/types"
import type { ProvincePopulation } from "@/model/society/population/types"
import type { GenesisPartition, GenesisProvinces } from "@/model/society/types"
import type {
	CheckPlacementParams,
	FoundedPlacementParams,
	LineFixtureParams,
} from "@/test/history-run/fixtures/religion-placement/types"

const STEP_KM = 300
const RADIUS_KM = 6371
const PEOPLE = 1000
const SEED_SEARCH_LIMIT = 400
const FORAGER_MAJORITY = 0.5
const MAX_COST_KM = 1000

function partition(assignment: Int32Array): GenesisPartition {
	return { assignment } as GenesisPartition
}

function line(params: LineFixtureParams): PlaceReligionsParams {
	const { provinces: specs, gapsAfter, routes, leaderLevel, seed } = params
	const count = specs.length
	const neighbors = specs.map((_, index) =>
		[index - 1, index + 1].filter(
			(next) =>
				next >= 0 && next < count && !gapsAfter.includes(Math.min(index, next)),
		),
	)
	const adjOffset = new Int32Array(count + 1)
	for (let p = 0; p < count; p++)
		adjOffset[p + 1] = adjOffset[p] + neighbors[p].length
	const adjList = Int32Array.from(neighbors.flat())
	const provinces = {
		count,
		adjOffset,
		adjList,
		seeds: Int32Array.from({ length: count }, (_, p) => p),
		regionProvince: Int32Array.from({ length: count }, (_, p) => p),
	} as GenesisProvinces
	const r_xyz = new Float32Array(count * 3)
	specs.forEach((spec, p) => {
		const angle = (spec.positionKm ?? p * STEP_KM) / RADIUS_KM
		r_xyz[p * 3] = Math.cos(angle)
		r_xyz[p * 3 + 1] = Math.sin(angle)
	})
	const population = {
		population: Float32Array.from(specs, (spec) =>
			spec.kind === "empty" ? 0 : PEOPLE,
		),
		techLevel: Float32Array.from(
			specs,
			(spec) => spec.techLevel ?? leaderLevel,
		),
		startYear: 0,
	} as ProvincePopulation
	const cultureOf = Int32Array.from(specs, (spec) => spec.culture ?? 0)
	const cultureCount = Math.max(...cultureOf) + 1
	const heritageOfCulture = new Int32Array(cultureCount)
	specs.forEach((spec, p) => {
		heritageOfCulture[cultureOf[p]] = spec.heritage ?? 0
	})
	return {
		provinces,
		population,
		urbanPopulation: Float32Array.from(specs, (spec) => spec.urban ?? 0),
		wayOfLife: {
			forage: Float32Array.from(specs, (spec) =>
				spec.kind === "forager" ? 1 : 0,
			),
			farm: Float32Array.from(specs, (spec) => (spec.kind === "farm" ? 1 : 0)),
			herd: Float32Array.from(specs, (spec) => (spec.kind === "herd" ? 1 : 0)),
		},
		cultures: partition(cultureOf),
		heritages: partition(heritageOfCulture),
		settlerHome: null,
		routes,
		topography: new Uint8Array(count).fill(
			CLASSIFICATION.genesisTopographyLabels.indexOf("flat"),
		),
		vegetation: new Uint8Array(count).fill(
			VEGETATION.biomeLabels.indexOf("grasslands"),
		),
		coastal: new Uint8Array(count),
		riverVisible: new Uint8Array(count),
		r_xyz,
		planetRadiusKm: RADIUS_KM,
		leaderLevel,
		seed,
	}
}

function foundedPlacement({ fixture, founders }: FoundedPlacementParams): {
	params: PlaceReligionsParams
	placement: ReligionPlacement
} {
	for (let seed = 1; seed <= SEED_SEARCH_LIMIT; seed++) {
		const params = line({ ...fixture, seed })
		const placement = RELIGION_PLACEMENT.place(params)
		const { founderCount, foragerConverted } = placement.diagnostics
		if (founderCount === founders && foragerConverted.length === 0)
			return { params, placement }
	}
	throw new Error(
		`No seed founds exactly ${founders} faiths and converts no foragers`,
	)
}

function check({
	provinceCount,
	population,
	forage,
	placement,
}: CheckPlacementParams): void {
	const { religions, religionFamilies, religionTypes, diagnostics } = placement
	const { founderCount, cost } = diagnostics
	const animistic = RELIGION.religionTypeNames.indexOf("Animistic")
	expect(religionFamilies.length).toBe(religions.count)
	expect(religionTypes.length).toBe(religions.count)
	expect(religions.seeds.length).toBe(religions.count)
	for (let province = 0; province < provinceCount; province++) {
		const religion = religions.assignment[province]
		expect(religion >= 0).toBe(population[province] > 0)
		if (religion < 0) continue
		if (forage[province] > FORAGER_MAJORITY)
			expect(religionTypes[religion]).toBe(animistic)
		if (religion < founderCount)
			expect(cost[province]).toBeLessThanOrEqual(MAX_COST_KM)
	}
	for (let religion = 0; religion < religions.count; religion++)
		expect(religions.assignment[religions.seeds[religion]]).toBe(religion)
	const { lineageCount } = diagnostics
	expect(new Set(religionFamilies.slice(0, founderCount)).size).toBe(
		lineageCount,
	)
	for (let religion = 0; religion < religions.count; religion++) {
		const family = religionFamilies[religion]
		expect(family < lineageCount).toBe(religion < founderCount)
		if (religion >= founderCount) continue
		for (let other = 0; other < founderCount; other++)
			if (religionFamilies[other] === family)
				expect(religionTypes[other]).toBe(religionTypes[religion])
	}
}

export const RELIGION_PLACEMENT_FIXTURE = { line, foundedPlacement, check }
