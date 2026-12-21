import { describe, expect, it } from "vitest"
import { CONDITIONS } from "@/model/starreach/conditions"
import type { PlanetContext } from "@/model/starreach/conditions/types"
import type { Predicate } from "@/model/starreach/tables/types"

const planet: PlanetContext = {
	kind: "planet",
	planetClass: "dune",
	climate: "dry",
	size: 12,
	moons: 2,
	features: ["lush"],
	deposits: ["bubbling-swamp"],
	systemPlanets: 4,
	freeDistricts: { city: 1 },
	homeSystem: true,
	homeCluster: false,
	isStar: false,
	asteroid: false,
	inNebula: true,
	isMoon: false,
	hasMoon: true,
	colonizable: true,
	primaryStar: false,
}

const empire = CONDITIONS.empire({
	ethics: ["martial", "fanatic-order"],
	authority: "dynastic",
	authorityKind: "regular",
	civics: ["technocracy"],
	validCivics: ["meritocracy"],
	origin: "mechanists",
	techs: ["t1"],
	traditions: ["tr1"],
	ascensionPerks: ["p1", "p2"],
	policyFlags: ["flag"],
	traits: ["agrarian"],
	archetype: "biological",
	idealClass: "dune",
	councilTraits: ["expertise"],
	isSubject: false,
	atWar: true,
	hasFederation: false,
})

function onPlanet(predicate: Predicate) {
	return CONDITIONS.evaluate({ predicate, context: planet })
}

function onEmpire(predicate: Predicate) {
	return CONDITIONS.evaluate({ predicate, context: empire })
}

describe("starreach conditions", () => {
	it("evaluates logic ops", () => {
		const yes: Predicate = { op: "const", value: true }
		const no: Predicate = { op: "const", value: false }
		expect(onPlanet(yes)).toBe(true)
		expect(onPlanet(no)).toBe(false)
		expect(onPlanet({ op: "and", args: [yes, yes] })).toBe(true)
		expect(onPlanet({ op: "and", args: [yes, no] })).toBe(false)
		expect(onPlanet({ op: "or", args: [no, yes] })).toBe(true)
		expect(onPlanet({ op: "or", args: [no, no] })).toBe(false)
		expect(onPlanet({ op: "not", arg: no })).toBe(true)
	})

	it("evaluates planet leaves", () => {
		expect(onPlanet({ op: "planet-class", value: "dune" })).toBe(true)
		expect(onPlanet({ op: "planet-class", value: "oceanic" })).toBe(false)
		expect(onPlanet({ op: "climate", value: "dry" })).toBe(true)
		expect(onPlanet({ op: "planet-size", cmp: ">=", value: 12 })).toBe(true)
		expect(onPlanet({ op: "planet-size", cmp: ">", value: 12 })).toBe(false)
		expect(onPlanet({ op: "num-moons", cmp: "=", value: 2 })).toBe(true)
		expect(onPlanet({ op: "system-planets", cmp: ">=", value: 3 })).toBe(true) // M45
		expect(onPlanet({ op: "deposit-count", cmp: "=", value: 0 })).toBe(false) // M45
		expect(onPlanet({ op: "has-strategic-deposit", value: true })).toBe(true) // M45
		expect(onPlanet({ op: "num-features", cmp: "!=", value: 1 })).toBe(false)
		expect(onPlanet({ op: "num-features", cmp: "<", value: 2 })).toBe(true)
		expect(onPlanet({ op: "num-features", cmp: "<=", value: 0 })).toBe(false)
		expect(onPlanet({ op: "free-districts", district: "city", cmp: "<", value: 2 })).toBe(true)
		expect(onPlanet({ op: "free-districts", district: "mining", cmp: ">", value: 0 })).toBe(false)
		expect(onPlanet({ op: "has-feature", value: "lush" })).toBe(true)
		expect(onPlanet({ op: "has-deposit", value: "bubbling-swamp" })).toBe(true)
		expect(onPlanet({ op: "home-system", value: true })).toBe(true)
		expect(onPlanet({ op: "home-cluster", value: true })).toBe(false)
		expect(onPlanet({ op: "is-star", value: false })).toBe(true)
		expect(onPlanet({ op: "asteroid", value: true })).toBe(false)
		expect(onPlanet({ op: "in-nebula", value: true })).toBe(true)
		expect(onPlanet({ op: "is-moon", value: true })).toBe(false)
		expect(onPlanet({ op: "has-moon", value: true })).toBe(true)
		expect(onPlanet({ op: "colonizable", value: true })).toBe(true)
		expect(onPlanet({ op: "primary-star", value: true })).toBe(false)
	})

	it("evaluates empire leaves", () => {
		expect(onEmpire({ op: "has-ethic", value: "martial" })).toBe(true)
		expect(onEmpire({ op: "has-ethic", value: "open" })).toBe(false)
		expect(onEmpire({ op: "has-authority", value: "dynastic" })).toBe(true)
		expect(onEmpire({ op: "has-civic", value: "technocracy" })).toBe(true)
		expect(onEmpire({ op: "has-valid-civic", value: "meritocracy" })).toBe(true)
		expect(onEmpire({ op: "has-origin", value: "mechanists" })).toBe(true)
		expect(onEmpire({ op: "has-technology", value: "t1" })).toBe(true)
		expect(onEmpire({ op: "has-tradition", value: "tr1" })).toBe(true)
		expect(onEmpire({ op: "has-ascension-perk", value: "p1" })).toBe(true)
		expect(onEmpire({ op: "num-ascension-perks", cmp: "=", value: 2 })).toBe(true)
		expect(onEmpire({ op: "has-policy-flag", value: "flag" })).toBe(true)
		expect(onEmpire({ op: "has-trait", value: "agrarian" })).toBe(true)
		expect(onEmpire({ op: "species-archetype", value: "biological" })).toBe(true)
		expect(onEmpire({ op: "ideal-class", value: "dune" })).toBe(true)
		expect(onEmpire({ op: "is-subject", value: true })).toBe(false)
		expect(onEmpire({ op: "at-war", value: true })).toBe(true)
		expect(onEmpire({ op: "has-federation", value: true })).toBe(false)
		expect(onEmpire({ op: "regular-empire", value: true })).toBe(true)
		expect(onEmpire({ op: "gestalt", value: true })).toBe(false)
		expect(onEmpire({ op: "machine-empire", value: true })).toBe(false)
		expect(onEmpire({ op: "hive-empire", value: true })).toBe(false)
		expect(onEmpire({ op: "megacorp", value: true })).toBe(false)
		expect(onEmpire({ op: "council-trait", value: "expertise" })).toBe(true)
		expect(onEmpire({ op: "council-trait", value: "other" })).toBe(false)
	})

	it("returns false for leaves the context lacks", () => {
		expect(onPlanet({ op: "has-ethic", value: "martial" })).toBe(false)
		expect(onEmpire({ op: "planet-class", value: "dune" })).toBe(false)
		expect(onEmpire({ op: "not", arg: { op: "planet-class", value: "dune" } })).toBe(true)
	})

	it("applies weight base then modifiers in order", () => {
		const value = CONDITIONS.weight({
			context: planet,
			weight: {
				base: 2,
				modifiers: [
					{ add: 3, when: { op: "planet-class", value: "dune" } },
					{ factor: 2, when: { op: "has-feature", value: "lush" } },
					{ factor: 0, when: { op: "planet-class", value: "oceanic" } },
					{ add: 100, when: { op: "const", value: false } },
				],
			},
		})
		expect(value).toBe(10)
	})
})
