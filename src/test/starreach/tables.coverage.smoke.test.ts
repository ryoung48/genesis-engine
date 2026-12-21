import { readFileSync } from "node:fs"
import { afterAll, beforeAll, describe, expect, it } from "vitest"
import { COLONY } from "@/model/starreach/colonies"
import { COMMANDS } from "@/model/starreach/commands"
import { RELATIONS } from "@/model/starreach/diplomacy/relations"
import { TRUST } from "@/model/starreach/diplomacy/relations/trust"
import { SHIPS } from "@/model/starreach/fleets/ships"
import { GOVERNMENT } from "@/model/starreach/government"
import { LEADERS } from "@/model/starreach/leaders"
import { POOL } from "@/model/starreach/leaders/pool"
import { PROGRESSION } from "@/model/starreach/leaders/progression"
import { MODIFIERS } from "@/model/starreach/modifiers"
import type { ModifierSet } from "@/model/starreach/modifiers/types"
import { POP_ETHICS } from "@/model/starreach/politics/factions/ethics"
import { TRADITIONS } from "@/model/starreach/politics/traditions"
import { COST } from "@/model/starreach/research/cost"
import { TREE } from "@/model/starreach/research/tree"
import { STARBASE_RECORDS } from "@/model/starreach/starbases/records"
import { STATE } from "@/model/starreach/state"
import type { GameState } from "@/model/starreach/state/types"
import { TABLES } from "@/model/starreach/tables"
import { resetRegistry } from "@/test/starreach/economy-fixture"
import { installQuiet, quietGame, spawnShips } from "@/test/starreach/fleets-fixture"

const EMPIRE = 0
const TREE_CONSTANTS = TREE.constants

let base: ArrayBuffer

function fresh(): GameState {
	return STATE.deserialize(base.slice(0))
}

function use(mods: ModifierSet): void {
	installQuiet({ sources: [({ scope }) => (scope.kind === "empire" && scope.empire === EMPIRE ? mods : {})] })
	MODIFIERS.invalidate()
}

function keysOf(rows: readonly { modifiers: readonly { key: string }[] }[]): Set<string> {
	return new Set(rows.flatMap((row) => row.modifiers.map((modifier) => modifier.key)))
}

beforeAll(() => {
	base = STATE.serialize(quietGame({ seed: "m20a", sources: [] }))
})

afterAll(resetRegistry)

