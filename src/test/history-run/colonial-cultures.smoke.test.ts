import { describe, expect, it } from "vitest"
import { COLONIAL_CULTURE } from "@/model/history/sim/culture/colonial"
import type { SettleColonialCulturesParams } from "@/model/history/sim/culture/colonial/types"
import { GRAPH_PARTITION } from "@/model/history/sim/graph-partition"
import { RELIGION_PLACEMENT } from "@/model/history/sim/religion/placement"
import type { GenesisPartition } from "@/model/society/types"
import { COLONIAL_CULTURES_FIXTURE } from "@/test/history-run/fixtures/colonial-cultures"
import type { ColonySpec } from "@/test/history-run/fixtures/colonial-cultures/types"
import { RELIGION_PLACEMENT_FIXTURE } from "@/test/history-run/fixtures/religion-placement"

const { homeProvinces: FIRST } = COLONIAL_CULTURES_FIXTURE

function build(colonies: Partial<ColonySpec>[]) {
	const params = COLONIAL_CULTURES_FIXTURE.world({
		colonies: colonies.map((colony) => ({
			...COLONIAL_CULTURES_FIXTURE.colony,
			...colony,
		})),
	})
	const result = COLONIAL_CULTURE.settle(params)
	if (!result) throw new Error("no colonies")
	return { params, result, share: result.diagnostics.settlerShare }
}

function counts({ assignment, count }: GenesisPartition): number[] {
	const size = new Array<number>(count).fill(0)
	for (const group of assignment) if (group >= 0) size[group]++
	return size
}

function checkConsistent({
	params,
	cultures,
	heritages,
}: {
	params: SettleColonialCulturesParams
	cultures: GenesisPartition
	heritages: GenesisPartition
}) {
	const { count } = cultures
	expect(Array.from(cultures.size)).toEqual(counts(cultures))
	expect(cultures.size.reduce((sum, size) => sum + size, 0)).toBe(
		params.provinces.count,
	)
	expect(cultures.seeds).toHaveLength(count)
	expect(cultures.languageSeeds).toHaveLength(count)
	expect(cultures.nameSeeds).toHaveLength(count)
	expect(cultures.genderSystems).toHaveLength(count)
	expect(cultures.adjOffset).toHaveLength(count + 1)
	expect(cultures.colors).toHaveLength(count * 3)
	expect(heritages.assignment).toHaveLength(count)
	expect(Array.from(heritages.size)).toEqual(counts(heritages))
	const fresh = GRAPH_PARTITION.partitionAdjacency({
		count,
		assignment: cultures.assignment,
		adjOffset: params.provinces.adjOffset,
		adjList: params.provinces.adjList,
	})
	expect(cultures.adjOffset).toEqual(fresh.adjOffset)
	expect(cultures.adjList).toEqual(fresh.adjList)
	const colors = Array.from({ length: count }, (_, c) =>
		cultures.colors.slice(3 * c, 3 * c + 3).join(),
	)
	expect(new Set(colors).size).toBe(count)
}

