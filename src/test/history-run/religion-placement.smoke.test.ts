import { mkdirSync, writeFileSync } from "node:fs"
import { describe, expect, it } from "vitest"
import { SIM_DERIVE } from "@/model/history/sim/derive"
import { SIM_RECORD } from "@/model/history/sim/record"
import { RELIGION } from "@/model/history/sim/religion"
import { RELIGION_BASELINE } from "@/model/history/sim/religion/baseline"
import { RELIGION_GENDER } from "@/model/history/sim/religion/gender"
import { RELIGION_PLACEMENT } from "@/model/history/sim/religion/placement"
import type { ReligionPlacement } from "@/model/history/sim/religion/placement/types"
import { RELIGION_DOCTRINE } from "@/model/people/doctrine"
import { IMPORT_HEIGHTMAP } from "@/model/pipelines/import-heightmap"
import { TRANSPORT } from "@/model/society/infrastructure/transport"
import type { Route } from "@/model/society/infrastructure/transport/types"
import { loadEarthGrayscale } from "@/test/earth/assets"
import { RELIGION_PLACEMENT_FIXTURE } from "@/test/history-run/fixtures/religion-placement"
import type {
	LineFixtureParams,
	ProvinceSpec,
} from "@/test/history-run/fixtures/religion-placement/types"
import { PLACEMENT_REPORT } from "@/test/history-run/report/religion-placement"
import { WORLD_CACHE } from "@/test/history-run/world-cache"
import { DEFAULT_WORLD_PARAMS } from "@/ui/genesis/generation/defaults"

const ANIMISTIC = RELIGION.religionTypeNames.indexOf("Animistic")
const TYPE_SHARE_TOLERANCE = 0.03
const TOP_TL = 7.8
const EARTH_SEED = 14963991

const CITY: ProvinceSpec = { kind: "farm", urban: 50_000 }
const FARM: ProvinceSpec = { kind: "farm" }
const HERD: ProvinceSpec = { kind: "herd" }
const FORAGER: ProvinceSpec = { kind: "forager" }
const EMPTY: ProvinceSpec = { kind: "empty" }

const BASE: Pick<LineFixtureParams, "gapsAfter" | "routes" | "leaderLevel"> = {
	gapsAfter: [],
	routes: [],
	leaderLevel: TOP_TL,
}

function road({
	from,
	to,
	kind,
}: {
	from: number
	to: number
	kind: Route["kind"]
}): Route {
	const path: number[] = []
	for (let region = from; region <= to; region++) path.push(region)
	return { fromProvince: from, toProvince: to, kind, pathRegions: path }
}

function place({
	provinces,
	founders,
	extra,
}: {
	provinces: ProvinceSpec[]
	founders: number
	extra: Partial<typeof BASE>
}) {
	const { params, placement } = RELIGION_PLACEMENT_FIXTURE.foundedPlacement({
		fixture: { ...BASE, ...extra, provinces },
		founders,
	})
	RELIGION_PLACEMENT_FIXTURE.check({
		provinceCount: provinces.length,
		population: params.population.population,
		forage: params.wayOfLife.forage,
		placement,
	})
	return { params, placement }
}

function religionAt({
	placement,
	province,
}: {
	placement: ReligionPlacement
	province: number
}): number {
	return placement.religions.assignment[province]
}

function snapshot(placement: ReligionPlacement): string {
	const { religions, diagnostics } = placement
	return JSON.stringify([
		Array.from(religions.assignment),
		Array.from(religions.seeds),
		Array.from(religions.colors),
		Array.from(religions.languageSeeds),
		Array.from(religions.nameSeeds),
		Array.from(placement.religionFamilies),
		Array.from(placement.religionTypes),
		diagnostics.candidates,
		Array.from(diagnostics.cost),
		Array.from(diagnostics.foragerCrossed),
	])
}

