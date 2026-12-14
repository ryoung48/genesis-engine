import { describe, expect, it } from "vitest"
import { RELIGION } from "@/model/history/sim/religion"
import { RELIGION_TENETS } from "@/model/history/sim/religion/tenets"
import { TENET_CATALOG } from "@/model/history/sim/religion/tenets/catalog"
import type { HomelandRule } from "@/model/history/sim/religion/tenets/catalog/types"
import type { AssignTenetsParams } from "@/model/history/sim/religion/tenets/types"
import { RELIGION_DOCTRINE } from "@/model/people/doctrine"
import type { ReligionDoctrine } from "@/model/people/doctrine/types"

const PER = RELIGION_TENETS.perReligion
const TYPES = RELIGION.religionTypeNames.length
const MONOTHEISTIC = RELIGION.religionTypeNames.indexOf("Monotheistic")
const DUALISTIC = RELIGION.religionTypeNames.indexOf("Dualistic")
const ANIMISTIC = RELIGION.religionTypeNames.indexOf("Animistic")
const SAMPLE_PER_TYPE = 5000
const TV_LIMIT = 0.2
const SEEDS = 2000
const WIDTH = RELIGION_DOCTRINE.groups.length
const GROUP = new Map(
	RELIGION_DOCTRINE.groups.map((group, index) => [group.name, index]),
)
const ENTRIES = TENET_CATALOG.entries
const INDEX = new Map(ENTRIES.map((entry, index) => [entry.key, index]))
const HOMELAND = ENTRIES.filter(
	(entry) =>
		entry.eligibility !== "always" && entry.eligibility !== "syncretism",
).map((entry) => entry.key)
const CK3_ATTESTED = ENTRIES.filter(
	(entry) =>
		entry.eligibility === "always" &&
		entry.counts.every((count) => Number.isInteger(count)),
).map((entry) => entry.key)
const REMOVED_KEYS = [
	"pentarchy",
	"christian_syncretism",
	"islamic_syncretism",
	"jewish_syncretism",
	"eastern_syncretism",
	"unreformed_syncretism",
	"dharmic_pacifism",
	"extinction_of_dharma",
	"bhakti",
	"consolamentum",
	"gnosticism",
	"adorcism",
	"fp3_fedayeen",
	"pure_land",
	"no_mind",
	"takamin",
]
const REAL_TERMS = [
	"Christian",
	"Islam",
	"Muslim",
	"Jewish",
	"Judaism",
	"Buddhis",
	"Hindu",
	"Dharma",
	"Jain",
	"Tao",
	"Confuci",
	"Zoroastr",
	"Cathar",
	"Pentarchy",
	"Bhakti",
	"Pope",
	"Church",
	"Bible",
	"Quran",
	"Torah",
	"Veda",
	"Zen",
]

interface WorldSpec {
	provinces: number
	assignment: number[]
	types: number[]
	families: number[]
	people?: number[]
	forage?: number[]
	herd?: number[]
	farm?: number[]
	waterAccess?: number[]
	edges?: [number, number][]
	sites?: number[][]
	pluralism?: string
}

function fill(values: number[] | undefined, length: number): number[] {
	return values ?? new Array<number>(length).fill(0)
}

function build({
	spec,
	seed,
}: {
	spec: WorldSpec
	seed: number
}): AssignTenetsParams {
	const count = spec.types.length
	const religionTypes = Uint8Array.from(spec.types)
	const religionFamilies = Int32Array.from(spec.families)
	const base = RELIGION_DOCTRINE.assign({
		religionTypes,
		religionFamilies,
		forager: new Uint8Array(count),
		seed,
	})
	const options = base.options.slice()
	if (spec.pluralism !== undefined) {
		const group = GROUP.get("pluralism") as number
		const choice = RELIGION_DOCTRINE.groups[group].options.indexOf(
			spec.pluralism,
		)
		for (let religion = 0; religion < count; religion++)
			options[religion * WIDTH + group] = choice
	}
	const neighbours: number[][] = Array.from(
		{ length: spec.provinces },
		(): number[] => [],
	)
	for (const [a, b] of spec.edges ?? []) {
		neighbours[a].push(b)
		neighbours[b].push(a)
	}
	const adjOffset = new Int32Array(spec.provinces + 1)
	neighbours.forEach((list, province) => {
		adjOffset[province + 1] = adjOffset[province] + list.length
	})
	const sites = new Int32Array(count * 5).fill(-1)
	;(spec.sites ?? []).forEach((list, religion) => {
		list.forEach((province, slot) => {
			sites[religion * 5 + slot] = province
		})
	})
	const doctrine: ReligionDoctrine = { ...base, options }
	return {
		religions: { assignment: Int32Array.from(spec.assignment), count },
		religionTypes,
		religionFamilies,
		doctrine,
		holySites: { sites },
		provinces: {
			count: spec.provinces,
			regionProvince: Int32Array.from({ length: spec.provinces }, (_, i) => i),
			adjOffset,
			adjList: Int32Array.from(neighbours.flat()),
			waterAccess: Uint8Array.from(fill(spec.waterAccess, spec.provinces)),
		},
		population: {
			population: Float32Array.from(fill(spec.people, spec.provinces)),
		},
		wayOfLife: {
			forage: Float32Array.from(fill(spec.forage, spec.provinces)),
			herd: Float32Array.from(fill(spec.herd, spec.provinces)),
			farm: Float32Array.from(fill(spec.farm, spec.provinces)),
		},
		seed,
	} as unknown as AssignTenetsParams
}

