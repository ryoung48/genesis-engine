import { mkdirSync, writeFileSync } from "node:fs"
import { describe, expect, it } from "vitest"
import { KOPPEN } from "@/model/climate/classification/koppen"
import { VEGETATION } from "@/model/climate/classification/vegetation"
import { CLASSIFICATION } from "@/model/geography/terrain/classification"
import { CULTURE_TRADITIONS } from "@/model/history/sim/culture/traditions"
import { TRADITION_CATALOG } from "@/model/history/sim/culture/traditions/catalog"
import type { TraditionTerm } from "@/model/history/sim/culture/traditions/catalog/types"
import type { AssignTraditionsParams } from "@/model/history/sim/culture/traditions/types"
import { RELIGION_DOCTRINE } from "@/model/people/doctrine"
import type { ReligionDoctrine } from "@/model/people/doctrine/types"
import { WEIGHTED_SAMPLING } from "@/model/shared/random/weighted-sampling"
import type { GenesisPartition } from "@/model/society/types"
import { CULTURE_TRADITIONS_REPORT } from "@/test/history-run/report/culture-traditions"
import { WORLD_CACHE } from "@/test/history-run/world-cache"
import { DEFAULT_WORLD_PARAMS } from "@/ui/genesis/generation/defaults"

const { ethoses, entries, exclusivePairs, countWeights } = TRADITION_CATALOG
const SLOTS = CULTURE_TRADITIONS.slots
const NONE = CULTURE_TRADITIONS.none
const ALL_TERMS: ReadonlySet<TraditionTerm> = new Set(
	entries.flatMap((entry) => entry.terms),
)
const ONES = entries.map(() => 1)
const DRAWS = 100_000
const WORLD_SEEDS = [1, 51225652]
const WORLD_TECH_LEVEL = 3.15
const BLOCKLIST = [
	"frankish",
	"iranian",
	"slavic",
	"nubian",
	"himalaya",
	"sahara",
	"byzant",
	"norse",
	"roman",
]

function partition(assignment: number[]): GenesisPartition {
	const count = Math.max(...assignment) + 1
	return {
		assignment: Int32Array.from(assignment),
		seeds: new Int32Array(count),
		count,
		adjOffset: new Int32Array(count + 1),
		adjList: new Int32Array(0),
		size: new Int32Array(count),
		colors: new Float32Array(count * 3),
	}
}

function totalVariation(shares: { a: number[]; b: number[] }): number {
	const sumA = shares.a.reduce((x, y) => x + y, 0)
	const sumB = shares.b.reduce((x, y) => x + y, 0)
	return (
		shares.a.reduce(
			(sum, value, index) =>
				sum + Math.abs(value / sumA - shares.b[index] / sumB),
			0,
		) / 2
	)
}

const topographyCode = (label: string) =>
	CLASSIFICATION.genesisTopographyLabels.indexOf(label as never)
const vegetationCode = (label: string) =>
	VEGETATION.biomeLabels.indexOf(label as never)
const koppenCode = (label: string) => KOPPEN.koppenLabels.indexOf(label)

function doctrineWith(monasticism: string[]): ReligionDoctrine {
	const width = RELIGION_DOCTRINE.groups.length
	const group = RELIGION_DOCTRINE.groups.findIndex(
		({ name }) => name === "monasticism",
	)
	const options = new Uint8Array(monasticism.length * width)
	monasticism.forEach((option, religion) => {
		options[religion * width + group] =
			RELIGION_DOCTRINE.groups[group].options.indexOf(option)
	})
	return { options, baselineOptions: options, virtues: [], sins: [] }
}

