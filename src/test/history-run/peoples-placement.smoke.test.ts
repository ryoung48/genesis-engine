import { mkdirSync, writeFileSync } from "node:fs"
import { describe, expect, it } from "vitest"
import { LANGUAGE_AREA } from "@/model/history/sim/language-area"
import { NESTED_PARTITION } from "@/model/history/sim/nested-partition"
import type {
	Ancestry,
	GrowParams,
} from "@/model/history/sim/nested-partition/types"
import type { TravelEdges } from "@/model/history/sim/travel-cost/types"
import { LANGUAGE } from "@/model/society/language/languages"
import { type LanguageNameContext, NAMES } from "@/model/society/language/names"
import { PEOPLES_FIXTURE } from "@/test/history-run/fixtures/peoples"
import type {
	AreaProvinceSpec,
	PeoplesProvinceSpec,
} from "@/test/history-run/fixtures/peoples/types"
import { PEOPLES_REPORT } from "@/test/history-run/report/peoples"
import { WORLD_CACHE } from "@/test/history-run/world-cache"
import { DEFAULT_WORLD_PARAMS } from "@/ui/genesis/generation/defaults"

const FARM: PeoplesProvinceSpec = { kind: "farm", terrain: "flat" }
const FORAGER: PeoplesProvinceSpec = { kind: "forager", terrain: "flat" }
const MOUNTAIN: PeoplesProvinceSpec = { kind: "farm", terrain: "mountains" }
const SEEDS = 200
const BORDER_RATIO = 1.5
const NEVER = 2147483647
const ROOTED_YEAR = -200
const RECENT_YEAR = -50
const WORLD_SEEDS = [51225652, 1]
const ROOTED = PEOPLES_FIXTURE.startYear - 100
const NAMED_CULTURES = 50
const WORLD_TECH_LEVELS = [2.35, 3.15]

function growLine(
	edges: TravelEdges,
	overrides: Partial<GrowParams> & Pick<GrowParams, "seed">,
) {
	const count = edges.adjOffset.length - 1
	return NESTED_PARTITION.grow({
		edges,
		parent: new Int32Array(count),
		parentCount: 1,
		perGroup: count / 2,
		population: new Float32Array(count).fill(1),
		nodeWeight: null,
		spacing: "hex",
		ancestry: null,
		fixed: null,
		...overrides,
	})
}

function borderRate(provinces: PeoplesProvinceSpec[], split: number): number {
	const edges = PEOPLES_FIXTURE.edges({ provinces, gapsAfter: [] })
	let straddling = 0
	let hits = 0
	for (let seed = 1; seed <= SEEDS; seed++) {
		const { assignment, seeds } = growLine(edges, { seed })
		if (Math.min(...seeds) > split || Math.max(...seeds) <= split) continue
		straddling++
		if (assignment[split] !== assignment[split + 1]) hits++
	}
	return hits / straddling
}

function islandAncestry(params: {
	contactYear: number
	predecessor: number
}): Ancestry {
	const predecessor = new Int32Array(10).fill(-1)
	predecessor[8] = params.predecessor
	predecessor[9] = 8
	const contactYear = new Int32Array(10).fill(ROOTED_YEAR)
	contactYear[8] = params.contactYear
	return { predecessor, contactYear, startYear: 0 }
}

describe("weighted peoples growth", () => {
	it("pulls borders onto a mountain bridge", () => {
		const mountain = [
			...PEOPLES_FIXTURE.repeat({ count: 10, spec: FARM }),
			MOUNTAIN,
			...PEOPLES_FIXTURE.repeat({ count: 10, spec: FARM }),
		]
		const plain = PEOPLES_FIXTURE.repeat({ count: 21, spec: FARM })
		const bridged = (specs: PeoplesProvinceSpec[]) =>
			(borderRate(specs, 9) + borderRate(specs, 10)) / 2
		expect(bridged(mountain)).toBeGreaterThan(bridged(plain) * BORDER_RATIO)
	})

	it("pulls borders onto a livelihood boundary", () => {
		const split = [
			...PEOPLES_FIXTURE.repeat({ count: 10, spec: FARM }),
			...PEOPLES_FIXTURE.repeat({ count: 10, spec: FORAGER }),
		]
		const plain = PEOPLES_FIXTURE.repeat({ count: 20, spec: FARM })
		expect(borderRate(split, 9)).toBeGreaterThan(
			borderRate(plain, 9) * BORDER_RATIO,
		)
	})

	it("is deterministic", () => {
		const edges = PEOPLES_FIXTURE.edges({
			provinces: PEOPLES_FIXTURE.repeat({ count: 30, spec: FARM }),
			gapsAfter: [],
		})
		const first = growLine(edges, { seed: 7, perGroup: 6 })
		const second = growLine(edges, { seed: 7, perGroup: 6 })
		expect(Array.from(second.assignment)).toEqual(Array.from(first.assignment))
		expect(Array.from(second.seeds)).toEqual(Array.from(first.seeds))
	})
})

