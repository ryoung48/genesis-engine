import { mkdirSync, writeFileSync } from "node:fs"
import { afterAll, beforeAll, describe, expect, it } from "vitest"
import { AI_RESEARCH } from "@/model/starreach/ai/research"
import { COMMANDS } from "@/model/starreach/commands"
import { MODIFIERS } from "@/model/starreach/modifiers"
import type { ResearchArea } from "@/model/starreach/modifiers/types"
import { RESEARCH } from "@/model/starreach/research"
import { COST } from "@/model/starreach/research/cost"
import { OFFERS } from "@/model/starreach/research/offers"
import { REPEATABLES } from "@/model/starreach/research/repeatables"
import { TREE } from "@/model/starreach/research/tree"
import type { GameState } from "@/model/starreach/state/types"
import { TABLES } from "@/model/starreach/tables"
import type { Repeatable, Tech } from "@/model/starreach/tables/types"
import { TICK } from "@/model/starreach/tick"
import { buildBase, clone, resetRegistry } from "./economy-fixture"

const TABLE = TABLES.technology()
const AREAS: readonly ResearchArea[] = ["physics", "society", "engineering"]
const STATS: Record<string, unknown> = {}

let base: ArrayBuffer

function fresh(): GameState {
	return clone(base)
}

function ids(): Set<string> {
	return new Set(TABLE.techs.map((tech) => tech.id))
}

function finish({ state, tech, area }: { state: GameState; tech: string; area: ResearchArea }): void {
	const progress = state.research[0]!.areas[area]
	progress.offers = [tech]
	expect(COMMANDS.apply({ state, command: { kind: "choose-research", empire: 0, area, tech } }).accepted).toBe(true)
	progress.progress = 1e12
	RESEARCH.month({ state })
}

function setResearched({ state, researched }: { state: GameState; researched: string[] }): void {
	state.techs[0] = researched
}

function researchable({ state, area }: { state: GameState; area: ResearchArea }): Tech | undefined {
	const known = new Set(state.techs[0])
	return TABLE.techs
		.filter((tech) => tech.area === area && tech.tier === 1 && !known.has(tech.id))
		.find((tech) => tech.prerequisites.every((id) => known.has(id)))
}