describe("starreach modifier coverage consumers", () => {
	it("empire size parts scale with their own multiplier", () => {
		const state = fresh()
		const colonies = state.colonies.filter((colony) => colony.empire === EMPIRE).length
		use({})
		const size = COST.empireSize({ state, empire: EMPIRE })
		for (const [key, part] of [
			["empire-size:colonies", TREE_CONSTANTS.empireSizeFromColonies * colonies],
			["empire-size:systems", 0],
		] as const) {
			use({ [key]: -1 })
			const removed = COST.empireSize({ state, empire: EMPIRE })
			use({ [key]: 1 })
			const doubled = COST.empireSize({ state, empire: EMPIRE })
			expect(size - removed).toBeCloseTo(doubled - size, 9)
			if (part > 0) expect(size - removed).toBeCloseTo(part, 9)
			else expect(size - removed).toBeGreaterThan(0)
		}
		use({ "empire-size:districts": -1 })
		expect(COST.empireSize({ state, empire: EMPIRE })).toBeLessThanOrEqual(size)
	})

	it("tradition cost size penalty shrinks with tradition-cost:empire-size and nothing else", () => {
		const state = fresh()
		use({ "empire-size": 50 })
		const crowded = TRADITIONS.cost({ state, empire: EMPIRE })
		use({ "empire-size": 50, "tradition-cost:empire-size": -1 })
		const relieved = TRADITIONS.cost({ state, empire: EMPIRE })
		use({ "empire-size": -1 })
		const small = TRADITIONS.cost({ state, empire: EMPIRE })
		expect(relieved).toBeLessThan(crowded)
		expect(relieved).toBeCloseTo(small, 9)
		use({ "empire-size": 50, "tradition-cost:empire-size": -1 })
		expect(TRADITIONS.sizePenalty({ state, empire: EMPIRE })).toBeGreaterThan(1)
	})

	it("trait selection options and initial skill apply to new leaders", () => {
		const enlisted = (mods: ModifierSet, leaderClass: "commander" | "official" | "scientist") => {
			use(mods)
			const state = fresh()
			const rng = STATE.rng({ state })
			const leader = POOL.enlist({ state, empire: EMPIRE, candidate: POOL.draw({ state, empire: EMPIRE, class: leaderClass, rng }), isHeir: false })
			return { leader, state, choices: PROGRESSION.choices({ state, empire: EMPIRE }) }
		}
		const levelFor = (skill: number) => (skill > 0 ? PROGRESSION.levelOf({ xp: PROGRESSION.XP_THRESHOLDS[skill - 1]! }) : 1)
		const plain = enlisted({}, "commander")
		const boosted = enlisted({ "leader-trait-options": 1, "leader-initial-skill": 1, "leader-initial-skill:commander": 1 }, "commander")
		const mods = MODIFIERS.of({ state: plain.state, scope: { kind: "empire", empire: EMPIRE } })
		expect(boosted.choices).toBe(plain.choices + 1)
		expect(plain.leader.level).toBe(levelFor((mods["leader-initial-skill"] ?? 0) + (mods["leader-initial-skill:commander"] ?? 0) - 2))
		expect(boosted.leader.level).toBe(levelFor((mods["leader-initial-skill"] ?? 0) + (mods["leader-initial-skill:commander"] ?? 0)))
		expect(boosted.leader.level).toBeGreaterThan(plain.leader.level)
		const scientist = enlisted({ "leader-initial-skill:commander": 5 }, "scientist")
		const base = enlisted({}, "scientist")
		expect(scientist.leader.level).toBe(base.leader.level)
	})

	it("commander upkeep multiplier touches commanders only", () => {
		const state = fresh()
		const rng = STATE.rng({ state })
		use({})
		for (const leaderClass of ["commander", "official"] as const) POOL.enlist({ state, empire: EMPIRE, candidate: POOL.draw({ state, empire: EMPIRE, class: leaderClass, rng }), isHeir: false })
		for (const leader of state.leaders[EMPIRE]!.roster) leader.traits = []
		LEADERS.refreshUpkeep({ state, empire: EMPIRE })
		const before = state.stockpiles[EMPIRE]!.leaderUpkeep.unity
		const commanders = state.leaders[EMPIRE]!.roster.filter((leader) => leader.class === "commander" && !leader.isHeir)
		const perLevel = TABLES.leaderClasses().constants[0].leaderUpkeepPerLevel
		use({ "leader-upkeep:commander": 0.5 })
		LEADERS.refreshUpkeep({ state, empire: EMPIRE })
		const after = state.stockpiles[EMPIRE]!.leaderUpkeep.unity
		expect(commanders.length).toBeGreaterThan(0)
		expect(after - before).toBeCloseTo(commanders.reduce((sum, leader) => sum + perLevel * leader.level * 0.5, 0), 9)
	})

	it("ship upkeep, cost and build speed multipliers", () => {
		const state = fresh()
		use({})
		const system = state.galaxy.homes[EMPIRE]!
		const mods = MODIFIERS.of({ state, scope: { kind: "empire", empire: EMPIRE } })
		SHIPS.refreshUpkeep({ state, empire: EMPIRE })
		const start = { ...state.stockpiles[EMPIRE]!.shipUpkeep }
		spawnShips({ state, empire: EMPIRE, system, kind: "corvette", count: 3 })
		const withShips = { ...state.stockpiles[EMPIRE]!.shipUpkeep }
		const design = SHIPS.currentDesign({ state, empire: EMPIRE, kind: "corvette" })
		const spec = SHIPS.spec({ state, empire: EMPIRE, kind: "corvette", design })
		expect(withShips.energy).toBeGreaterThan(start.energy)
		use({ "ship-upkeep:energy": -1000 })
		SHIPS.refreshUpkeep({ state, empire: EMPIRE })
		const civilianEnergy = state.fleets.fleets.filter((fleet) => fleet.empire === EMPIRE).flatMap((fleet) => fleet.ships).filter((ship) => SHIPS.isCivilian(ship.kind)).reduce((sum, ship) => sum + SHIPS.upkeepOf({ state, empire: EMPIRE, ship }).energy, 0)
		expect(state.stockpiles[EMPIRE]!.shipUpkeep.energy).toBeCloseTo(civilianEnergy * Math.max(0, 1 + (mods["ship-upkeep"] ?? 0)), 9)
		expect(state.stockpiles[EMPIRE]!.shipUpkeep.energy).toBeLessThan(withShips.energy)
		use({ "ship-upkeep": 1 })
		SHIPS.refreshUpkeep({ state, empire: EMPIRE })
		const all = Math.max(0, 1 + (mods["ship-upkeep"] ?? 0) + 1) / Math.max(1e-9, 1 + (mods["ship-upkeep"] ?? 0))
		expect(state.stockpiles[EMPIRE]!.shipUpkeep.alloys).toBeCloseTo(withShips.alloys * all, 9)
		use({ "ship-build-speed": 1, "ship-cost:military": 1 })
		const changed = SHIPS.spec({ state, empire: EMPIRE, kind: "corvette", design })
		expect(changed.buildDays).toBeLessThan(spec.buildDays)
		expect(changed.cost["alloys"]).toBeGreaterThan(spec.cost["alloys"] ?? 0)
	})

	it("blocker clearing speed shortens the queued days in whole months", () => {
		const state = fresh()
		use({ "blocker-speed": 1 })
		const colony = state.colonies.find((entry) => entry.empire === EMPIRE)!
		for (const key of Object.keys(state.stockpiles[EMPIRE]!.resources)) state.stockpiles[EMPIRE]!.resources[key as "energy"] = 100000
		state.worlds.deposits.blockers[colony.body] = ["bomb-crater"]
		expect(COMMANDS.apply({ state, command: { kind: "clear-blocker", empire: EMPIRE, colony: colony.id, blockerIndex: 0 } }).accepted).toBe(true)
		expect(colony.queue[0]).toMatchObject({ kind: "blocker", target: "bomb-crater", remaining: Math.ceil(270 / Math.max(0.1, 1 + (MODIFIERS.of({ state, scope: { kind: "empire", empire: EMPIRE } })["blocker-speed"] ?? 0)) / 30) * 30 })
	})

	it("class-specific district caps add to the city slot limit", () => {
		const state = fresh()
		const colony = state.colonies.find((entry) => entry.empire === EMPIRE)!
		use({})
		const before = COLONY.districtLimit({ state, colony: colony.id, district: "city" })
		use({ [`district-cap-class:${state.worlds.bodies.classId[colony.body]!}`]: 2 })
		expect(COLONY.districtLimit({ state, colony: colony.id, district: "city" })).toBe(before + 2)
		use({ "district-cap-class:not-this-class": 5 })
		expect(COLONY.districtLimit({ state, colony: colony.id, district: "city" })).toBe(before)
	})

	it("starbase capacity multiplier scales the whole capacity", () => {
		const state = fresh()
		use({})
		const before = STARBASE_RECORDS.capacity({ state, empire: EMPIRE })
		const mult = MODIFIERS.of({ state, scope: { kind: "empire", empire: EMPIRE } })["starbase-capacity-mult"] ?? 0
		use({ "starbase-capacity-mult": 1 })
		expect(STARBASE_RECORDS.capacity({ state, empire: EMPIRE })).toBeCloseTo((before * (2 + mult)) / (1 + mult), 9)
	})

	it("government ethic attraction multiplies the government term", () => {
		const state = fresh()
		use({})
		const plain = POP_ETHICS.attractions({ state, empire: EMPIRE, happiness: 0.9 })
		use({ "government-ethic-attraction": 1 })
		const boosted = POP_ETHICS.attractions({ state, empire: EMPIRE, happiness: 0.9 })
		const ethic = Object.keys(plain).find((key) => boosted[key]! > plain[key]!)
		expect(ethic).toBeDefined()
	})

	it("trust cap raises the ceiling a held pact can reach", () => {
		const state = fresh()
		use({})
		RELATIONS.meet({ state, a: 0, b: 1 })
		RELATIONS.add({ state, kind: "nap", from: 0, to: 1 })
		RELATIONS.add({ state, kind: "defensive-pact", from: 0, to: 1 })
		const cap = TABLES.diplomacy().constants[0].maxTrustNap
		const slot = RELATIONS.index({ state, holder: 0, target: 1 })
		use({ "trust-cap": -1000 })
		state.relations.trust[slot] = cap
		TRUST.month({ state })
		expect(state.relations.trust[slot]).toBe(cap)
		use({})
		TRUST.month({ state })
		expect(state.relations.trust[slot]).toBeGreaterThan(cap)
	})
})