function fixture(
	monasticism: string[] = ["absent", "encouraged"],
): AssignTraditionsParams {
	return {
		cultures: partition([0, 0, 1, 1, 2]),
		religions: partition([0, 1, 0, 0, 0]),
		doctrine: doctrineWith(monasticism),
		provinces: {
			count: 5,
			seeds: Int32Array.from([0, 1, 2, 3, 4]),
			waterAccess: Uint8Array.from([2, 0, 0, 0, 0]),
		},
		population: {
			population: Float32Array.from([100, 100, 100, 100, 0]),
			techLevel: Float32Array.from([1, 1, 3, 3, 3]),
		},
		wayOfLife: {
			forage: Float32Array.from([0, 0, 0, 0, 0]),
			farm: Float32Array.from([0.4, 0.4, 1, 1, 1]),
			herd: Float32Array.from([0.6, 0.6, 0, 0, 0]),
		},
		topography: Uint8Array.from(
			["hill", "flat", "flat", "flat", "mountains"].map(topographyCode),
		),
		vegetation: Uint8Array.from(
			["grasslands", "grasslands", "grasslands", "grasslands", "forest"].map(
				vegetationCode,
			),
		),
		koppenClimate: Uint8Array.from(
			["Dfb", "Dfb", "Cfb", "Cfb", "Dfb"].map(koppenCode),
		),
		seed: 7,
	}
}

describe("tradition catalog", () => {
	it("holds CK3's on-map counts plus one use per added tradition", () => {
		expect(ethoses.reduce((sum, { count }) => sum + count, 0)).toBe(206)
		expect(entries).toHaveLength(145)
		expect(new Set(entries.map((entry) => entry.key)).size).toBe(145)
		expect(
			Array.from(ethoses.keys(), (ethos) =>
				entries.reduce((sum, entry) => sum + entry.counts[ethos], 0),
			),
		).toEqual([161, 130, 111, 88, 58, 45, 30])
		expect(countWeights.reduce((a, b) => a + b, 0)).toBe(203)
		for (const [a, b] of exclusivePairs)
			for (const key of [a, b])
				expect(entries.some((entry) => entry.key === key)).toBe(true)
	})

	it("describes every entry in full sentences free of Earth names", () => {
		for (const entry of [...ethoses, ...entries]) {
			expect(entry.description.endsWith(".")).toBe(true)
			const text = `${entry.label} ${entry.description}`.toLowerCase()
			for (const word of BLOCKLIST) expect(text).not.toContain(word)
		}
	})
})

describe("ethos and tradition draws", () => {
	const draws = Array.from(Array(DRAWS).keys(), (culture) =>
		CULTURE_TRADITIONS.draw({
			seed: 3,
			culture,
			terms: ALL_TERMS,
			scale: ONES,
		}),
	)

	it("follows CK3's ethos and count shares, with at least one tradition", () => {
		const ethosCounts = ethoses.map(() => 0)
		const countCounts = countWeights.map(() => 0)
		for (const { ethos, traditions } of draws) {
			ethosCounts[ethos]++
			countCounts[traditions.length]++
		}
		expect(
			totalVariation({
				a: ethosCounts,
				b: ethoses.map(({ count }) => count),
			}),
		).toBeLessThan(0.02)
		expect(
			totalVariation({ a: countCounts, b: [...countWeights] }),
		).toBeLessThan(0.02)
		expect(countCounts[0]).toBe(0)
	})

	it("draws the first tradition at its ethos's smoothed CK3 weights", () => {
		const counts = entries.map((entry) => entry.counts)
		ethoses.forEach(({ count }, ethos) => {
			if (count < 21) return
			const first = entries.map(() => 0)
			for (const drawn of draws)
				if (drawn.ethos === ethos && drawn.traditions.length > 0)
					first[drawn.traditions[0]]++
			const weights = WEIGHTED_SAMPLING.weights({ counts, type: ethos })
			const allowed = entries.map((entry, index) =>
				entry.excludedEthos.includes(ethoses[ethos].key) ? 0 : weights[index],
			)
			expect(totalVariation({ a: first, b: allowed })).toBeLessThan(0.05)
		})
	})

	it("keeps traditions distinct, exclusive sets apart and ethos limits", () => {
		const keyOf = (index: number) => entries[index].key
		for (const { ethos, traditions } of draws) {
			expect(new Set(traditions).size).toBe(traditions.length)
			const keys = traditions.map(keyOf)
			for (const [a, b] of exclusivePairs)
				expect(keys.includes(a) && keys.includes(b)).toBe(false)
			for (const index of traditions)
				expect(entries[index].excludedEthos).not.toContain(ethoses[ethos].key)
		}
	})

	it("never takes a gated tradition without its terms", () => {
		for (let culture = 0; culture < 2_000; culture++)
			for (const index of CULTURE_TRADITIONS.draw({
				seed: 5,
				culture,
				terms: new Set(),
				scale: ONES,
			}).traditions)
				expect(entries[index].terms).toHaveLength(0)
	})

	it("repeats a culture's draw given the same terms and scale", () => {
		const alone = CULTURE_TRADITIONS.draw({
			seed: 3,
			culture: 11,
			terms: ALL_TERMS,
			scale: ONES,
		})
		expect(alone).toEqual(draws[11])
	})
})