describe("starreach research", () => {
	beforeAll(() => {
		base = buildBase({ seed: "research-a", withSources: true })
	})
	afterAll(() => {
		resetRegistry()
		mkdirSync("stats/starreach", { recursive: true })
		writeFileSync("stats/starreach/research.json", JSON.stringify(STATS, null, 2))
	})

	it("names each technology in the research speed breakdown", () => {
		const state = fresh()
		state.techs[0] = [...state.techs[0]!.filter((id) => id !== "administrative-ai"), "administrative-ai"]
		MODIFIERS.invalidate()
		const lines = RESEARCH.explainSpeed({ state, empire: 0, area: "physics" })
		expect(lines).toContainEqual({ source: TREE.tech({ id: "administrative-ai" })!.name, kind: "modifier", value: 0.05 })
		expect(lines.some((line) => line.source === "Technology")).toBe(false)
		expect(lines.reduce((sum, line) => sum + line.value, 0)).toBeCloseTo(RESEARCH.speed({ state, empire: 0, area: "physics" }), 9)
	})

	it("keeps every prerequisite and reaches every tech from the start techs", () => {
		const known = ids()
		for (const row of [...TABLE.techs, ...TABLE.repeatables]) {
			for (const id of row.prerequisites) expect(known.has(id), `${row.id} needs ${id}`).toBe(true)
		}
		const reached = new Set(TABLE.techs.filter((tech) => tech.startTech).map((tech) => tech.id))
		let grew = true
		while (grew) {
			grew = false
			for (const tech of TABLE.techs) {
				if (reached.has(tech.id) || !tech.prerequisites.every((id) => reached.has(id))) continue
				reached.add(tech.id)
				grew = true
			}
		}
		expect(TABLE.techs.filter((tech) => !reached.has(tech.id)).map((tech) => tech.id)).toEqual([])
		const byArea: Record<string, number> = {}
		for (const tech of TABLE.techs) byArea[`${tech.area}-${tech.tier}`] = (byArea[`${tech.area}-${tech.tier}`] ?? 0) + 1
		STATS.tree = {
			techs: TABLE.techs.length,
			withModifiers: TABLE.techs.filter((tech) => tech.modifiers.length > 0).length,
			withUnlocks: TABLE.techs.filter((tech) => tech.unlocks.length > 0).length,
			foundations: TABLE.techs.filter((tech) => tech.foundation).length,
			repeatables: TABLE.repeatables.length,
			byAreaTier: byArea,
		}
	})

	it("grants start techs at setup and offers three per area", () => {
		const state = fresh()
		const granted = state.techs.map((list) => list.length)
		expect(Math.min(...granted)).toBeGreaterThan(0)
		for (const [empire, list] of state.techs.entries()) {
			for (const id of list) expect(TREE.tech({ id })?.startTech).toBe(true)
			for (const area of AREAS) {
				const progress = state.research[empire]!.areas[area]
				expect(progress.offers.length).toBe(Math.min(OFFERS.count({ state, empire, area }), OFFERS.eligible({ state, empire, area }).length))
				expect(new Set(progress.offers).size).toBe(progress.offers.length)
			}
		}
		STATS.startTechs = { min: Math.min(...granted), max: Math.max(...granted) }
	})

	it("never offers a tier-2 tech before six tier-1 techs of its area are researched", () => {
		const state = fresh()
		const area: ResearchArea = "physics"
		setResearched({ state, researched: [...state.techs[0]!] })
		let tierOne = 0
		while (tierOne < 7) {
			for (let draw = 0; draw < 40; draw++) {
				OFFERS.redraw({ state, empire: 0, area })
				const tiers = state.research[0]!.areas[area].offers.map((id) => TREE.tech({ id })!.tier)
				if (tierOne < 6) expect(Math.max(...tiers)).toBeLessThanOrEqual(1)
			}
			const next = researchable({ state, area })
			if (!next) break
			state.techs[0]!.push(next.id)
			tierOne += 1
		}
		expect(tierOne).toBeGreaterThanOrEqual(6)
		let sawTierTwo = false
		for (let draw = 0; draw < 200; draw++) {
			OFFERS.redraw({ state, empire: 0, area })
			if (state.research[0]!.areas[area].offers.some((id) => TREE.tech({ id })!.tier === 2)) sawTierTwo = true
		}
		expect(sawTierTwo).toBe(true)
	})

	it("offers 3 + tech-alternatives while enough techs are eligible", () => {
		const state = fresh()
		const area: ResearchArea = "society"
		for (let step = 0; step < 24; step++) {
			const progress = state.research[0]!.areas[area]
			const expected = Math.min(OFFERS.count({ state, empire: 0, area }), OFFERS.eligible({ state, empire: 0, area }).length)
			expect(progress.offers.length).toBe(expected)
			const tech = progress.offers[0]!
			finish({ state, tech, area })
			const row = TREE.tech({ id: tech })
			if (row) for (const id of row.prerequisites) expect(state.techs[0]!.includes(id)).toBe(true)
		}
		const withTechnocracy = fresh()
		withTechnocracy.governments[0]!.civics = ["technocracy"]
		expect(OFFERS.count({ state: withTechnocracy, empire: 0, area })).toBe(4)
		OFFERS.redraw({ state: withTechnocracy, empire: 0, area })
		expect(withTechnocracy.research[0]!.areas[area].offers.length).toBe(4)
	})

	it("offer frequency over 10 000 draws matches the weights within 2 %", () => {
		const state = fresh()
		const area: ResearchArea = "society"
		const pool = OFFERS.eligible({ state, empire: 0, area })
		const weights = pool.map((id) => OFFERS.weightOf({ state, empire: 0, id }))
		const total = weights.reduce((sum, value) => sum + value, 0)
		const counts = new Map<string, number>()
		for (let draw = 0; draw < 10000; draw++) {
			const [pick] = OFFERS.draw({ state, empire: 0, area, count: 1, exclude: [], previous: [] })
			counts.set(pick!, (counts.get(pick!) ?? 0) + 1)
		}
		let worst = 0
		pool.forEach((id, index) => {
			const gap = Math.abs((counts.get(id) ?? 0) / 10000 - weights[index]! / total)
			worst = Math.max(worst, gap)
			expect(gap).toBeLessThanOrEqual(0.02)
		})
		STATS.offerFrequency = { eligible: pool.length, worstGap: worst }
	})

	it("halves the draw weight of a tech that was offered last time", () => {
		const state = fresh()
		const area: ResearchArea = "society"
		const pool = OFFERS.eligible({ state, empire: 0, area })
		const weights = pool.map((id) => OFFERS.weightOf({ state, empire: 0, id }))
		const total = weights.reduce((sum, value) => sum + value, 0)
		const top = weights.indexOf(Math.max(...weights))
		const previous = TREE.constants.techWeightPreviousOption
		expect(previous).toBe(0.5)
		const halved = (weights[top]! * previous) / (total - weights[top]! * (1 - previous))
		let hits = 0
		const draws = 10000
		for (let draw = 0; draw < draws; draw++) {
			const [pick] = OFFERS.draw({ state, empire: 0, area, count: 1, exclude: [], previous: [pool[top]!] })
			if (pick === pool[top]) hits += 1
		}
		expect(Math.abs(hits / draws - halved)).toBeLessThanOrEqual(0.02)
		expect(halved).toBeLessThan(weights[top]! / total)
	})

	it("costs the tier value times the empire-size penalty", () => {
		const state = fresh()
		const tech = TABLE.techs.find((row) => row.tier === 2)!
		const size = COST.empireSize({ state, empire: 0 })
		expect(size).toBeLessThan(100)
		expect(COST.of({ state, empire: 0, id: tech.id })).toBeCloseTo(tech.cost, 6)
		for (let extra = 0; extra < 8; extra++) {
			const copy = structuredClone(state.colonies[0]!)
			copy.id = state.colonies.length
			state.colonies.push(copy)
		}
		const grown = COST.empireSize({ state, empire: 0 })
		expect(grown).toBeGreaterThan(200)
		expect(COST.of({ state, empire: 0, id: tech.id })).toBeCloseTo(tech.cost * (1 + 0.002 * (grown - 100)), 6)
		expect(COST.factor({ size: 300, techCost: 0 })).toBeCloseTo(1.4, 9)
		expect(COST.factor({ size: 50, techCost: 0 })).toBe(1)
		const tierCosts = Object.fromEntries(
			[0, 1, 2, 3, 4, 5].map((tier) => [tier, [...new Set(TABLE.techs.filter((row) => row.tier === tier).map((row) => row.cost))].sort((a, b) => a - b)]),
		)
		STATS.tierCosts = tierCosts
		STATS.startSize = size
	})

	it("moves stockpiled research into the chosen tech, carries overflow and redraws offers", () => {
		const state = fresh()
		const area: ResearchArea = "engineering"
		const progress = state.research[0]!.areas[area]
		const chosen = progress.offers[0]!
		expect(COMMANDS.apply({ state, command: { kind: "choose-research", empire: 0, area, tech: chosen } }).accepted).toBe(true)
		const cost = COST.of({ state, empire: 0, id: chosen })
		const speed = RESEARCH.speed({ state, empire: 0, area })
		state.stockpiles[0]!.resources[area] = (cost + 50) / speed
		const before = [...progress.offers]
		RESEARCH.month({ state })
		expect(state.techs[0]!.includes(chosen)).toBe(true)
		expect(progress.current).toBe("")
		expect(progress.progress).toBeCloseTo(50, 6)
		expect(state.stockpiles[0]!.resources[area]).toBe(0)
		expect(progress.offers).not.toContain(chosen)
		expect(progress.offers.length).toBeGreaterThan(0)
		expect(before.length).toBeGreaterThan(0)
	})

	it("rejects choices that are not offered or while a tech is in progress", () => {
		const state = fresh()
		const area: ResearchArea = "physics"
		const progress = state.research[0]!.areas[area]
		const notOffered = TABLE.techs.find((row) => row.area === area && row.tier === 4)!.id
		expect(COMMANDS.validate({ state, command: { kind: "choose-research", empire: 0, area, tech: notOffered } })).toEqual({
			accepted: false,
			reason: "not-offered",
		})
		expect(COMMANDS.apply({ state, command: { kind: "choose-research", empire: 0, area, tech: progress.offers[0]! } }).accepted).toBe(true)
		expect(COMMANDS.validate({ state, command: { kind: "choose-research", empire: 0, area, tech: progress.offers[1]! } })).toEqual({
			accepted: false,
			reason: "already-researching",
		})
		expect(COMMANDS.validate({ state, command: { kind: "choose-research", empire: 99, area, tech: notOffered } })).toEqual({
			accepted: false,
			reason: "invalid-empire",
		})
	})

	it("the default AI step picks the offer with the highest biased weight in every idle area", () => {
		const state = fresh()
		AI_RESEARCH.step({ state })
		state.research.forEach((research, empire) => {
			for (const area of AREAS) {
				const progress = research.areas[area]
				const weights = progress.offers.map((id) => AI_RESEARCH.biased({ state, empire, id }))
				expect(AI_RESEARCH.biased({ state, empire, id: progress.current })).toBe(Math.max(...weights))
			}
		})
	})

	it("a full month of the registered tick researches with the empire's own output", () => {
		const state = fresh()
		TICK.advance({ state, days: TICK.DAYS_PER_MONTH * 2 })
		const flows = state.stockpiles.map((stock) => AREAS.map((area) => stock.net[area]))
		const mean = AREAS.map((_, index) => flows.reduce((sum, row) => sum + row[index]!, 0) / flows.length)
		STATS.startingResearchPerMonth = Object.fromEntries(AREAS.map((area, index) => [area, mean[index]]))
		for (const research of state.research) {
			for (const area of AREAS) expect(research.areas[area].current).not.toBe("")
		}
	})

	describe("repeatables", () => {
		function everythingBelowTierFive({ state, without }: { state: GameState; without: readonly string[] }): void {
			setResearched({
				state,
				researched: TABLE.techs.filter((tech) => tech.tier < 5 && !without.includes(tech.id)).map((tech) => tech.id),
			})
		}

		const sample: Repeatable = TABLE.repeatables.find((row) => row.prerequisites.length > 0 && row.area === "engineering")!

		it("is offered only after its prerequisites", () => {
			const state = fresh()
			everythingBelowTierFive({ state, without: sample.prerequisites })
			expect(OFFERS.eligible({ state, empire: 0, area: sample.area })).not.toContain(sample.id)
			everythingBelowTierFive({ state, without: [] })
			expect(OFFERS.eligible({ state, empire: 0, area: sample.area })).toContain(sample.id)
			const early = fresh()
			expect(OFFERS.eligible({ state: early, empire: 0, area: sample.area })).not.toContain(sample.id)
		})

		it("can be researched repeatedly and its cost rises by cost_per_level each time", () => {
			const state = fresh()
			everythingBelowTierFive({ state, without: [] })
			const factor = COST.factor({ size: COST.empireSize({ state, empire: 0 }), techCost: 0 })
			const modifierKey = sample.modifiers[0]!.key
			const perLevel = sample.modifiers[0]!.value
			const startValue = (MODIFIERS.of({ state, scope: { kind: "empire", empire: 0 } }) as Record<string, number>)[modifierKey] ?? 0
			const costs: number[] = []
			for (let level = 0; level < 3; level++) {
				costs.push(COST.of({ state, empire: 0, id: sample.id }))
				expect(OFFERS.eligible({ state, empire: 0, area: sample.area })).toContain(sample.id)
				finish({ state, tech: sample.id, area: sample.area })
				expect(REPEATABLES.level({ state, empire: 0, id: sample.id })).toBe(level + 1)
				expect(state.techs[0]!.includes(sample.id)).toBe(false)
			}
			expect(costs[0]).toBeCloseTo(sample.cost * factor, 6)
			expect(costs[1]! - costs[0]!).toBeCloseTo(sample.costPerLevel * factor, 6)
			expect(costs[2]! - costs[1]!).toBeCloseTo(sample.costPerLevel * factor, 6)
			const endValue = (MODIFIERS.of({ state, scope: { kind: "empire", empire: 0 } }) as Record<string, number>)[modifierKey] ?? 0
			expect(endValue - startValue).toBeCloseTo(perLevel * 3, 9)
			STATS.repeatable = { id: sample.id, costs, perLevel, levels: 3 }
		})
	})
})