describe("synthetic placement", () => {
	it("keeps a forager frontier Animistic inside the culture of a founded faith", () => {
		const { placement } = place({
			provinces: [CITY, FARM, FARM, FORAGER, FORAGER, FORAGER],
			founders: 1,
			extra: {},
		})
		const founder = religionAt({ placement, province: 0 })
		expect(founder).toBe(0)
		expect(religionAt({ placement, province: 2 })).toBe(founder)
		for (const province of [3, 4, 5]) {
			const religion = religionAt({ placement, province })
			expect(religion).not.toBe(founder)
			expect(placement.religionTypes[religion]).toBe(ANIMISTIC)
		}
		expect(Array.from(placement.diagnostics.foragerCrossed)).toContain(3)
	})

	it("converts more forager peoples as the leading tech level rises", () => {
		const provinces = [
			CITY,
			FARM,
			...Array.from({ length: 60 }, (_, k) => ({
				...FORAGER,
				culture: 1 + Math.floor(k / 2),
			})),
		]
		const at = (leaderLevel: number) => {
			const params = RELIGION_PLACEMENT_FIXTURE.line({
				...BASE,
				leaderLevel,
				provinces,
				seed: 1,
			})
			const { religions, religionTypes, diagnostics } =
				RELIGION_PLACEMENT.place(params)
			const converted = new Set(diagnostics.foragerConverted)
			for (let p = 2; p < provinces.length; p++) {
				if (converted.has(p))
					expect(religions.assignment[p]).toBeLessThan(diagnostics.founderCount)
				else expect(religionTypes[religions.assignment[p]]).toBe(ANIMISTIC)
			}
			return converted
		}
		expect(at(4.1).size).toBe(0)
		const early = at(6.1)
		const late = at(7.8)
		expect(early.size / 60).toBeGreaterThan(0.05)
		expect(early.size / 60).toBeLessThan(0.45)
		expect(late.size / 60).toBeGreaterThan(0.7)
		for (const province of early) expect(late.has(province)).toBe(true)
	})

	it("lets a faith cross a culture border and leaves the culture with several faiths", () => {
		const second: ProvinceSpec = { ...FARM, culture: 1 }
		const { params, placement } = place({
			provinces: [CITY, FARM, second, second, second, second],
			founders: 1,
			extra: {},
		})
		const founder = religionAt({ placement, province: 0 })
		for (const province of [1, 2, 3])
			expect(religionAt({ placement, province })).toBe(founder)
		expect(params.cultures.assignment[2]).not.toBe(
			params.cultures.assignment[0],
		)
		const faiths = new Set(
			[2, 3, 4, 5].map((province) => religionAt({ placement, province })),
		)
		expect(faiths.size).toBe(2)
		expect(faiths.has(founder)).toBe(true)
	})

	it("reaches farmland beyond a forager belt over land and keeps the belt Animistic", () => {
		const { placement } = place({
			provinces: [CITY, FARM, { ...FORAGER, urban: 90_000 }, FARM, FARM],
			founders: 1,
			extra: {},
		})
		const founder = religionAt({ placement, province: 0 })
		expect(religionAt({ placement, province: 3 })).toBe(founder)
		expect(religionAt({ placement, province: 4 })).not.toBe(founder)
		const belt = religionAt({ placement, province: 2 })
		expect(belt).not.toBe(founder)
		expect(placement.religionTypes[belt]).toBe(ANIMISTIC)
		expect(Array.from(placement.diagnostics.foragerCrossed)).toContain(2)
		expect(
			placement.diagnostics.candidates.some(
				(candidate) => candidate.province === 2,
			),
		).toBe(false)
	})

	it("reaches farmland beyond a wide forager belt only along a road across it", () => {
		const provinces = [CITY, FARM, FORAGER, FORAGER, FORAGER, FARM, FARM]
		const without = place({ provinces, founders: 1, extra: {} })
		const founderWithout = religionAt({
			placement: without.placement,
			province: 0,
		})
		expect(religionAt({ placement: without.placement, province: 5 })).not.toBe(
			founderWithout,
		)
		const withRoad = place({
			provinces,
			founders: 1,
			extra: {
				routes: [road({ from: 1, to: 5, kind: TRANSPORT.ROUTE_LAND_MAJOR })],
			},
		})
		const { placement } = withRoad
		const founder = religionAt({ placement, province: 0 })
		expect(religionAt({ placement, province: 5 })).toBe(founder)
		expect(religionAt({ placement, province: 6 })).toBe(founder)
		for (const province of [2, 3, 4]) {
			const belt = religionAt({ placement, province })
			expect(belt).not.toBe(founder)
			expect(placement.religionTypes[belt]).toBe(ANIMISTIC)
		}
	})

	it.each([
		4, 6,
	])("keeps the belt Animistic and the far side eligible at local tech level %f", (techLevel) => {
		const withTech = (spec: ProvinceSpec): ProvinceSpec => ({
			...spec,
			techLevel,
		})
		const { placement } = place({
			provinces: [CITY, FARM, FORAGER, FARM, FARM].map(withTech),
			founders: 1,
			extra: {},
		})
		const founder = religionAt({ placement, province: 0 })
		expect(religionAt({ placement, province: 3 })).toBe(founder)
		const belt = religionAt({ placement, province: 2 })
		expect(placement.religionTypes[belt]).toBe(ANIMISTIC)
		const far = religionAt({ placement, province: 4 })
		if (techLevel >= 5) expect(placement.religionTypes[far]).not.toBe(ANIMISTIC)
	})

	it("bleeds a larger faith into a smaller neighbour and never into uninhabited land", () => {
		const provinces: ProvinceSpec[] = [
			{ ...CITY, positionKm: 0 },
			...Array.from({ length: 8 }, (_, index) => ({
				...FARM,
				positionKm: (index + 1) * 150,
			})),
			{ ...EMPTY, positionKm: 1350 },
			{ ...CITY, positionKm: 1500 },
			{ ...FARM, positionKm: 1650 },
			{ ...FARM, positionKm: 1800 },
		]
		let bled = 0
		for (let seed = 1; seed <= 60; seed++) {
			const params = RELIGION_PLACEMENT_FIXTURE.line({
				...BASE,
				provinces,
				seed,
			})
			const { religions } = RELIGION_PLACEMENT.place(params)
			const { adjOffset, adjList } = params.provinces
			const { blendSecondary, blendWeight, assignment, size } = religions
			if (!blendSecondary || !blendWeight) throw new Error("no religion blend")
			for (let province = 0; province < provinces.length; province++) {
				const secondary = blendSecondary[province]
				if (assignment[province] < 0) {
					expect(secondary).toBe(-1)
					continue
				}
				if (secondary < 0) continue
				bled++
				expect(secondary).not.toBe(assignment[province])
				expect(size[secondary]).toBeGreaterThan(size[assignment[province]])
				expect(blendWeight[province]).toBeGreaterThan(0)
				const neighbors: number[] = []
				for (let j = adjOffset[province]; j < adjOffset[province + 1]; j++)
					neighbors.push(assignment[adjList[j]])
				expect(neighbors).toContain(secondary)
			}
		}
		expect(bled).toBeGreaterThan(0)
	})

	it("steers source types toward the leading tech level's odds", () => {
		const provinces: ProvinceSpec[] = Array.from({ length: 6 }, (_, index) => ({
			...CITY,
			positionKm: index * 1100,
		}))
		const universal = (type: number) => type >= 2
		const counts = { low: 0, high: 0, highAnimistic: 0 }
		for (let seed = 1; seed <= 30; seed++) {
			const [low, high] = [1, TOP_TL].map((leaderLevel) =>
				RELIGION_PLACEMENT.place(
					RELIGION_PLACEMENT_FIXTURE.line({
						...BASE,
						leaderLevel,
						provinces,
						seed,
					}),
				),
			)
			expect(low.diagnostics.founderCount).toBe(6)
			counts.low += Array.from(low.religionTypes).filter(universal).length
			counts.high += Array.from(high.religionTypes).filter(universal).length
			counts.highAnimistic += Array.from(high.religionTypes).filter(
				(type) => type === ANIMISTIC,
			).length
		}
		expect(counts.high).toBeGreaterThan(counts.low)
		expect(counts.highAnimistic).toBe(0)
	})

	it.each([
		{ name: "the larger settlement", a: 45_000, b: 60_000, winner: 4 },
		{ name: "the larger settlement", a: 60_000, b: 45_000, winner: 0 },
		{
			name: "the lower province id on equal settlements",
			a: 50_000,
			b: 50_000,
			winner: 0,
		},
	])("gives an equal-cost province to $name ($a v $b)", ({ a, b, winner }) => {
		const provinces: ProvinceSpec[] = [
			{ ...CITY, urban: a, positionKm: -600 },
			{ ...FARM, positionKm: -300 },
			{ ...FARM, positionKm: 0 },
			{ ...FARM, positionKm: 300 },
			{ ...CITY, urban: b, positionKm: 600 },
		]
		const { placement } = place({ provinces, founders: 2, extra: {} })
		const religion = religionAt({ placement, province: 2 })
		expect(placement.religions.seeds[religion]).toBe(winner)
		expect(placement.diagnostics.cost[2]).toBeCloseTo(600, 0)
	})

	it("reaches an island only over a start-date sea route", () => {
		const provinces = [CITY, FARM, FARM, FARM]
		const isolated = place({
			provinces,
			founders: 1,
			extra: { gapsAfter: [1] },
		}).placement
		const founder = religionAt({ placement: isolated, province: 0 })
		expect(religionAt({ placement: isolated, province: 1 })).toBe(founder)
		const island = religionAt({ placement: isolated, province: 2 })
		expect(island).toBeGreaterThanOrEqual(isolated.diagnostics.founderCount)
		expect(religionAt({ placement: isolated, province: 3 })).toBe(island)
		const linked = place({
			provinces,
			founders: 1,
			extra: {
				gapsAfter: [1],
				routes: [road({ from: 1, to: 2, kind: TRANSPORT.ROUTE_SEA })],
			},
		}).placement
		for (const province of [1, 2, 3])
			expect(religionAt({ placement: linked, province })).toBe(
				religionAt({ placement: linked, province: 0 }),
			)
	})

	const FOLK_LAYOUT: ProvinceSpec[] = [
		CITY,
		FARM,
		FARM,
		FARM,
		FARM,
		HERD,
		FORAGER,
		{ ...FARM, culture: 1, heritage: 1 },
		EMPTY,
		{ ...FARM, culture: 1, heritage: 1 },
	]

	it("joins a same-type source within faith reach to the earlier source's family", () => {
		const provinces: ProvinceSpec[] = [
			{ ...CITY, urban: 60_000, positionKm: 0 },
			{ ...FARM, positionKm: 350 },
			{ ...CITY, urban: 45_000, positionKm: 700 },
			{ ...FARM, positionKm: 1050 },
			{ ...CITY, urban: 2_000_000, positionKm: 5000 },
		]
		const seen = { same: 0, different: 0 }
		for (let seed = 1; seed <= 200; seed++) {
			const placement = RELIGION_PLACEMENT.place(
				RELIGION_PLACEMENT_FIXTURE.line({
					...BASE,
					gapsAfter: [3],
					provinces,
					seed,
				}),
			)
			const head = religionAt({ placement, province: 0 })
			const other = religionAt({ placement, province: 2 })
			expect(head).not.toBe(other)
			const outcomes = placement.diagnostics.candidates
				.filter((candidate) => candidate.province < 4)
				.map((candidate) => candidate.outcome)
			const sameFamily =
				placement.religionFamilies[head] === placement.religionFamilies[other]
			if (placement.religionTypes[head] === placement.religionTypes[other]) {
				seen.same++
				expect(sameFamily).toBe(true)
				expect(outcomes).toEqual(["founded", "branch"])
			} else {
				seen.different++
				expect(sameFamily).toBe(false)
				expect(outcomes).toEqual(["founded", "founded"])
			}
		}
		expect(seen.same).toBeGreaterThan(0)
		expect(seen.different).toBeGreaterThan(0)
	})

	it("absorbs a founder within half the faith reach of an earlier one", () => {
		const provinces: ProvinceSpec[] = [
			{ ...CITY, urban: 60_000, techLevel: 3, positionKm: 0 },
			{ ...FARM, techLevel: 3, positionKm: 150 },
			{ ...CITY, urban: 45_000, techLevel: 3, positionKm: 300 },
		]
		let checked = 0
		for (let seed = 1; seed <= 200; seed++) {
			const placement = RELIGION_PLACEMENT.place(
				RELIGION_PLACEMENT_FIXTURE.line({ ...BASE, provinces, seed }),
			)
			const outcomes = placement.diagnostics.candidates.map(
				(candidate) => candidate.outcome,
			)
			if (outcomes.join() !== "founded,absorbed") continue
			checked++
			expect(placement.diagnostics.founderCount).toBe(1)
			expect(religionAt({ placement, province: 2 })).toBe(
				religionAt({ placement, province: 0 }),
			)
		}
		expect(checked).toBeGreaterThan(0)
	})

	it("folds a small folk enclave into the nearest folk religion of its livelihood", () => {
		const { placement } = place({
			provinces: [FORAGER, FORAGER, FORAGER, FORAGER, CITY, FARM, FORAGER],
			founders: 1,
			extra: {},
		})
		const founder = religionAt({ placement, province: 4 })
		expect(religionAt({ placement, province: 5 })).toBe(founder)
		expect(religionAt({ placement, province: 6 })).not.toBe(founder)
		expect(religionAt({ placement, province: 6 })).toBe(
			religionAt({ placement, province: 0 }),
		)
	})

	it("gives uncovered land folk faiths split by livelihood, grouped with same-type neighbours", () => {
		const { placement } = place({
			provinces: FOLK_LAYOUT,
			founders: 1,
			extra: {},
		})
		const founderCount = placement.diagnostics.founderCount
		const at = (province: number) => religionAt({ placement, province })
		const family = (province: number) =>
			placement.religionFamilies[at(province)]
		for (const province of [4, 5, 6, 7, 9])
			expect(at(province)).toBeGreaterThanOrEqual(founderCount)
		const type = (province: number) => placement.religionTypes[at(province)]
		expect(new Set([at(4), at(5), at(6)]).size).toBe(3)
		expect(family(4) === family(5)).toBe(type(4) === type(5))
		expect(family(6)).not.toBe(family(4))
		expect(family(6)).not.toBe(family(5))
		expect(placement.religionTypes[at(6)]).toBe(ANIMISTIC)
		expect(placement.religionTypes[at(4)]).not.toBe(ANIMISTIC)
		expect(placement.religionTypes[at(5)]).not.toBe(ANIMISTIC)
		expect(at(7)).not.toBe(at(9))
		expect(family(9)).not.toBe(family(4))
		expect(family(4)).not.toBe(family(0))
		expect(at(8)).toBe(-1)
		expect(placement.diagnostics.folkCount).toBe(
			placement.religions.count - founderCount,
		)
	})

	it("takes a family's dominant type, ties to its first member", () => {
		const familyTypes = RELIGION_BASELINE.familyTypes({
			religionTypes: Uint8Array.of(3, 1, 1, 0, 2, 4),
			religionFamilies: Int32Array.of(0, 0, 0, 1, 1, 2),
		})
		expect(Array.from(familyTypes)).toEqual([1, 0, 4])
	})

	it("keeps each family to one type and shares its baseline", () => {
		const { placement } = place({
			provinces: FOLK_LAYOUT,
			founders: 1,
			extra: {},
		})
		const { religionFamilies, religionTypes } = placement
		const typeOfFamily = new Map<number, number>()
		religionFamilies.forEach((family, religion) => {
			const type = typeOfFamily.get(family) ?? religionTypes[religion]
			typeOfFamily.set(family, type)
			expect(religionTypes[religion]).toBe(type)
		})
		const width = RELIGION_DOCTRINE.groups.length
		const row = (options: Uint8Array, religion: number) =>
			Array.from(options.slice(religion * width, (religion + 1) * width))
		for (let seed = 0; seed < 60; seed++) {
			const doctrine = RELIGION_DOCTRINE.of({
				religionTypes: Uint8Array.from(religionTypes),
				religionFamilies,
				forager: new Uint8Array(religionTypes.length),
				seed,
			})
			const firstOfFamily = new Map<number, number>()
			for (let religion = 0; religion < religionTypes.length; religion++) {
				const family = religionFamilies[religion]
				const first = firstOfFamily.get(family) ?? religion
				firstOfFamily.set(family, first)
				expect(row(doctrine.baselineOptions, religion)).toEqual(
					row(doctrine.baselineOptions, first),
				)
				expect(doctrine.virtues[religion]).toEqual(doctrine.virtues[first])
				expect(doctrine.sins[religion]).toEqual(doctrine.sins[first])
			}
			const gender = RELIGION_GENDER.assign({
				religionTypes: Uint8Array.from(religionTypes),
				religionFamilies,
				seed,
			})
			expect(Array.from(gender)).toEqual(
				Array.from(
					RELIGION_GENDER.assign({
						religionTypes: Uint8Array.from(religionTypes),
						religionFamilies,
						seed,
					}),
				),
			)
		}
	})

	it("repeats byte for byte", () => {
		const first = place({ provinces: FOLK_LAYOUT, founders: 1, extra: {} })
		const again = RELIGION_PLACEMENT.place(first.params)
		expect(snapshot(again)).toBe(snapshot(first.placement))
	})
})

