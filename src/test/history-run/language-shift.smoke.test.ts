import { mkdirSync, writeFileSync } from "node:fs"
import { describe, expect, it } from "vitest"
import { LANGUAGE_AREA } from "@/model/history/sim/language-area"
import type { ComputeLanguageAreasParams } from "@/model/history/sim/language-area/types"
import { LANGUAGE_SHIFT } from "@/model/history/sim/language-shift"
import { LANGUAGE } from "@/model/society/language/languages"
import { NAMES } from "@/model/society/language/names"
import { PEOPLES_FIXTURE } from "@/test/history-run/fixtures/peoples"
import type { AreaProvinceSpec } from "@/test/history-run/fixtures/peoples/types"
import { PEOPLES_REPORT } from "@/test/history-run/report/peoples"
import { WORLD_CACHE } from "@/test/history-run/world-cache"
import { DEFAULT_WORLD_PARAMS } from "@/ui/genesis/generation/defaults"

const ROOTED = PEOPLES_FIXTURE.startYear - 100
const WORLD_SEEDS = [51225652, 1]
const WORLD_TECH_LEVELS = [2.35, 3.15]
const HOST_CULTURES = 9
const SHIFTED_CULTURE_SHARE = 0.114

function hostProvinces(): AreaProvinceSpec[] {
	return Array.from({ length: HOST_CULTURES }, (_, culture) => ({
		culture,
		heritage: 0,
		contactYear: ROOTED,
	}))
}

function shiftOf(params: ComputeLanguageAreasParams) {
	const areas = LANGUAGE_AREA.compute(params)
	return { areas, ...LANGUAGE_SHIFT.apply({ params, areas }) }
}

function enclave(options: {
	contactYear?: number
	seaRoutes?: [number, number][]
	extraNeighbour?: boolean
	size?: number
}) {
	const size = options.size ?? 1
	const provinces: AreaProvinceSpec[] = [
		...hostProvinces(),
		...Array.from({ length: size }, () => ({
			culture: HOST_CULTURES,
			heritage: 1,
			contactYear: options.contactYear ?? ROOTED,
		})),
		...(options.extraNeighbour
			? [{ culture: HOST_CULTURES + 1, heritage: 2, contactYear: ROOTED }]
			: []),
	]
	return PEOPLES_FIXTURE.areaLine({
		provinces,
		gapsAfter: [],
		seaRoutes: options.seaRoutes ?? [],
	})
}

function repeated(route: [number, number], count: number): [number, number][] {
	return Array.from({ length: count }, () => route)
}

