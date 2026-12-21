import { mkdirSync, writeFileSync } from "node:fs"
import { afterAll, beforeAll, describe, expect, it } from "vitest"
import { AI_TRADITIONS } from "@/model/starreach/ai/traditions"
import { CONDITIONS } from "@/model/starreach/conditions"
import { COMMANDS } from "@/model/starreach/commands"
import { MODIFIERS } from "@/model/starreach/modifiers"
import type { ModifierSource } from "@/model/starreach/modifiers/types"
import { TRADITIONS } from "@/model/starreach/politics/traditions"
import type { TraditionCommand } from "@/model/starreach/politics/traditions/types"
import { COST } from "@/model/starreach/research/cost"
import { OFFERS } from "@/model/starreach/research/offers"
import { TABLES } from "@/model/starreach/tables"
import type { GameState } from "@/model/starreach/state/types"
import { resetRegistry } from "@/test/starreach/economy-fixture"
import { quietGame } from "@/test/starreach/fleets-fixture"

const SEED = "traditions-1"
let EMPIRE = 0
const TABLE = TABLES.traditions()
const CONSTANTS = TABLE.constants[0]
const MANY_SLOTS: ModifierSource = ({ scope }) => (scope.kind === "empire" ? { "ascension-slots": 20 } : {})

function game(sources: ModifierSource[] = []): GameState {
	const state = quietGame({ seed: SEED, sources })
	EMPIRE = state.empireTypes.findIndex((type) => type.kind === "regular")
	state.stockpiles[EMPIRE]!.resources.unity = 1e9
	return state
}

type Body = { kind: "adopt-tradition"; tree: string } | { kind: "take-tradition"; tradition: string } | { kind: "take-ascension-perk"; perk: string }

function run(state: GameState, command: Body) {
	return COMMANDS.apply({ state, command: { ...command, empire: EMPIRE } as TraditionCommand })
}

function adopt(state: GameState, tree: string) {
	return run(state, { kind: "adopt-tradition", tree })
}

function finish(state: GameState, tree: string): void {
	expect(adopt(state, tree).accepted).toBe(true)
	const row = TABLE.trees.find((entry) => entry.id === tree)!
	for (const id of row.traditions) expect(run(state, { kind: "take-tradition", tradition: id }).accepted).toBe(true)
}

function mods(state: GameState) {
	return MODIFIERS.of({ state, scope: { kind: "empire", empire: EMPIRE } })
}

afterAll(resetRegistry)