function quiet({ types, pluralism }: { types: number[]; pluralism?: string }) {
	const count = types.length
	return {
		provinces: count,
		assignment: Array.from({ length: count }, (_, religion) => religion),
		types,
		families: Array.from({ length: count }, (_, religion) => religion),
		pluralism,
	} satisfies WorldSpec
}

function tenetsOf({
	params,
	religion,
}: {
	params: AssignTenetsParams
	religion: number
}): string[] {
	const { tenets } = RELIGION_TENETS.assign(params)
	return Array.from(tenets.slice(religion * PER, (religion + 1) * PER)).map(
		(index) => ENTRIES[index].key,
	)
}

function optionName({
	params,
	religion,
	group,
}: {
	params: AssignTenetsParams
	religion: number
	group: string
}): string {
	const index = GROUP.get(group) as number
	return RELIGION_DOCTRINE.groups[index].options[
		params.doctrine.options[religion * WIDTH + index]
	]
}

const SAMPLE_TYPES = Array.from(
	{ length: TYPES * SAMPLE_PER_TYPE },
	(_, index) => Math.floor(index / SAMPLE_PER_TYPE),
)
const SAMPLE = build({ spec: quiet({ types: SAMPLE_TYPES }), seed: 31 })
const SAMPLE_RESULT = RELIGION_TENETS.assign(SAMPLE)

describe("tenet catalog", () => {
	it("has 65 unique entries with full-stop descriptions", () => {
		expect(ENTRIES).toHaveLength(65)
		expect(new Set(ENTRIES.map((entry) => entry.key)).size).toBe(65)
		for (const entry of ENTRIES) {
			expect(entry.description.endsWith(".")).toBe(true)
			expect(entry.counts).toHaveLength(TYPES)
		}
	})

	it("holds none of the excluded or renamed CK3 keys", () => {
		for (const key of REMOVED_KEYS) expect(INDEX.has(key)).toBe(false)
	})

	it("names no real religion, church, scripture or place", () => {
		for (const entry of ENTRIES)
			for (const term of REAL_TERMS) {
				expect(entry.label).not.toContain(term)
				expect(entry.description).not.toContain(term)
			}
	})

	it("refers only to catalog keys in exclusive pairs and conditions", () => {
		for (const [a, b] of TENET_CATALOG.exclusive) {
			expect(INDEX.has(a)).toBe(true)
			expect(INDEX.has(b)).toBe(true)
		}
		for (const condition of TENET_CATALOG.conditions) {
			expect(INDEX.has(condition.key)).toBe(true)
			if (condition.kind === "doctrine") {
				const group =
					RELIGION_DOCTRINE.groups[GROUP.get(condition.group) as number]
				for (const option of condition.options)
					expect(group.options).toContain(option)
			}
		}
	})

	it("holds 47 attested, 14 prior-weighted, 3 homeland tenets and syncretism", () => {
		expect(CK3_ATTESTED).toHaveLength(47)
		expect(
			ENTRIES.filter((entry) =>
				entry.counts.some((count) => !Number.isInteger(count)),
			),
		).toHaveLength(14)
		expect(HOMELAND).toHaveLength(3)
	})
})