describe("starreach civic, origin and species-trait key coverage", () => {
	it("the mapped keys reach the civic, origin and trait tables", () => {
		const civics = keysOf(TABLES.civics().civics)
		for (const key of ["empire-size:systems", "empire-size:colonies", "tradition-cost:empire-size", "leader-initial-skill:commander", "leader-upkeep:commander", "ship-upkeep:alloys", "trust-cap", "envoy-improve"]) {
			expect(civics.has(key), key).toBe(true)
		}
		expect(keysOf(TABLES.origins().origins).has("ship-speed")).toBe(true)
		const traits = keysOf(TABLES.speciesTraits().traits)
		for (const key of ["government-ethic-attraction", "amenities-use", "pop-upkeep", "job-output:soldier"]) expect(traits.has(key), key).toBe(true)
	})

	it("keeps at least the counts reached by M20a", () => {
		expect(TABLES.civics().civics.length).toBeGreaterThanOrEqual(144)
		expect(TABLES.origins().origins.length).toBeGreaterThanOrEqual(40)
		expect(TABLES.speciesTraits().traits.length).toBeGreaterThanOrEqual(103)
	})
})

describe("starreach species traits and species classes (M20d)", () => {
	const report = readFileSync(new URL("../../model/starreach/tables/generated/REPORT.md", import.meta.url), "utf8")
	const traits = new Map(TABLES.speciesTraits().traits.map((trait) => [trait.id, trait]))

	it("keeps the species classes a random empire can have, with the file weights", () => {
		const classes = new Map(TABLES.speciesTraits().classes.map((row) => [row.id, row]))
		expect([...classes.keys()].sort()).toEqual(["aquatic", "arthropoid", "avian", "fungoid", "humanoid", "infernal", "lithoid", "machine", "mammalian", "molluscoid", "necroid", "plantoid", "reptilian", "robot", "toxoid"])
		for (const row of classes.values()) expect(row.weight).toBe(row.id === "robot" ? 0 : 1)
		expect(classes.get("infernal")).toMatchObject({ removedClasses: ["glacial", "highland", "taiga"], addedClasses: ["volcanic"] })
		expect(report).toMatch(/^\| species-traits \| cranial-hypertrophy \| species class PSIONIC/m)
	})

	it("keeps the creation-time traits of the DLCs in scope and the class-locked civics", () => {
		for (const id of ["shelled", "camouflage", "chromalogs", "brittle", "seasonal-dormancy", "inorganic-breath", "reavers", "photoadaptive", "auto-mod-overtuned"]) expect(traits.has(id), id).toBe(true)
		expect(traits.get("auto-mod-overtuned")).toMatchObject({ origins: ["overtuned"], randomized: true })
		expect(traits.get("camouflage")!.possible).toEqual({ op: "or", args: ["aquatic", "arthropoid", "reptilian"].map((value) => ({ op: "species-class", value })) })
		expect(traits.get("robot-quarrelsome")!.forbidden).toEqual({ op: "has-ethic", value: "collective" })
		expect(traits.get("aquatic")!.possible).toEqual({ op: "ideal-class", value: "oceanic" })
		expect(traits.get("seasonal-dormancy")!.modifiers.map((entry) => entry.key)).toEqual(["pop-upkeep"])
		for (const id of ["cranial-hypertrophy", "interconnected", "terraphobic", "marked"]) expect(traits.has(id), id).toBe(false)
		const civics = new Set(TABLES.civics().civics.map((civic) => civic.id))
		for (const id of ["scorched-earth", "hive-scorched-earth", "galvanic-symbiosis", "hive-galvanic-symbiosis", "corporate-galvanic-symbiosis"]) expect(civics.has(id), id).toBe(true)
	})

	it("keeps at least the counts reached by M20d", () => {
		expect(TABLES.speciesTraits().traits.length).toBeGreaterThanOrEqual(130)
		expect(TABLES.speciesTraits().traits.filter((trait) => trait.initial).length).toBeGreaterThanOrEqual(119)
		expect(TABLES.speciesTraits().classes.length).toBe(15)
	})
})