describe("migration ancestry joins", () => {
	const edges = PEOPLES_FIXTURE.edges({
		provinces: PEOPLES_FIXTURE.repeat({ count: 10, spec: FARM }),
		gapsAfter: [7],
	})
	const grow = (ancestry: Ancestry, parent?: Int32Array) =>
		growLine(edges, {
			seed: 3,
			perGroup: 10,
			ancestry,
			parent: parent ?? new Int32Array(10),
			parentCount: parent ? 2 : 1,
		})

	it("joins an unseeded island to its rooted ancestor's group", () => {
		const { assignment, count } = grow(
			islandAncestry({ contactYear: ROOTED_YEAR, predecessor: 3 }),
		)
		expect(count).toBe(1)
		expect(assignment[8]).toBe(assignment[3])
		expect(assignment[9]).toBe(assignment[3])
	})

	it.each([
		{ name: "recent contact", contactYear: RECENT_YEAR, predecessor: 3 },
		{ name: "unknown contact", contactYear: NEVER, predecessor: 3 },
		{ name: "no predecessor", contactYear: ROOTED_YEAR, predecessor: -1 },
	])("keeps the island local with $name", ({ contactYear, predecessor }) => {
		const { assignment, seeds, count } = grow(
			islandAncestry({ contactYear, predecessor }),
		)
		expect(count).toBe(2)
		expect(assignment[8]).toBe(1)
		expect(assignment[9]).toBe(1)
		expect(seeds[1]).toBe(8)
	})

	it("keeps the island local when its ancestor lies in another parent", () => {
		const parent = new Int32Array(10)
		parent[3] = 1
		const { assignment } = grow(
			islandAncestry({ contactYear: ROOTED_YEAR, predecessor: 3 }),
			parent,
		)
		expect(assignment[8]).not.toBe(assignment[3])
		expect(assignment[8]).not.toBe(assignment[0])
	})
})

function areas(
	provinces: AreaProvinceSpec[],
	options: { gapsAfter?: number[]; seaRoutes?: [number, number][] } = {},
): Int32Array {
	return LANGUAGE_AREA.compute(
		PEOPLES_FIXTURE.areaLine({
			provinces,
			gapsAfter: options.gapsAfter ?? [],
			seaRoutes: options.seaRoutes ?? [],
		}),
	).assignment
}