describe("colonial cultures", () => {
	it("forks the settlers' culture where long isolated natives collapse", () => {
		const { params, result, share } = build([{}])
		const { cultures, heritages, diagnostics, forkParents } = result
		const fork = params.cultures.count
		expect(share[FIRST]).toBeGreaterThan(0.9)
		expect(diagnostics.groups[0]).toMatchObject({ forked: true, culture: fork })
		expect(Array.from(forkParents)).toEqual([0])
		expect(cultures.count).toBe(fork + 1)
		expect(cultures.assignment[FIRST]).toBe(fork)
		expect(cultures.blendSecondary?.[FIRST]).toBe(-1)
		expect(cultures.blendWeight?.[FIRST]).toBe(0)
		expect(diagnostics.minorityCulture[FIRST]).toBe(1)
		expect(result.diagnostics.settlerHome[FIRST]).toBe(0)
		expect(heritages.assignment[fork]).toBe(heritages.assignment[0])
		expect(cultures.languageSeeds?.[fork]).toBe(cultures.languageSeeds?.[0])
		expect(cultures.genderSystems?.[fork]).toBe(2)
		expect(new Set(cultures.nameSeeds).size).toBe(cultures.count)
		checkConsistent({ params, cultures, heritages })
	})

	it("leaves dense natives in long contact their majority", () => {
		const { params, result, share } = build([
			{ isolation: 0, density: 3, zone: 6 },
		])
		expect(share[FIRST]).toBeGreaterThan(0)
		expect(share[FIRST]).toBeLessThan(0.02)
		expect(result.cultures.count).toBe(params.cultures.count)
		expect(result.cultures.assignment).toEqual(params.cultures.assignment)
		params.cultures.blendSecondary?.fill(1, 0, FIRST).fill(0, FIRST)
		expect(COLONIAL_CULTURE.settle(params)?.cultures.blendSecondary).toEqual(
			params.cultures.blendSecondary,
		)
		expect(result.diagnostics.minorityCulture[FIRST]).toBe(0)
		expect(result.diagnostics.settlerHome[FIRST]).toBe(-1)
		checkConsistent({ params, ...result })
	})

	it("gives a small group no culture of its own", () => {
		const { params, result } = build([{ provinces: 5 }])
		expect(result.diagnostics.groups[0].settlers).toBeLessThan(8)
		expect(result.diagnostics.groups[0]).toMatchObject({
			forked: false,
			culture: 0,
		})
		expect(result.cultures.count).toBe(params.cultures.count)
		expect(result.cultures.assignment[FIRST]).toBe(0)
		const minority = build([{ provinces: 5, isolation: 0, density: 1 }]).result
		expect(minority.cultures.assignment[FIRST]).toBe(1)
		expect(minority.cultures.blendSecondary?.[FIRST]).toBe(-1)
		expect(minority.diagnostics.minorityCulture[FIRST]).toBe(0)
		checkConsistent({ params, ...result })
	})

	it("counts inland colonies in their root's group and settles from the coast", () => {
		const { params, result, share } = build([
			{ provinces: 5 },
			{ provinces: 5, root: 0 },
		])
		expect(result.diagnostics.groups).toHaveLength(1)
		expect(result.diagnostics.groups[0]).toMatchObject({
			root: 1,
			forked: true,
		})
		expect(result.diagnostics.groups[0].provinces).toHaveLength(10)
		for (let p = FIRST + 1; p < FIRST + 10; p++)
			expect(share[p]).toBeLessThan(share[p - 1])
		expect(result.cultures.assignment[FIRST + 9]).toBe(params.cultures.count)
	})

	it("has no settlers beyond the frontier or in hostile climates", () => {
		const { share } = build([{ age: 150, spacingKm: 300 }])
		expect(share[FIRST + 2]).toBeGreaterThan(0)
		expect(share[FIRST + 3]).toBe(0)
		expect(build([{ zone: 1 }]).share.some((value) => value > 0)).toBe(false)
		expect(build([{ zone: 7 }]).share.some((value) => value > 0)).toBe(false)
		expect(build([{ age: 0 }]).share.some((value) => value > 0)).toBe(false)
	})

	it("changes nothing outside colonies and is deterministic", () => {
		const { params, result } = build([{}, { isolation: 0 }])
		for (const key of [
			"assignment",
			"blendSecondary",
			"blendWeight",
		] as const) {
			expect(result.cultures[key]?.slice(0, FIRST)).toEqual(
				params.cultures[key]?.slice(0, FIRST),
			)
		}
		expect(COLONIAL_CULTURE.settle(params)).toEqual(result)
		const independent = {
			...params,
			nations: {
				...params.nations,
				nationColonizer: new Int32Array(3).fill(-1),
			},
		}
		expect(COLONIAL_CULTURE.settle(independent)).toBeNull()
	})

	it("puts a fork in its parent's language area and gender system", () => {
		const { params, result } = build([{}])
		const { cultures, forkParents } = result
		const languages = COLONIAL_CULTURE.joinLanguages({
			languages: params.heritages,
			cultures,
			forkParents,
		})
		expect(Array.from(languages.assignment)).toEqual([0, 1, 0])
		expect(Array.from(languages.size)).toEqual([2, 1])
		cultures.genderSystems?.set([1, 0, 0])
		COLONIAL_CULTURE.inheritGender({ cultures, forkParents })
		expect(Array.from(cultures.genderSystems ?? [])).toEqual([1, 0, 1])
	})

	it("brings the colonizer's religion, to foragers too, but keeps native birthplaces", () => {
		const params = RELIGION_PLACEMENT_FIXTURE.line({
			provinces: Array.from({ length: 12 }, (_, p) => ({
				kind: p < 8 ? ("farm" as const) : ("forager" as const),
				heritage: p < 4 ? 0 : 1,
				culture: p < 4 ? 0 : 1,
			})),
			gapsAfter: [3],
			routes: [],
			leaderLevel: 3.15,
			seed: 1,
		})
		const native = RELIGION_PLACEMENT.place(params).religions
		const settlerHome = Int32Array.from({ length: 12 }, (_, p) =>
			p < 4 || p === 7 ? -1 : 0,
		)
		const { religions } = RELIGION_PLACEMENT.place({ ...params, settlerHome })
		expect(religions.count).toBe(native.count)
		expect(native.assignment[4]).not.toBe(native.assignment[0])
		for (let p = 0; p < 12; p++)
			expect(religions.assignment[p]).toBe(
				settlerHome[p] >= 0 && !native.seeds.includes(p)
					? native.assignment[0]
					: native.assignment[p],
			)
		expect(Array.from(religions.size)).toEqual(counts(religions))
		expect(Math.min(...religions.size)).toBeGreaterThan(0)
	})
})