describe("starreach traditions", () => {
	let state: GameState

	beforeAll(() => {
		state = game()
	})

	it("extracts every path tree and path perk", () => {
		const trees = TABLE.trees.map((tree) => tree.id)
		expect(trees).toEqual(expect.arrayContaining(["politics", "cybernetics", "cybernetics-assimilator", "synthetics", "cloning", "mutation", "purity", "psionics-shroud", "virtuality", "modularity", "nanotech"]))
		for (const tree of TABLE.trees) expect(tree.traditions).toHaveLength(5)
		const perks = TABLE.perks.map((perk) => perk.id)
		expect(perks).toEqual(expect.arrayContaining(["engineered-evolution", "mind-over-matter", "the-flesh-is-weak", "synthetic-evolution", "synthetic-age", "organo-machine-interfacing", "organo-machine-interfacing-assimilator"]))
	})

	it("prices the first tradition at the base cost and grows it with the count", () => {
		const first = TRADITIONS.cost({ state, empire: EMPIRE })
		expect(COST.empireSize({ state, empire: EMPIRE })).toBeLessThanOrEqual(100)
		expect(first).toBeCloseTo(CONSTANTS.traditionBaseCost, 9)
		expect(adopt(state, "expansion").accepted).toBe(true)
		expect(TRADITIONS.cost({ state, empire: EMPIRE })).toBeCloseTo(CONSTANTS.traditionBaseCost + CONSTANTS.traditionCostTradition ** CONSTANTS.traditionCostTraditionExp, 9)
		expect(TRADITIONS.cost({ state, empire: EMPIRE })).toBeCloseTo(100 + 8 ** 1.8, 9)
		const unity = state.stockpiles[EMPIRE]!.resources.unity
		expect(adopt(state, "expansion")).toEqual({ accepted: false, reason: "tree-adopted" })
		expect(state.stockpiles[EMPIRE]!.resources.unity).toBe(unity)
	})

	it("scales the cost with empire size above the base", () => {
		const fresh = game()
		const before = TRADITIONS.cost({ state: fresh, empire: EMPIRE })
		const home = fresh.colonies.find((colony) => colony.empire === EMPIRE)!
		for (let copy = 0; copy < 6; copy++) fresh.colonies.push({ ...structuredClone(home), id: fresh.colonies.length })
		const size = COST.empireSize({ state: fresh, empire: EMPIRE })
		expect(size).toBeGreaterThan(100)
		expect(TRADITIONS.cost({ state: fresh, empire: EMPIRE })).toBeCloseTo(before * (1 + CONSTANTS.empireSizeTraditionCostPenalty * (size - 100)), 9)
	})

	it("rejects unaffordable, unknown, locked and unadopted picks and spends unity on accepted ones", () => {
		const fresh = game()
		fresh.stockpiles[EMPIRE]!.resources.unity = 50
		expect(adopt(fresh, "expansion")).toEqual({ accepted: false, reason: "no-unity" })
		fresh.stockpiles[EMPIRE]!.resources.unity = 1e9
		expect(adopt(fresh, "nope")).toEqual({ accepted: false, reason: "unknown-tree" })
		expect(run(fresh, { kind: "take-tradition", tradition: "expansion-a-new-life" })).toEqual({ accepted: false, reason: "tree-not-adopted" })
		expect(run(fresh, { kind: "take-tradition", tradition: "nope" })).toEqual({ accepted: false, reason: "unknown-tradition" })
		expect(adopt(fresh, "expansion").accepted).toBe(true)
		expect(run(fresh, { kind: "take-tradition", tradition: "expansion-a-new-life" })).toEqual({ accepted: false, reason: "tradition-locked" })
		const unity = fresh.stockpiles[EMPIRE]!.resources.unity
		const price = TRADITIONS.cost({ state: fresh, empire: EMPIRE })
		expect(run(fresh, { kind: "take-tradition", tradition: "expansion-reach-for-the-stars" }).accepted).toBe(true)
		expect(fresh.stockpiles[EMPIRE]!.resources.unity).toBeCloseTo(unity - price, 6)
		expect(run(fresh, { kind: "take-tradition", tradition: "expansion-reach-for-the-stars" })).toEqual({ accepted: false, reason: "tradition-taken" })
		expect(COMMANDS.validate({ state: fresh, command: { kind: "adopt-tradition", empire: 99, tree: "expansion" } })).toEqual({ accepted: false, reason: "invalid-empire" })
	})

	it("adds adoption, tradition and finish modifiers and marks adoption and finish as traditions", () => {
		const fresh = game()
		const before = mods(fresh)
		expect(adopt(fresh, "domination").accepted).toBe(true)
		expect(mods(fresh)["job-output:worker"]! - (before["job-output:worker"] ?? 0)).toBeCloseTo(0.05, 9)
		expect(OFFERS.context({ state: fresh, empire: EMPIRE }).traditions).toContain("domination-adopt")
		expect(OFFERS.context({ state: fresh, empire: EMPIRE }).traditions).not.toContain("domination-finish")
		const official = before["leader-cap:official"] ?? 0
		expect(run(fresh, { kind: "take-tradition", tradition: "domination-colonial-viceroys" }).accepted).toBe(true)
		expect(mods(fresh)["leader-cap:official"]! - official).toBe(1)
	})

	it("opens one perk slot per finished tree", () => {
		const fresh = game()
		expect(TRADITIONS.slots({ state: fresh, empire: EMPIRE })).toBe(0)
		expect(run(fresh, { kind: "take-ascension-perk", perk: "one-vision" })).toEqual({ accepted: false, reason: "no-perk-slot" })
		finish(fresh, "expansion")
		expect(OFFERS.context({ state: fresh, empire: EMPIRE }).traditions).toContain("expansion-finish")
		expect(TRADITIONS.slots({ state: fresh, empire: EMPIRE })).toBe(1)
		expect(run(fresh, { kind: "take-ascension-perk", perk: "one-vision" }).accepted).toBe(true)
		expect(run(fresh, { kind: "take-ascension-perk", perk: "shared-destiny" })).toEqual({ accepted: false, reason: "no-perk-slot" })
		expect(run(fresh, { kind: "take-ascension-perk", perk: "one-vision" })).toEqual({ accepted: false, reason: "perk-taken" })
	})

	it("caps slots at the maximum and gates perks on how many are held", () => {
		const fresh = game([MANY_SLOTS])
		expect(TRADITIONS.slots({ state: fresh, empire: EMPIRE })).toBe(CONSTANTS.ascensionPerksSlots)
		fresh.techs[EMPIRE]!.push("titans")
		expect(run(fresh, { kind: "take-ascension-perk", perk: "colossus" })).toEqual({ accepted: false, reason: "perk-unavailable" })
		expect(run(fresh, { kind: "take-ascension-perk", perk: "one-vision" }).accepted).toBe(true)
		expect(run(fresh, { kind: "take-ascension-perk", perk: "shared-destiny" }).accepted).toBe(true)
		expect(run(fresh, { kind: "take-ascension-perk", perk: "colossus" })).toEqual({ accepted: false, reason: "perk-unavailable" })
		expect(run(fresh, { kind: "take-ascension-perk", perk: "executive-vigor" }).accepted).toBe(true)
		expect(run(fresh, { kind: "take-ascension-perk", perk: "colossus" }).accepted).toBe(true)
		fresh.traditions[EMPIRE]!.perks = Array.from({ length: CONSTANTS.ascensionPerksSlots }, (_, index) => `filler-${index}`)
		expect(run(fresh, { kind: "take-ascension-perk", perk: "transcendent-learning" })).toEqual({ accepted: false, reason: "no-perk-slot" })
	})

	it("the engineered evolution perk adds trait points and excludes the psionic path", () => {
		const fresh = game([MANY_SLOTS])
		const points = mods(fresh)["trait-points"] ?? 0
		expect(run(fresh, { kind: "take-ascension-perk", perk: "engineered-evolution" })).toEqual({ accepted: false, reason: "perk-unavailable" })
		expect(run(fresh, { kind: "take-ascension-perk", perk: "one-vision" }).accepted).toBe(true)
		expect(run(fresh, { kind: "take-ascension-perk", perk: "shared-destiny" }).accepted).toBe(true)
		expect(run(fresh, { kind: "take-ascension-perk", perk: "engineered-evolution" }).accepted).toBe(true)
		expect(mods(fresh)["trait-points"]! - points).toBe(CONSTANTS.geneticTraitPoints)
		expect(run(fresh, { kind: "take-ascension-perk", perk: "mind-over-matter" })).toEqual({ accepted: false, reason: "perk-unavailable" })
	})

	it("unlocks the psionic tree through its path perk", () => {
		const fresh = game([MANY_SLOTS])
		expect(adopt(fresh, "psionics-shroud")).toEqual({ accepted: false, reason: "tree-unavailable" })
		expect(run(fresh, { kind: "take-ascension-perk", perk: "one-vision" }).accepted).toBe(true)
		expect(run(fresh, { kind: "take-ascension-perk", perk: "shared-destiny" }).accepted).toBe(true)
		expect(run(fresh, { kind: "take-ascension-perk", perk: "mind-over-matter" }).accepted).toBe(true)
		expect(adopt(fresh, "psionics-shroud")).toEqual({ accepted: false, reason: "tree-unavailable" })
		fresh.techs[EMPIRE]!.push("psionic-theory")
		expect(adopt(fresh, "psionics-shroud").accepted).toBe(true)
	})

	it("lets the default AI adopt every available tree, finish what it can and fill its perk slots when unity is plentiful", () => {
		const rich = game()
		for (const stock of rich.stockpiles) stock.resources.unity = 1e12
		for (let month = 0; month < 4; month++) AI_TRADITIONS.step({ state: rich })
		const rows: Record<string, unknown>[] = []
		rich.traditions.slice(0, rich.galaxy.homes.length - rich.actors.records.length).forEach((traditions, empire) => {
			const slots = TRADITIONS.slots({ state: rich, empire })
			expect(traditions.perks.length).toBe(Math.min(slots, traditions.perks.length))
			expect(traditions.trees.length).toBeGreaterThan(0)
			expect(traditions.taken.length).toBeGreaterThan(0)
			const context = OFFERS.context({ state: rich, empire })
			for (const tree of TRADITIONS.availableTrees({ state: rich, empire })) expect(CONDITIONS.weight({ weight: tree.weight, context })).toBeLessThanOrEqual(0)
			const finishedTrees = traditions.trees.filter((id) => TRADITIONS.finished({ traditions, tree: TABLE.trees.find((tree) => tree.id === id)! }))
			rows.push({ empire, kind: rich.empireTypes[empire]!.kind, trees: traditions.trees, taken: traditions.taken.length, finishedTrees: finishedTrees.length, slots, perks: traditions.perks })
		})
		const zeroed = new Set(TABLE.perks.filter((perk) => perk.weight.base === 0 && perk.weight.modifiers.length === 0).map((perk) => perk.id))
		expect(zeroed.has("engineered-evolution")).toBe(false)
		for (const row of rows) for (const perk of row.perks as string[]) expect(zeroed.has(perk)).toBe(false)
		mkdirSync("stats/starreach", { recursive: true })
		writeFileSync("stats/starreach/traditions-saturated.json", JSON.stringify(rows, null, 2))
	})
})