const REPORT_LEVELS = [3.15, 7.8]

describe("0uhxys placement report", () => {
	it("places faiths on forager land only through settlers or conversion and writes the report", () => {
		const reports = REPORT_LEVELS.map((leaderLevel) => {
			const world = WORLD_CACHE.generate({
				params: PLACEMENT_REPORT.worldParams({ leaderLevel }),
			})
			const report = PLACEMENT_REPORT.summarize({ world, leaderLevel })
			const { religions, provinces, population, religionPlacement, farming } =
				world
			expect(religions).toBeDefined()
			expect(report.foragerViolations).toBe(0)
			if (leaderLevel <= 4.1) expect(report.foragerProvincesConverted).toBe(0)
			else expect(report.foragerProvincesConverted).toBeGreaterThan(0)
			const row = RELIGION.typeWeights({ techLevel: leaderLevel })
			const shares = RELIGION.religionTypeNames.map(
				(name) => report.typeShareByResident[name],
			)
			const rowOther =
				row.reduce((sum, weight) => sum + weight, 0) - row[ANIMISTIC]
			for (let type = 0; type < row.length; type++) {
				if (type === ANIMISTIC) continue
				expect(
					Math.abs(
						shares[type] / (1 - shares[ANIMISTIC]) - row[type] / rowOther,
					),
				).toBeLessThan(TYPE_SHARE_TOLERANCE)
			}
			expect(
				new Set(
					Array.from(
						(world.religionFamilies as Int32Array).slice(
							0,
							religionPlacement?.founderCount,
						),
					),
				).size,
			).toBe(religionPlacement?.lineageCount)
			for (let province = 0; province < (provinces?.count ?? 0); province++) {
				const religion = religions?.assignment[province] ?? -1
				expect(religion >= 0).toBe((population?.population[province] ?? 0) > 0)
			}
			for (let religion = 0; religion < (religions?.count ?? 0); religion++)
				expect(religions?.assignment[religions.seeds[religion]]).toBe(religion)
			expect(farming).toBeDefined()
			const foundedCost = religionPlacement?.cost
			const settlerHome = world.colonialCultures?.settlerHome
			const converted = new Set(religionPlacement?.foragerConverted)
			for (let province = 0; province < (provinces?.count ?? 0); province++) {
				if ((settlerHome?.[province] ?? -1) >= 0) continue
				if (converted.has(province)) continue
				const religion = religions?.assignment[province] ?? -1
				if (religion >= 0 && religion < (religionPlacement?.founderCount ?? 0))
					expect(foundedCost?.[province]).toBeLessThanOrEqual(1000)
			}
			return report
		})
		mkdirSync("stats/placement", { recursive: true })
		writeFileSync(
			"stats/placement/0uhxys-religion.json",
			JSON.stringify(
				Object.fromEntries(
					reports.map((report) => [`tl${report.leaderLevel}`, report]),
				),
				null,
				2,
			),
		)
	}, 600_000)
})