describe("language shift selection", () => {
	it("moves an enclave of another heritage into the surrounding area", () => {
		const params = enclave({})
		const { areas, languages, diagnostics } = shiftOf(params)
		const host = areas.assignment[0]
		const own = areas.assignment[HOST_CULTURES]
		expect(host).not.toBe(own)
		expect(diagnostics.shifts.map((entry) => entry.culture)).toEqual([
			HOST_CULTURES,
		])
		expect(languages.assignment[HOST_CULTURES]).toBe(languages.assignment[0])
		expect(params.heritages.assignment[HOST_CULTURES]).toBe(1)
		expect(languages.count).toBe(areas.count - 1)
	})

	it("leaves cultures and heritages untouched", () => {
		const params = enclave({})
		const before = JSON.stringify({
			cultures: Array.from(params.cultures.assignment),
			heritages: Array.from(params.heritages.assignment),
			seeds: Array.from(params.cultures.seeds),
		})
		shiftOf(params)
		expect(
			JSON.stringify({
				cultures: Array.from(params.cultures.assignment),
				heritages: Array.from(params.heritages.assignment),
				seeds: Array.from(params.cultures.seeds),
			}),
		).toBe(before)
	})

	it("keeps an enclave whose contact is 99 years old", () => {
		const { diagnostics } = shiftOf(enclave({ contactYear: ROOTED + 1 }))
		expect(diagnostics.shifts).toEqual([])
	})

	it.each([
		{ name: "49 %", sea: 48, other: 50, shifted: false },
		{ name: "50 %", sea: 49, other: 49, shifted: true },
	])("handles a contact share of $name", ({ sea, other, shifted }) => {
		const enclaveCulture = HOST_CULTURES
		const hostEdge = HOST_CULTURES - 1
		const enclaveProvince = HOST_CULTURES
		const otherProvince = HOST_CULTURES + 1
		const { diagnostics } = shiftOf(
			enclave({
				extraNeighbour: true,
				seaRoutes: [
					...repeated([enclaveProvince, hostEdge], sea),
					...repeated([enclaveProvince, otherProvince], other),
				],
			}),
		)
		expect(
			diagnostics.shifts.some((entry) => entry.culture === enclaveCulture),
		).toBe(shifted)
	})

	it("keeps an enclave whose own area is larger", () => {
		const { diagnostics } = shiftOf(enclave({ size: HOST_CULTURES + 1 }))
		expect(
			diagnostics.shifts.some((entry) => entry.culture === HOST_CULTURES),
		).toBe(false)
	})

	it.each([
		{ name: "border culture second", border: 9, inner: 10 },
		{ name: "border culture first", border: 10, inner: 9 },
	])("never moves the seed of a multi-culture area ($name)", ({
		border,
		inner,
	}) => {
		const params = PEOPLES_FIXTURE.areaLine({
			provinces: [
				...hostProvinces(),
				{ culture: border, heritage: 1, contactYear: ROOTED },
				{ culture: inner, heritage: 1, contactYear: ROOTED },
			],
			gapsAfter: [],
			seaRoutes: [],
		})
		const { areas, languages, diagnostics } = shiftOf(params)
		const own = areas.assignment[border]
		expect(areas.assignment[inner]).toBe(own)
		const moved = diagnostics.shifts.some((entry) => entry.culture === border)
		expect(moved).toBe(areas.seeds[own] !== border)
		for (const entry of diagnostics.shifts)
			expect(areas.seeds[entry.fromArea]).not.toBe(entry.culture)
		expect(languages.assignment[inner]).not.toBe(languages.assignment[0])
	})

	it("shifts the highest pressure first, ties to the lower culture", () => {
		const params = PEOPLES_FIXTURE.areaLine({
			provinces: [
				...hostProvinces(),
				{ culture: 9, heritage: 1, contactYear: ROOTED },
				{ culture: 9, heritage: 1, contactYear: ROOTED },
				{ culture: 10, heritage: 2, contactYear: ROOTED },
				{ culture: 11, heritage: 3, contactYear: ROOTED },
			],
			gapsAfter: [8, 10, 11],
			seaRoutes: [
				[9, 8],
				[11, 8],
				[12, 8],
			],
		})
		const { diagnostics } = shiftOf(params)
		expect(diagnostics.eligibleCount).toBe(3)
		expect(diagnostics.shifts.map((entry) => entry.culture)).toEqual([10])
		expect(diagnostics.shifts.length).toBe(
			Math.floor(SHIFTED_CULTURE_SHARE * params.cultures.count),
		)
	})

	it("removes an emptied area and keeps the others' identity seeds", () => {
		const { areas, languages, diagnostics } = shiftOf(enclave({}))
		const emptied = diagnostics.shifts[0].fromArea
		const kept = Array.from({ length: areas.count }, (_, area) => area).filter(
			(area) => area !== emptied,
		)
		expect(Array.from(languages.languageSeeds ?? [])).toEqual(
			kept.map((area) => areas.languageSeeds?.[area]),
		)
		expect(Array.from(languages.nameSeeds ?? [])).toEqual(
			kept.map((area) => areas.nameSeeds?.[area]),
		)
		expect(Array.from(languages.seeds)).toEqual(
			kept.map((area) => areas.seeds[area]),
		)
	})

	it("is byte identical across runs", () => {
		const first = shiftOf(enclave({}))
		const second = shiftOf(enclave({}))
		expect(Array.from(second.languages.assignment)).toEqual(
			Array.from(first.languages.assignment),
		)
		expect(Array.from(second.languages.colors)).toEqual(
			Array.from(first.languages.colors),
		)
		expect(second.diagnostics).toEqual(first.diagnostics)
	})

	it("names a shifted culture as a dialect of the adopted area", () => {
		const params = enclave({})
		const { areas, languages } = shiftOf(params)
		const culture = HOST_CULTURES
		const count = params.cultures.count
		const cultures = {
			...params.cultures,
			languageSeeds: Int32Array.from({ length: count }, (_, c) => 100 + c),
			nameSeeds: Int32Array.from({ length: count }, (_, c) => 200 + c),
		}
		const heritages = {
			...params.heritages,
			languageSeeds: Int32Array.from(
				{ length: params.heritages.count },
				(_, h) => 300 + h,
			),
			nameSeeds: Int32Array.from(
				{ length: params.heritages.count },
				(_, h) => 400 + h,
			),
		}
		const named = (partition: typeof languages) =>
			NAMES.createWorldNames({
				provinces: { count: 0 } as never,
				cultures,
				heritages,
				languages: partition,
			}).culture(culture)
		const area = languages.assignment[culture]
		const heritage = params.heritages.assignment[languages.seeds[area]]
		const language = LANGUAGE.dialect(
			LANGUAGE.dialect(
				LANGUAGE.spawn(`heritage:${heritages.languageSeeds[heritage]}`),
				languages.languageSeeds?.[area] ?? 0,
			),
			cultures.languageSeeds[culture],
		)
		const expected = NAMES.createNames({
			provinces: [],
			cultures: Array.from({ length: culture + 1 }, (_, c) => ({
				language: c === culture ? language : null,
				nameSeed: cultures.nameSeeds[c],
			})),
			religions: [],
		}).culture(culture)
		expect(named(languages)).toBe(expected)
		expect(named(areas)).not.toBe(expected)
	})
})

