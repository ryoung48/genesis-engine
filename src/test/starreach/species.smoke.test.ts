import { writeFileSync } from "node:fs"
import { describe, expect, it } from "vitest"
import { RNG } from "@/model/shared/random/rng"
import { CONDITIONS } from "@/model/starreach/conditions"
import { SPECIES } from "@/model/starreach/species"
import type { Species } from "@/model/starreach/species/types"
import { TABLES } from "@/model/starreach/tables"
import type { SpeciesArchetype } from "@/model/starreach/tables/types"

const STATS_FILE = "C:/Users/rayou/AppData/Local/Temp/claude/s/711205998770/scratchpad/species-stats.json"

const base: Species = {
	name: "Test",
	appearance: "plumed",
	archetype: "biological",
	speciesClass: "humanoid",
	idealClass: "dune",
	traits: [],
	parents: [],
	form: "natural",
}

function rolled(archetype: SpeciesArchetype, count: number): Species[] {
	const rng = RNG.createStringRng({ seed: `species-${archetype}` })
	return Array.from({ length: count }, () => SPECIES.roll({ rng, archetype, extraPoints: 0, drawbacks: true }))
}

describe("starreach species", () => {
	it("rejects invalid species", () => {
		expect(SPECIES.validate({ species: base }).valid).toBe(true)
		expect(SPECIES.validate({ species: { ...base, traits: ["nope"] } }).valid).toBe(false)
		expect(SPECIES.validate({ species: { ...base, traits: ["agrarian", "industrious"] } }).valid).toBe(false)
		expect(SPECIES.validate({ species: { ...base, traits: ["strong", "weak"] } }).valid).toBe(false)
		expect(SPECIES.validate({ species: { ...base, traits: ["agrarian", "adaptive", "weak", "decadent"] } }).valid).toBe(true)
		expect(SPECIES.validate({ species: { ...base, idealClass: "tomb" } }).valid).toBe(false)
		expect(SPECIES.validate({ species: { ...base, traits: ["rapid-breeders"], archetype: "lithoid" } }).valid).toBe(false)
		const many = SPECIES.validate({
			species: { ...base, traits: ["agrarian", "decadent", "docile", "unruly", "weak", "quarrelsome", "solitary", "wasteful"] },
		})
		expect(many.valid).toBe(false)
	})

	it("rolls valid species whose ideal class covers the nine climate classes", () => {
		const stats: Record<string, unknown> = {}
		for (const archetype of ["biological", "lithoid", "machine", "robot"] as const) {
			const species = rolled(archetype, 2000)
			for (const entry of species) {
				const result = SPECIES.validate({ species: entry })
				expect(result.reasons).toEqual([])
			}
			const classes = new Map<string, number>()
			for (const entry of species) classes.set(entry.idealClass, (classes.get(entry.idealClass) ?? 0) + 1)
			expect([...classes.keys()].filter((id) => id !== "volcanic").length).toBe(9)
			for (const [id, count] of classes) {
				if (id === "volcanic") continue
				expect(count).toBeGreaterThan(2000 / 9 / 1.4)
				expect(count).toBeLessThan((2000 / 9) * 1.4)
			}
			const cost = (entry: Species) =>
				entry.traits.reduce(
					(sum, id) => sum + (TABLES.speciesTraits().traits.find((trait) => trait.id === id)?.cost ?? 0),
					0,
				)
			stats[archetype] = {
				meanTraits: species.reduce((sum, entry) => sum + entry.traits.length, 0) / species.length,
				withNegative: species.filter((entry) => cost(entry) < 0 || entry.traits.some((id) => (TABLES.speciesTraits().traits.find((t) => t.id === id)?.cost ?? 0) < 0)).length / species.length,
				idealClassCounts: Object.fromEntries(classes),
			}
		}
		writeFileSync(STATS_FILE, JSON.stringify(stats, null, 1))
	})

	it("rolls species classes by their file weights", () => {
		const weights = Object.fromEntries(SPECIES.archetypeWeights().map((entry) => [entry.v, entry.w]))
		expect(weights).toEqual({ biological: 12, lithoid: 1, machine: 1 })
		const species = rolled("biological", 4000)
		const counts = new Map<string, number>()
		for (const entry of species) counts.set(entry.speciesClass, (counts.get(entry.speciesClass) ?? 0) + 1)
		expect(counts.size).toBe(12)
		expect(counts.has("biogenesis")).toBe(false)
		for (const count of counts.values()) expect(count / species.length).toBeGreaterThan(0.05)
		for (const count of counts.values()) expect(count / species.length).toBeLessThan(0.11)
		expect(new Set(rolled("lithoid", 20).map((entry) => entry.speciesClass))).toEqual(new Set(["lithoid"]))
		expect(new Set(rolled("machine", 20).map((entry) => entry.speciesClass))).toEqual(new Set(["machine"]))
		expect(new Set(rolled("robot", 20).map((entry) => entry.speciesClass))).toEqual(new Set(["robot"]))
	})

	it("keeps infernal species off cold worlds and on volcanic ones", () => {
		const infernal = rolled("biological", 4000).filter((entry) => entry.speciesClass === "infernal")
		expect(infernal.length).toBeGreaterThan(100)
		const ideal = new Set(infernal.map((entry) => entry.idealClass))
		expect(ideal.has("volcanic")).toBe(true)
		for (const cold of ["taiga", "glacial", "highland"]) expect(ideal.has(cold)).toBe(false)
	})

	it("locks traits to their species classes and home planet classes", () => {
		expect(SPECIES.validate({ species: { ...base, traits: ["camouflage"] } }).valid).toBe(false)
		expect(SPECIES.validate({ species: { ...base, speciesClass: "reptilian", traits: ["camouflage"] } }).valid).toBe(true)
		expect(SPECIES.validate({ species: { ...base, speciesClass: "reptilian", traits: ["aquatic"] } }).valid).toBe(false)
		expect(SPECIES.validate({ species: { ...base, speciesClass: "reptilian", idealClass: "oceanic", traits: ["aquatic"] } }).valid).toBe(true)
		expect(SPECIES.validate({ species: { ...base, speciesClass: "machine" } }).valid).toBe(false)
		for (const entry of rolled("biological", 3000)) {
			if (entry.traits.includes("camouflage")) expect(["aquatic", "arthropoid", "reptilian"]).toContain(entry.speciesClass)
			if (entry.traits.includes("aquatic")) expect(entry.idealClass).toBe("oceanic")
		}
	})

	it("strips traits an empire's ethics forbid", () => {
		const context = CONDITIONS.empire({ ethics: ["collective"] })
		const conformed = SPECIES.conform({ species: { ...base, archetype: "machine", speciesClass: "machine", traits: ["robot-quarrelsome", "robot-durable"] }, context })
		expect(conformed.traits).toEqual(["robot-durable"])
	})

	it("spends the points exactly, with drawbacks for every ordinary species and none for fallen empires", () => {
		const costs = (species: Species) => species.traits.map((id) => TABLES.speciesTraits().traits.find((trait) => trait.id === id)!.cost)
		for (const species of rolled("biological", 300)) {
			expect(costs(species).reduce((sum, cost) => sum + cost, 0)).toBe(2)
			expect(costs(species).some((cost) => cost < 0)).toBe(true)
		}
		const rng = RNG.createStringRng({ seed: "fallen" })
		for (let count = 0; count < 100; count++) {
			const fallen = costs(SPECIES.roll({ rng, archetype: "biological", extraPoints: 5, drawbacks: false }))
			expect(fallen.reduce((sum, cost) => sum + cost, 0)).toBe(7)
			expect(fallen.every((cost) => cost >= 0)).toBe(true)
		}
	})

	it("pays for an origin trait above the budget with drawbacks", () => {
		const rng = RNG.createStringRng({ seed: "granted" })
		for (let count = 0; count < 100; count++) {
			const traits = SPECIES.assignTraits({ rng, species: base, granted: ["extremely-adaptive"], barred: [], extraPoints: 0, extraPicks: 0, drawbacks: true })!
			expect(traits).toContain("extremely-adaptive")
			expect(SPECIES.complete({ species: { ...base, traits }, extraPicks: 0 })).toBe(true)
		}
	})

	it("is deterministic per seed", () => {
		expect(rolled("biological", 50)).toEqual(rolled("biological", 50))
	})

	it("sums trait modifiers", () => {
		expect(SPECIES.modifiers({ species: { ...base, traits: ["agrarian", "adaptive"] } })).toEqual({
			"job-output:farmer": 0.15,
			habitability: 0.1,
		})
	})
})