describe("starreach civic gates, DLC scope and conditional modifiers (M20b)", () => {
	const report = readFileSync(new URL("../../model/starreach/tables/generated/REPORT.md", import.meta.url), "utf8")
	const excluded = (table: string) =>
		new Map([...report.matchAll(new RegExp(`^\\| ${table} \\| ([\\w-]+) \\| ([^|]+) \\|$`, "gm"))].map((match) => [match[1]!, match[2]!]))
	const civics = new Map(TABLES.civics().civics.map((civic) => [civic.id, civic]))

	it("keeps the civics of the DLCs in scope and states why the others are out", () => {
		for (const id of ["memory-vault", "entropy-drinkers", "genetic-identification", "galactic-curators", "secret-societies", "heroic-tales", "tankbound", "tankbound-corporate", "caravan-masters", "caravan-masters-corporate", "star-seekers", "void-reavers"]) expect(civics.has(id), id).toBe(true) // M37 nomadic civics
		const reasons = excluded("civics")
		for (const id of ["open-stars-sovereignty", "hyperspace-specialty", "environmental-architects", "hired-guns"]) {
			expect(civics.has(id), id).toBe(false)
			expect(reasons.get(id), id).toBeTruthy()
		}
		expect(reasons.get("open-stars-sovereignty")).toContain("Willpower")
		expect(reasons.get("hyperspace-specialty")).toContain("Astral Planes")
		expect(reasons.get("environmental-architects")).toContain("Cosmic Storms")
		for (const id of reasons.keys()) expect(civics.has(id), id).toBe(false)
		for (const id of excluded("origins").keys()) expect(TABLES.origins().origins.some((origin) => origin.id === id), id).toBe(false)
		expect(report).not.toMatch(/\| (civics|origins)\.json \| [\w-]+ \| possible is false after pruning/)
	})

	it("keeps a modifier-less civic only when a built row is gated on it, or its variant is kept", () => {
		expect(civics.get("toxic-baths")?.modifiers.some((entry) => entry.key.startsWith("attunement:"))).toBe(true)
		expect(civics.get("hive-stargazers")?.modifiers.map((entry) => entry.key)).toContain("councilor-xp:gestalt-legion")
		for (const id of ["death-cult", "pyrolatry"]) expect(civics.has(id), id).toBe(true)
		const policyGates = JSON.stringify(TABLES.policies())
		expect(policyGates).toContain("merchant-guilds")
	})

	it("folds swap-type modifiers whose trigger is a kept DLC and keeps archetype-conditional ones", () => {
		expect(civics.get("meritocracy")?.modifiers.some((entry) => entry.key === "leader-trait-options" && entry.value === 1)).toBe(true)
		expect(civics.get("hive-natural-design")?.modifiers.map((entry) => entry.key).sort()).toEqual(["councilor-xp:gestalt-growth", "trait-picks", "trait-points"])
		const freeHaven = civics.get("free-haven")!
		expect(freeHaven.conditional).toHaveLength(1)
		expect(freeHaven.modifiers.some((entry) => entry.key === "happiness")).toBe(false)
		const happiness = (archetype: "machine" | "biological") => {
			const state = fresh()
			state.governments[EMPIRE]!.authority = "dynastic"
			state.governments[EMPIRE]!.ethics = ["martial", "order", "open"]
			state.governments[EMPIRE]!.civics = ["free-haven"]
			state.species[EMPIRE]!.archetype = archetype
			state.species[EMPIRE]!.speciesClass = archetype === "machine" ? "machine" : "humanoid"
			return (GOVERNMENT.modifierSource({ state, scope: { kind: "empire", empire: EMPIRE } }) as Record<string, number | undefined>).happiness ?? 0
		}
		expect(happiness("machine") - happiness("biological")).toBeCloseTo(0.05, 9)
	})
})