describe("204k language shift", () => {
	it.each(
		WORLD_SEEDS.flatMap((seed) =>
			WORLD_TECH_LEVELS.map((targetTechLevel) => ({ seed, targetTechLevel })),
		),
	)("shifts cultures in seed $seed at TL $targetTechLevel", ({
		seed,
		targetTechLevel,
	}) => {
		const world = WORLD_CACHE.generate({
			params: {
				...DEFAULT_WORLD_PARAMS,
				seed,
				targetTechLevel,
				tideLock: null,
			},
		})
		const { cultures, heritages, languages, languageShift } = world
		if (!cultures || !heritages || !languages || !languageShift)
			throw new Error("World has no language shift")
		const shifted = new Map(
			languageShift.shifts.map((entry) => [entry.culture, entry]),
		)
		for (let culture = 0; culture < cultures.count; culture++) {
			const area = languages.assignment[culture]
			expect(area).toBeGreaterThanOrEqual(0)
			const same =
				heritages.assignment[languages.seeds[area]] ===
				heritages.assignment[culture]
			expect(same).toBe(!shifted.has(culture))
		}
		for (let area = 0; area < languages.count; area++)
			expect(languages.size[area]).toBeGreaterThan(0)
		expect(languageShift.shifts.length).toBeLessThanOrEqual(
			Math.floor(SHIFTED_CULTURE_SHARE * cultures.count),
		)
		expect(languages.count).toBeLessThanOrEqual(languageShift.areaCountBefore)
		mkdirSync("stats/placement", { recursive: true })
		writeFileSync(
			`stats/placement/language-shift-${seed}-${targetTechLevel}.json`,
			JSON.stringify(PEOPLES_REPORT.languageShift(world), null, 2),
		)
	}, 300_000)
})