describe("language areas", () => {
	const pair = (contactYear: number): AreaProvinceSpec[] => [
		{ culture: 0, heritage: 0, contactYear: ROOTED },
		{ culture: 1, heritage: 0, contactYear },
	]

	it("links cultures in contact for exactly 100 years", () => {
		const [a, b] = areas(pair(ROOTED))
		expect(a).toBe(b)
	})

	it.each([
		{ name: "recent", contactYear: ROOTED + 1 },
		{ name: "unknown", contactYear: NEVER },
	])("keeps $name contact in separate areas", ({ contactYear }) => {
		const [a, b] = areas(pair(contactYear))
		expect(a).not.toBe(b)
	})

	it("links across the sea only along a start-date route", () => {
		const provinces = pair(ROOTED)
		const [a, b] = areas(provinces, { gapsAfter: [0] })
		expect(a).not.toBe(b)
		const [c, d] = areas(provinces, { gapsAfter: [0], seaRoutes: [[0, 1]] })
		expect(c).toBe(d)
	})

	it("links through an intermediate culture but not a recent colony", () => {
		const assignment = areas([
			{ culture: 0, heritage: 0, contactYear: ROOTED },
			{ culture: 1, heritage: 0, contactYear: ROOTED },
			{ culture: 2, heritage: 0, contactYear: ROOTED },
			{ culture: 3, heritage: 0, contactYear: ROOTED + 50 },
		])
		expect(assignment[0]).toBe(assignment[2])
		expect(assignment[3]).not.toBe(assignment[0])
	})

	it("keeps every area inside one heritage", () => {
		const provinces: AreaProvinceSpec[] = Array.from(
			{ length: 12 },
			(_, index) => ({
				culture: Math.floor(index / 2),
				heritage: index < 6 ? 0 : 1,
				contactYear: ROOTED,
			}),
		)
		const assignment = areas(provinces)
		for (let culture = 0; culture < 6; culture++)
			for (let other = 0; other < 6; other++)
				if (assignment[culture] === assignment[other])
					expect(culture < 3).toBe(other < 3)
	})

	it("dialects culture speech from its area, and the area from its heritage", () => {
		const context: LanguageNameContext = {
			provinces: [{ culture: 0 }],
			cultures: [{ language: null, languageSeed: 13, heritage: 0, area: 0 }],
			heritages: [{ language: null, languageSeed: 7 }],
			languageAreas: [{ language: null, languageSeed: 11, heritage: 0 }],
			religions: [],
		}
		const heritage = LANGUAGE.spawn("heritage:7")
		const expected: LanguageNameContext = {
			...context,
			cultures: [
				{
					language: LANGUAGE.dialect(LANGUAGE.dialect(heritage, 11), 13),
					heritage: 0,
				},
			],
		}
		const name = NAMES.createNames(context).culture(0)
		expect(name).not.toMatch(/^Culture #/)
		expect(name).toBe(NAMES.createNames(expected).culture(0))
	})
})

describe("204k peoples", () => {
	it.each(
		WORLD_SEEDS.flatMap((seed) =>
			WORLD_TECH_LEVELS.map((targetTechLevel) => ({ seed, targetTechLevel })),
		),
	)("nests seed $seed at TL $targetTechLevel", ({ seed, targetTechLevel }) => {
		const world = WORLD_CACHE.generate({
			params: {
				...DEFAULT_WORLD_PARAMS,
				seed,
				targetTechLevel,
				tideLock: null,
			},
		})
		const { provinces, population, cultures, heritages } = world
		const languages = world.languages
		if (!provinces || !population || !cultures || !heritages)
			throw new Error("World has no peoples")
		if (!languages) throw new Error("World has no languages")
		for (let culture = 0; culture < cultures.count; culture++) {
			const area = languages.assignment[culture]
			expect(area).toBeGreaterThanOrEqual(0)
		}
		const shifted = new Set(
			world.languageShift?.shifts.map((entry) => entry.culture),
		)
		for (let culture = 0; culture < cultures.count; culture++)
			expect(
				heritages.assignment[languages.seeds[languages.assignment[culture]]] ===
					heritages.assignment[culture],
			).toBe(!shifted.has(culture))
		const names = NAMES.createWorldNames(world)
		const cloned = NAMES.createWorldNames(
			structuredClone({
				provinces,
				cultures,
				heritages,
				languages,
				religions: world.religions,
			}),
		)
		expect(structuredClone(world.holySites)).toEqual(world.holySites)
		expect(world.holySites).toBeDefined()
		for (let culture = 0; culture < NAMED_CULTURES; culture++)
			expect(cloned.culture(culture)).toBe(names.culture(culture))
		for (
			let heritage = 0;
			heritage < Math.min(heritages.count, NAMED_CULTURES);
			heritage++
		)
			expect(cloned.heritage(heritage)).toBe(names.heritage(heritage))
		const heritageOf = (province: number) =>
			heritages.assignment[cultures.assignment[province]]
		for (let province = 0; province < provinces.count; province++) {
			if (!(population.population[province] > 0)) continue
			expect(cultures.assignment[province]).toBeGreaterThanOrEqual(0)
			expect(heritageOf(province)).toBeGreaterThanOrEqual(0)
		}
		for (let culture = 0; culture < cultures.count; culture++)
			expect(cultures.assignment[cultures.seeds[culture]]).toBe(culture)
		for (let heritage = 0; heritage < heritages.count; heritage++)
			expect(heritages.assignment[heritages.seeds[heritage]]).toBe(heritage)
		const report = PEOPLES_REPORT.summarize({
			world,
			layers: [
				{ name: "cultures", assignment: cultures.assignment },
				{
					name: "heritages",
					assignment: Int32Array.from(cultures.assignment, (culture) =>
						culture >= 0 ? heritages.assignment[culture] : -1,
					),
				},
				{
					name: "languages",
					assignment: Int32Array.from(cultures.assignment, (culture) =>
						culture >= 0 ? languages.assignment[culture] : -1,
					),
				},
			],
		})
		mkdirSync("stats/placement", { recursive: true })
		writeFileSync(
			`stats/placement/peoples-${seed}-${targetTechLevel}.json`,
			JSON.stringify(report, null, 2),
		)
	}, 300_000)
})