describe("synthetic tenet draw", () => {
	it("gives every religion three distinct catalog tenets", () => {
		for (let religion = 0; religion < SAMPLE.religions.count; religion++) {
			const picked = Array.from(
				SAMPLE_RESULT.tenets.slice(religion * PER, (religion + 1) * PER),
			)
			expect(picked).toHaveLength(PER)
			expect(new Set(picked).size).toBe(PER)
			for (const index of picked) expect(index).toBeLessThan(ENTRIES.length)
		}
	})

	it("follows CK3 shares per type when no eligibility rule holds", () => {
		const attested = ENTRIES.flatMap((entry, index) =>
			entry.eligibility === "always" &&
			entry.counts.every((count) => Number.isInteger(count))
				? [index]
				: [],
		)
		for (let type = 0; type < TYPES; type++) {
			const drawn = new Map<number, number>()
			let total = 0
			for (
				let religion = type * SAMPLE_PER_TYPE;
				religion < (type + 1) * SAMPLE_PER_TYPE;
				religion++
			)
				for (let slot = 0; slot < PER; slot++) {
					const index = SAMPLE_RESULT.tenets[religion * PER + slot]
					if (!attested.includes(index)) continue
					drawn.set(index, (drawn.get(index) ?? 0) + 1)
					total++
				}
			const ck3Total = attested.reduce(
				(sum, index) => sum + ENTRIES[index].counts[type],
				0,
			)
			const distance =
				0.5 *
				attested.reduce(
					(sum, index) =>
						sum +
						Math.abs(
							(drawn.get(index) ?? 0) / total -
								ENTRIES[index].counts[type] / ck3Total,
						),
					0,
				)
			expect(distance).toBeLessThanOrEqual(TV_LIMIT)
		}
	})

	it("never draws a homeland tenet or syncretism when every rule is false", () => {
		const banned = new Set(
			[...HOMELAND, "syncretism"].map((key) => INDEX.get(key)),
		)
		for (const index of SAMPLE_RESULT.tenets)
			expect(banned.has(index)).toBe(false)
		expect(SAMPLE_RESULT.syncretism.every((target) => target === -1)).toBe(true)
	})

	it("never holds an exclusive pair", () => {
		const pairs = TENET_CATALOG.exclusive.map(
			([a, b]) => [INDEX.get(a), INDEX.get(b)] as const,
		)
		for (let religion = 0; religion < SAMPLE.religions.count; religion++) {
			const picked = Array.from(
				SAMPLE_RESULT.tenets.slice(religion * PER, (religion + 1) * PER),
			)
			for (const [a, b] of pairs)
				expect(
					picked.includes(a as number) && picked.includes(b as number),
				).toBe(false)
		}
	})

	it("meets every doctrine and type condition against the final options", () => {
		for (let religion = 0; religion < SAMPLE.religions.count; religion++)
			for (let slot = 0; slot < PER; slot++) {
				const key = ENTRIES[SAMPLE_RESULT.tenets[religion * PER + slot]].key
				for (const condition of TENET_CATALOG.conditions.filter(
					(candidate) => candidate.key === key,
				))
					if (condition.kind === "type")
						expect(condition.types).toContain(SAMPLE.religionTypes[religion])
					else
						expect(condition.options).toContain(
							optionName({ params: SAMPLE, religion, group: condition.group }),
						)
			}
	})

	it("is deterministic and leaves the doctrine options untouched", () => {
		const before = SAMPLE.doctrine.options.slice()
		const again = RELIGION_TENETS.assign(SAMPLE)
		expect(Array.from(again.tenets)).toEqual(Array.from(SAMPLE_RESULT.tenets))
		expect(Array.from(again.syncretism)).toEqual(
			Array.from(SAMPLE_RESULT.syncretism),
		)
		expect(Array.from(SAMPLE.doctrine.options)).toEqual(Array.from(before))
	})
})

describe("homeland eligibility", () => {
	const scenarios: {
		name: HomelandRule
		spec: WorldSpec
		held: HomelandRule[]
	}[] = [
		{
			name: "sea_worship",
			spec: {
				...quiet({ types: [ANIMISTIC] }),
				sites: [[0]],
				waterAccess: [2],
			},
			held: ["sea_worship"],
		},
		{
			name: "sacred_hunt",
			spec: { ...quiet({ types: [ANIMISTIC] }), people: [10], forage: [1] },
			held: ["sacred_hunt", "animal_totems"],
		},
		{
			name: "animal_totems",
			spec: {
				...quiet({ types: [ANIMISTIC] }),
				people: [10],
				forage: [0.3],
				herd: [0.3],
				farm: [0.4],
			},
			held: ["animal_totems"],
		},
	]

	it.each(scenarios)("holds $name only through its own rule", ({
		name,
		spec,
		held,
	}) => {
		const homeland = new Set(HOMELAND)
		const base = build({ spec, seed: 1 })
		const rules = RELIGION_TENETS.eligibility(base).rules[0]
		expect([...rules].sort()).toEqual([...held].sort())
		let seen = 0
		for (let seed = 1; seed <= SEEDS; seed++) {
			const params = { ...base, seed }
			for (const key of tenetsOf({ params, religion: 0 }))
				if (homeland.has(key)) {
					expect(held).toContain(key)
					if (key === name) seen++
				}
		}
		expect(seen).toBeGreaterThan(0)
	})
})