describe("Earth fallback", () => {
	it("keeps the culture-based religions, families and seeds, projected onto provinces", () => {
		const earth = loadEarthGrayscale("earth.png")
		const params = {
			...DEFAULT_WORLD_PARAMS,
			seed: EARTH_SEED,
			numPoints: 12000,
			grayscale: earth.grayscale,
			imageWidth: earth.width,
			imageHeight: earth.height,
		}
		const world = IMPORT_HEIGHTMAP.importGenesisWorld({ params })
		const {
			provinces,
			population,
			cultures,
			religions,
			religionFamilies,
			religionTypes,
		} = world
		if (
			!provinces ||
			!population ||
			!cultures ||
			!religions ||
			!religionFamilies ||
			!religionTypes
		)
			throw new Error("Imported world has no religions")
		const old = RELIGION.computeReligions({ cultures, seed: params.seed })
		const families = RELIGION.computeReligionFamilies({
			religions: old,
			seed: params.seed,
		})
		expect(Array.from(religionFamilies)).toEqual(
			Array.from(families.assignment),
		)
		expect(religions.count).toBe(old.count)
		expect(Array.from(religions.seeds)).toEqual(
			Array.from(old.seeds, (culture) => cultures.seeds[culture]),
		)
		expect(religions.assignment.length).toBe(provinces.count)
		let inhabited = 0
		for (let province = 0; province < provinces.count; province++) {
			const culture = cultures.assignment[province]
			const expected =
				population.population[province] > 0 && culture >= 0
					? old.assignment[culture]
					: -1
			expect(religions.assignment[province]).toBe(expected)
			if (expected >= 0) inhabited++
		}
		expect(inhabited).toBeGreaterThan(0)
		const typeOfFamily = new Map<number, number>()
		for (let religion = 0; religion < religions.count; religion++) {
			const family = religionFamilies[religion]
			const known = typeOfFamily.get(family) ?? religionTypes[religion]
			typeOfFamily.set(family, known)
			expect(religionTypes[religion]).toBe(known)
		}
		expect(religionTypes.length).toBe(religions.count)
		expect(world.religionPlacement).toBeUndefined()
		expect(world.religionGender).toBeUndefined()
		const state = SIM_RECORD.buildProceduralState({
			world: world as never,
			startTimeMs: 0,
		})
		expect(
			Array.from(state.record.events.provinceEvents.values()).map(
				(log) => log.base.religionId,
			),
		).toEqual(Array.from(religions.assignment))
	}, 300_000)

	it("projects a culture partition faithfully on a synthetic graph", () => {
		const cultureAssignment = Int32Array.of(0, 0, 1, 1, 2, -1)
		const religionOfCulture = Int32Array.of(1, 0, 1)
		const result = SIM_DERIVE.projectReligions({
			society: {
				cultures: {
					assignment: cultureAssignment,
					seeds: Int32Array.of(0, 2, 4),
				},
				cultureReligions: {
					assignment: religionOfCulture,
					seeds: Int32Array.of(1, 0),
					count: 2,
					languageSeeds: Int32Array.of(7, 8),
					nameSeeds: Int32Array.of(9, 10),
					colors: new Float32Array(6),
				},
				cultureReligionFamilies: Int32Array.of(0, 0),
			} as never,
			provinces: {
				count: 6,
				adjOffset: Int32Array.of(0, 1, 3, 5, 7, 8, 8),
				adjList: Int32Array.of(1, 0, 2, 1, 3, 2, 4, 3),
			} as never,
			population: {
				population: Float32Array.of(5, 5, 5, 0, 5, 5),
			} as never,
		})
		expect(Array.from(result.religions?.assignment ?? [])).toEqual([
			1, 1, 0, -1, 1, -1,
		])
		expect(Array.from(result.religions?.seeds ?? [])).toEqual([2, 0])
		expect(Array.from(result.religionFamilies ?? [])).toEqual([0, 0])
	})
})