describe("qualifying scale", () => {
	it("divides each tradition's weight by the share of cultures that qualify", () => {
		const scale = CULTURE_TRADITIONS.scale([
			new Set<TraditionTerm>(["hills"]),
			new Set<TraditionTerm>(["hills", "coast"]),
			new Set<TraditionTerm>(["coast"]),
			new Set<TraditionTerm>(),
		])
		const at = (key: string) =>
			scale[entries.findIndex((entry) => entry.key === key)]
		expect(at("hill_dwellers")).toBeCloseTo(1.5)
		expect(at("fishermen")).toBeCloseTo(1.5)
		expect(at("isolationist")).toBe(1)
		expect(at("highland_settlers")).toBe(0)
	})
})

describe("culture terms", () => {
	it("reads land, livelihood, tech and faith from member provinces", () => {
		const [first, second, empty] = CULTURE_TRADITIONS.terms(fixture())
		expect([...first].sort()).toEqual(
			[
				"hills",
				"cold",
				"coast",
				"coast_majority",
				"pastoral",
				"tribal",
				"mixed_faith",
				"food_producing",
			].sort(),
		)
		expect([...second].sort()).toEqual(
			["farmland", "settled", "food_producing"].sort(),
		)
		expect(empty.size).toBe(0)
	})

	it("keeps foragers out of settled and food-producing traditions", () => {
		const params = fixture()
		const forage = Float32Array.from([1, 1, 0, 0, 0])
		const [foragers] = CULTURE_TRADITIONS.terms({
			...params,
			wayOfLife: {
				forage,
				farm: new Float32Array(5),
				herd: new Float32Array(5),
			},
		})
		expect(foragers.has("settled")).toBe(false)
		expect(foragers.has("food_producing")).toBe(false)
		for (const key of ["city_keepers", "castle_keepers", "hidden_cities"])
			expect(entries.find((entry) => entry.key === key)?.terms).toContain(
				"settled",
			)
	})

	it("marks vows only when the culture's main faith allows them", () => {
		const second = (monasticism: string[]) =>
			CULTURE_TRADITIONS.terms(fixture(monasticism))[1].has("vows")
		expect(second(["encouraged", "absent"])).toBe(true)
		expect(second(["accepted", "absent"])).toBe(true)
		expect(second(["absent", "encouraged"])).toBe(false)
		expect(second(["forbidden", "encouraged"])).toBe(false)
	})

	it("assigns nothing to cultures without people and repeats byte for byte", () => {
		const first = CULTURE_TRADITIONS.assign(fixture())
		const again = CULTURE_TRADITIONS.assign(fixture())
		expect(first).toEqual(again)
		expect(first.ethos[2]).toBe(NONE)
		expect(Array.from(first.traditions.subarray(2 * SLOTS))).toEqual(
			Array.from({ length: SLOTS }, () => NONE),
		)
		expect(first.ethos[0]).not.toBe(NONE)
	})
})

describe("204k culture traditions", () => {
	it.each(WORLD_SEEDS)("writes the traditions report for seed %s", (seed) => {
		const world = WORLD_CACHE.generate({
			params: {
				...DEFAULT_WORLD_PARAMS,
				seed,
				targetTechLevel: WORLD_TECH_LEVEL,
				tideLock: null,
			},
		})
		const report = CULTURE_TRADITIONS_REPORT.summarize({ world })
		expect(report.cultures).toBeGreaterThan(0)
		mkdirSync("stats/placement", { recursive: true })
		writeFileSync(
			`stats/placement/traditions-${seed}-${WORLD_TECH_LEVEL}.json`,
			JSON.stringify(report, null, 2),
		)
	}, 300_000)
})