describe("syncretism", () => {
	const neighbours = {
		provinces: 4,
		assignment: [0, 1, 2, 2],
		types: [DUALISTIC, ANIMISTIC, ANIMISTIC],
		families: [0, 1, 2],
		people: [10, 10, 10, 10],
		forage: [0.3, 0.3, 0.3, 0.3],
		herd: [0.3, 0.3, 0.3, 0.3],
		farm: [0.4, 0.4, 0.4, 0.4],
		edges: [
			[0, 1],
			[0, 2],
			[0, 3],
		] as [number, number][],
	} satisfies WorldSpec

	function syncretic({ spec }: { spec: WorldSpec }): {
		targets: Set<number>
		count: number
	} {
		const targets = new Set<number>()
		let count = 0
		for (let seed = 1; seed <= SEEDS; seed++) {
			const result = RELIGION_TENETS.assign(build({ spec, seed }))
			if (result.syncretism[0] >= 0) {
				count++
				targets.add(result.syncretism[0])
			}
		}
		return { targets, count }
	}

	it("never makes an isolated religion syncretic", () => {
		const spec: WorldSpec = { ...neighbours, edges: [] }
		const { count } = syncretic({ spec })
		expect(count).toBe(0)
		expect(
			RELIGION_TENETS.eligibility(build({ spec, seed: 1 })).target[0],
		).toBe(-1)
	})

	it("names the bordering family with the most shared edges", () => {
		const { targets, count } = syncretic({ spec: neighbours })
		expect(count).toBeGreaterThan(0)
		expect([...targets]).toEqual([2])
	})

	it("breaks an edge tie toward the lower family index", () => {
		const spec = {
			...neighbours,
			edges: [
				[0, 1],
				[0, 2],
			] as [number, number][],
		}
		expect(
			RELIGION_TENETS.eligibility(build({ spec, seed: 1 })).target[0],
		).toBe(1)
	})

	it("never makes a fundamentalist religion syncretic", () => {
		const { count } = syncretic({
			spec: { ...neighbours, pluralism: "fundamentalist" },
		})
		expect(count).toBe(0)
	})

	it("ignores a neighbour in the same family", () => {
		const spec = { ...neighbours, families: [0, 0, 2] }
		expect(
			RELIGION_TENETS.eligibility(build({ spec, seed: 1 })).target[0],
		).toBe(2)
	})

	it("only syncretic religions carry a target", () => {
		const result = RELIGION_TENETS.assign(
			build({ spec: { ...neighbours, pluralism: "pluralistic" }, seed: 5 }),
		)
		const index = INDEX.get("syncretism") as number
		for (let religion = 0; religion < 3; religion++) {
			const held = Array.from(
				result.tenets.slice(religion * PER, (religion + 1) * PER),
			).includes(index)
			expect(result.syncretism[religion] >= 0).toBe(held)
		}
	})
})

describe("tenet text", () => {
	it("names the target family in the syncretism label and description", () => {
		const index = INDEX.get("syncretism") as number
		const family = "Ashen family"
		expect(RELIGION_TENETS.label({ index, family })).toBe(
			"Syncretism (Ashen family)",
		)
		expect(RELIGION_TENETS.description({ index, family })).toContain(
			"neighbouring Ashen family",
		)
		const plain = INDEX.get("ancestor_worship") as number
		expect(RELIGION_TENETS.label({ index: plain, family })).toBe(
			"Ancestor Worship",
		)
	})

	it("keeps monotheists clear of patron and household gods", () => {
		const types = new Array<number>(500).fill(MONOTHEISTIC)
		const params = build({ spec: quiet({ types }), seed: 3 })
		const { tenets } = RELIGION_TENETS.assign(params)
		for (const key of ["patron_devotion", "household_gods"])
			expect(Array.from(tenets)).not.toContain(INDEX.get(key))
	})
})
